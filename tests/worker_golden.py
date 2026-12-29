"""Run from root with PYTHONPATH=. python tests/worker_golden.py."""
import json, tempfile, app, usage
from pathlib import Path
p=dict(lat=.1,lon=.02,gs=200,track=180,baro_rate=-500)
with tempfile.TemporaryDirectory() as d:
    u=usage.Usage(d+'/db')
    for i in range(350):
        assert u.reserve(usage.LOL,False,1)
    data=dict(pass_vector=app.predict_closest_approach(0,0,p,10000),
              plan={q:app.search_plan(q) for q in ['BA0246','AF1234','G-ABCD','N123','RYR003','AC123','U2123']},
              budget=u.status(1))
    Path('tests/golden.json').write_text(json.dumps(data,indent=2)+'\n')
