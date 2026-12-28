import io
import unittest
from contextlib import redirect_stdout

import app


class Terminal(unittest.TestCase):
    def test_nonempty_list(self):
        flight = dict(lat=51.03, lon=0, distance_km=4, altitude_ft=5700, speed_kt=215, callsign='BAW875',
                      type='A320', registration='G-EUUC', cpa_eta_min=2, cpa_distance_km=3,
                      cpa_altitude_ft=4800, origin='OTP', destination='LHR')
        output = io.StringIO()
        with redirect_stdout(output):
            app.show(51,0,[flight],100)
        self.assertIn('BAW875',output.getvalue())
        self.assertIn('LHR',output.getvalue())
