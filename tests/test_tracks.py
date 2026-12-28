import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import app


class Tracks(unittest.TestCase):
    def test_cache_by_track_start(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(app, 'history_path', Path(tmp)/'db'):
            app.open_history(app.history_path).close()
            for start, expected in ((100,100),(None,123)):
                payload = {'startTime':start,'path':[[123,51,0,1000],[145,51.1,0,990]]}
                responses = [io.BytesIO(b'{"access_token":"test"}'),io.BytesIO(json.dumps(payload).encode())]
                code = '000100' if start else '000123'
                with patch.dict(app.os.environ, OPENSKY_CLIENT_ID='test', OPENSKY_CLIENT_SECRET='test'), \
                        patch('app.urllib.request.urlopen',side_effect=responses) as get:
                    first = app.fetch_opensky_track(code)
                    again = app.fetch_opensky_track(code)
                    self.assertFalse(first['cached'])
                    self.assertTrue(again['cached'])
                    self.assertEqual(first['points'], again['points'])
                    self.assertEqual(get.call_count,2)
                db = app.sqlite3.connect(app.history_path)
                try:
                    self.assertEqual(db.execute('SELECT flight_time FROM external_tracks WHERE hex=?',
                                                (code,)).fetchone()[0],expected)
                finally:
                    db.close()
