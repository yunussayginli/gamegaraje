"""Chrome + Playwright ile gerçek Worker, MEMFS ve tarayıcı kumandaları."""
import json
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright, expect

folder = Path(__file__).resolve().parent
server = subprocess.Popen(['node', 'serve.mjs', '0'], cwd=folder, stdout=subprocess.PIPE, text=True)
try:
    url = server.stdout.readline().strip()
    if not url.startswith('http://127.0.0.1:'):
        raise RuntimeError('Deney sunucusu açılamadı')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 1080, 'height': 900})
        errors = []
        requests = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: requests.append(request.url))
        page.goto(url)
        expect(page.locator('#status')).to_have_text('Hazır', timeout=15000)
        assert len(page.workers) == 1
        assert page.evaluate('crossOriginIsolated')
        assert page.request.get(url + 'package.json').status == 404
        assert page.request.get(url + '.fdm/jsbsim.tar.gz').status == 404

        def read(key):
            return float(page.locator(f'dd[data-property="{key}"]').text_content())

        def fly(direction):
            page.locator('#roll').press(direction)
            page.locator('#start').click()
            expect(page.locator('#status')).to_have_text('Çalışıyor')
            page.wait_for_function("Number(document.querySelector('dd').textContent) >= 0.6")
            page.locator('#stop').click()
            expect(page.locator('#status')).to_have_text('Durdu')
            time = read('simulation/sim-time-sec')
            page.wait_for_timeout(150)
            assert time == read('simulation/sim-time-sec')
            assert abs(time * 60 - round(time * 60)) < 0.0001
            assert read('propulsion/engine/engine-rpm') > 0
            return read('attitude/phi-rad')

        assert read('position/h-sl-ft') == 3000
        right = fly('End')
        assert right > 0.1
        page.screenshot(path=folder.parents[1] / '.fdm' / 'flight.png', full_page=True)
        page.locator('#reset').click()
        expect(page.locator('#status')).to_have_text('Hazır')
        assert read('simulation/sim-time-sec') == 0
        assert read('attitude/phi-rad') == 0
        left = fly('Home')
        assert left < -0.1
        print(f'Chrome {browser.version} · phi (rad) {right} / {left}')
        with page.expect_console_message(lambda msg: msg.text.startswith('FDM.0 ')) as message:
            page.locator('#bench').click()
        result = json.loads(message.value.text.split(' ', 1)[1])
        assert [row['count'] for row in result['rows']] == [1, 2, 4, 8]
        assert all(row['remainingBytes'] == 0 and row['meanMs'] > 0 for row in result['rows'])
        assert sum(path.endswith('.wasm') for path in requests) == 1
        assert sum(path.endswith('.xml') for path in requests) == 4
        assert not errors, errors
        print(json.dumps(result, indent=2))
        page.screenshot(path=folder.parents[1] / '.fdm' / 'chrome.png', full_page=True)

        page.route('**/mera145.xml', lambda route: route.fulfill(status=404))
        page.reload()
        expect(page.locator('#error')).to_contain_text('mera145.xml HTTP 404')
        expect(page.locator('#start')).to_be_disabled()
        page.unroute('**/mera145.xml')
        page.route('**/fdm.wasm', lambda route: route.fulfill(status=404))
        page.reload()
        expect(page.locator('#status')).to_have_text('Deney durdu')
        expect(page.locator('#error')).not_to_be_empty()
        expect(page.locator('#start')).to_be_disabled()
        print('Worker, zaman, ters girdiler, sıfırlama, tek yükleme, eksik WASM ve XML geçti.')
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=10)
