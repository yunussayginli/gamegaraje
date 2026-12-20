// Chrome DevTools, görünür lobi. Tek sayılı tuvalde bölmeler arası renk sızıntısını denetle.
(async () => {
  const T = await import('three');
  const { open } = await import('/screen/engine/webgl.mjs');
  const { layout } = await import('/screen/games/sky-combat/scene.mjs');
  const { presets } = await import('/screen/games/sky-combat/quality.mjs');
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;width:641px;height:359px';
  document.body.append(host);
  const engine = open(host, { antialias: false });
  const { renderer } = engine, gl = renderer.getContext();
  let checked = 0;
  try {
    for (const profile of [...presets, presets[0]]) {
      engine.quality(profile);
      for (let count = 1; count <= 8; count++) {
        const views = layout(count, true).map((rect, i) => {
          const camera = new T.PerspectiveCamera();
          camera.userData.color = new T.Color(i & 1, (i >> 1) & 1, (i >> 2) & 1);
          return { ...rect, camera };
        });
        engine.render(views, (camera) => renderer.setClearColor(camera.userData.color));
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const data = new Uint8Array(w*h*4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
        let covered = 0;
        for (const v of views) {
          const { r, g, b } = v.camera.userData.color;
          const left = Math.round(w*v.left), right = Math.round(w*(v.left+v.width));
          const top = Math.round(h*(1-v.top)), bottom = Math.round(h*(1-v.top-v.height));
          for (let y = bottom; y < top; y++) for (let x = left; x < right; x++) {
            const k = (y*w+x)*4;
            if (data[k] !== r*255 || data[k+1] !== g*255 || data[k+2] !== b*255) {
              throw new Error([profile.name, count, x, y, data.slice(k,k+3)].join(' '));
            }
            covered++;
          }
        }
        if (covered !== w*h || gl.getError()) throw new Error('Bölmeler tuvali kaplamadı.');
        checked++;
      }
    }
    if (renderer.info.memory.textures !== 0) throw new Error('Kenar filtresinin dokusu kaldı.');
    return checked;
  } finally {
    engine.dispose();
    host.remove();
  }
})()
