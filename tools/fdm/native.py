"""WASM sınamasıyla aynı XML ve girişleri yerel Windows motorunda yürütür."""
import json
import os
from pathlib import Path
import sys

folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder.parents[1] / '.fdm' / 'host'))
os.environ['JSBSIM_DEBUG'] = '0'
import jsbsim

if jsbsim.__version__ != '1.2.4':
    raise RuntimeError(jsbsim.__version__)
request = json.load(sys.stdin)
engine = jsbsim.FGFDMExec(str(folder / 'data'))
if not engine.load_model('mera'):
    raise RuntimeError('Mera yüklenemedi')
engine.set_dt(1 / 60)
engine['ic/lat-geod-deg'] = 39
engine['ic/long-gc-deg'] = 32
engine['ic/h-sl-ft'] = 3000
engine['ic/vt-fps'] = 165
engine['ic/alpha-rad'] = 0.034
engine['ic/gamma-rad'] = 0
if not engine.run_ic():
    raise RuntimeError('RunIC başarısız')
engine['propulsion/set-running'] = -1
samples = []
for steps, inputs in request['profile']:
    for axis, value in zip(('aileron', 'elevator', 'rudder', 'throttle'), inputs, strict=True):
        engine[f'fcs/{axis}-cmd-norm'] = value
    for _ in range(steps):
        if not engine.run():
            raise RuntimeError('Adım başarısız')
    samples.append({key: engine[key] for key in request['keys']})
json.dump(samples, sys.stdout, allow_nan=False)
