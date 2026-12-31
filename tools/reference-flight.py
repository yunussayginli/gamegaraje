"""Yerel JSBSim 1.2.4 ile Swift için bağımsız başvuru örnekleri üretir."""
import json
import os
import pathlib

os.environ['JSBSIM_DEBUG'] = '0'
import jsbsim

if jsbsim.__version__ != '1.2.4':
    raise RuntimeError('Başvuru üretimi için jsbsim==1.2.4 gerekli.')

root = pathlib.Path(__file__).resolve().parents[1]
base = root / 'public/screen/games/sky-combat/fdm'
f = jsbsim.FGFDMExec(str(base))
f.set_debug_level(0)
f.set_dt(1 / 60)
f.set_aircraft_path(str(base))
if not f.load_model('swift', False):
    raise RuntimeError('Swift açılamadı.')
f['ic/h-sl-ft'] = 1360 / .3048
f['ic/u-fps'] = 111 / .3048
f['external_reactions/drive/magnitude'] = 928
if not f.run_ic():
    raise RuntimeError('Başlangıç başarısız.')

samples = []
for tick in range(1, 601):
    f['fcs/aileron-cmd-norm'] = .25 if 60 < tick <= 110 else 0.
    f['fcs/elevator-cmd-norm'] = -.12 if 120 < tick <= 200 else 0.
    if not f.run():
        raise RuntimeError('Adım başarısız.')
    if tick in [60, 110, 200, 600]:
        samples.append(dict(tick=tick, y=f['position/h-sl-ft'] * .3048,
                            speed=f['velocities/vtrue-fps'] * .3048,
                            bank=f['attitude/phi-rad'], pitch=f['attitude/theta-rad'],
                            alpha=f['aero/alpha-rad'], beta=f['aero/beta-rad'],
                            nz=f['accelerations/Nz']))
print(json.dumps(samples, indent=2))
