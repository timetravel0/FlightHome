import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

import app
from usage import Cadence, Usage
from providers import FI, LOL


class Limits(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name)/'history.sqlite'
        self.usage = Usage(self.path)
        self.now = 10000

    def advance(self, n):
        self.now += n

    def test_watch(self):
        c = Cadence(2)
        self.assertEqual(c.period(self.now),300)
        c.heartbeat(self.now)
        c.last = self.now
        self.assertEqual(c.wait(self.now),10)
        self.advance(120)
        self.assertEqual(c.period(self.now),10)
        self.advance(1)
        self.assertEqual(c.wait(self.now),179)
        c.heartbeat(self.now)
        self.assertEqual(c.wait(self.now),0)

    def test_outage_restart_and_reset(self):
        f = app.Feed(lambda:self.now,self.advance,primary=False)
        f.usage = self.usage
        with patch('app.get_json',return_value={'ac':[]}) as get:
            for _ in range(350):
                f.area(1,2,3)
                self.advance(30)
            f.usage = Usage(self.path)
            with self.assertRaisesRegex(app.FeedUnavailable,'reserve'):
                f.area(1,2,3)
            for _ in range(50):
                f.search('BAW875')
            with self.assertRaisesRegex(app.FeedUnavailable,'budget'):
                f.search('BAW875')
            self.assertEqual(get.call_count,400)
            self.assertEqual(self.usage.status(86399)['remaining'],0)
            self.now = 86400
            self.assertEqual(self.usage.status(self.now)['remaining'],400)
            f.area(1,2,3)
            self.assertEqual(self.usage.status(self.now)['backup'],1)

    def test_pacing_failed_requests_and_alias_cap(self):
        f = app.Feed(lambda:self.now,self.advance)
        f.usage = self.usage
        with patch('app.get_json',side_effect=[TimeoutError(),{'ac':[]},{'ac':[]},{'ac':[]}]) as get:
            f.search('U28123')
            self.assertEqual(get.call_count,4)
            self.assertEqual(self.usage.status(self.now)['primary'],1)
            self.assertEqual(self.usage.status(self.now)['backup'],3)
        with patch('app.get_json',return_value={'ac':[]}):
            f.area(1,2,3)
            start = self.now
            f.area(1,2,3)
            self.assertGreaterEqual(self.now-start,10)
