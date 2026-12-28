import json
from pathlib import Path
import unittest

from providers import FI, LOL, normalize


class Providers(unittest.TestCase):
    def test_samples(self):
        rows = [json.loads(Path(__file__).with_name(name+'.json').read_text()) for name in ('fi','lol')]
        for missing in (False, True):
            if missing:
                for row in rows:
                    for field in ('r','t'):
                        row['ac'][0].pop(field, None)
            a,b = [normalize(row)[0] for row in rows]
            self.assertEqual(a.keys(), b.keys())
            self.assertEqual(a['flight'], 'BAW875')
            for key in ('flight','hex','r','t'):
                self.assertEqual(a.get(key), b.get(key))

    def test_endpoints(self):
        self.assertIn('/v3/lat/1/lon/2/dist/250', FI.area(1,2,600))
        self.assertIn('/v2/registration/G-A', FI.lookup('reg','G-A'))
        self.assertIn('/v2/reg/G-A', LOL.lookup('reg','G-A'))


from unittest.mock import patch
from urllib.error import HTTPError
import app


class Failover(unittest.TestCase):
    def setUp(self):
        self.now = 1000
        self.feed = app.Feed(lambda: self.now, self.advance)

    def advance(self, seconds):
        self.now += seconds

    def test_recovery(self):
        for fault in [TimeoutError(), HTTPError('',500,'',{},None),
                      HTTPError('',429,'',{'Retry-After':'90'},None),
                      json.JSONDecodeError('', '', 0), {}, {'ac':[{}]}]:
            self.setUp()
            with patch('app.get_json', side_effect=[fault, {'ac':[{'hex':'aa'}]}, {'ac':[]}, {'ac':[]}]) as get:
                self.assertEqual(self.feed.area(1,2,3), ([{'hex':'aa'}],LOL.name))
                self.advance(59)
                self.assertEqual(self.feed.area(1,2,3)[1], LOL.name)
                self.assertEqual(self.feed.retry[FI],1090 if getattr(fault,'code',0)==429 else 1060)
                self.advance(32)
                self.assertEqual(self.feed.area(1,2,3), ([],FI.name))
                self.assertEqual(get.call_count,4)

    def test_independent_backoff(self):
        with patch('app.get_json', side_effect=TimeoutError()):
            for delay in (30,60,120,240,300):
                with self.assertRaises(app.FeedUnavailable):
                    self.feed.area(1,2,3)
                self.assertEqual(self.feed.retry[LOL],self.now+delay)
                self.advance(delay)
