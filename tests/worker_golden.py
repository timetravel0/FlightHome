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
    from unittest.mock import patch
    db=app.open_history(Path(d)/'sky')
    for t in [100,160,460]:
        with patch.object(app.time,'time',return_value=t):
            app.save_history(db,[dict(hex='abc123',lat=.1,lon=.2,alt_baro=11000,track=90,t='B738',seen_pos=4)],[],0,0,100,0,0)
    db.close()
    with patch.object(app.time,'time',return_value=500):
        data['summary']=app.history_summary(d+'/sky',1)
        data['business']=app.history_business_summary(d+'/sky',1)
    Path('tests/golden.json').write_text(json.dumps(data,indent=2)+'\n')
