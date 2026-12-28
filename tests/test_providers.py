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
