import re
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).parents[1]))
import app


class SearchPlan(unittest.TestCase):
    def ids(self, query):
        return app.search_plan(query)

    def test_iata_and_icao_forms_reach_the_same_flight(self):
        for query in ("BA249", "ba 249", "BA0249", "BAW249"):
            self.assertEqual(self.ids(query)[0], ("callsign", "BAW249"), query)

    def test_icao_padding_is_tried_after_the_literal_form(self):
        self.assertEqual(self.ids("BAW0249"), [("callsign", "BAW0249"), ("callsign", "BAW249")])

    def test_prefixes_with_digits_and_split_operators(self):
        self.assertEqual([i for _, i in self.ids("U28123")], ["EZY8123", "EJU8123", "EZS8123"])
        self.assertEqual(self.ids("W62201"), [("callsign", "WZZ2201")])
        self.assertEqual(self.ids("AZ610"), [("callsign", "ITY610")])

    def test_flight_number_that_is_also_a_hex_address_tries_both(self):
        self.assertEqual(self.ids("AF1234"), [("callsign", "AFR1234"), ("hex", "AF1234")])
        self.assertEqual(self.ids("4CA123"), [("hex", "4CA123")])

    def test_existing_identifiers_still_work(self):
        self.assertEqual(self.ids("G-ZBJJ"), [("reg", "G-ZBJJ")])
        self.assertEqual(self.ids("4074E2"), [("hex", "4074E2")])
        self.assertEqual(self.ids("N123AB"), [("callsign", "N123AB"), ("reg", "N123AB")])
        self.assertEqual(self.ids("SHT13Y"), [("callsign", "SHT13Y")])

    def test_plan_never_costs_more_than_four_requests(self):
        for prefix in app.IATA_TO_ICAO:
            self.assertLessEqual(len(self.ids(prefix + "1234")), 4)

    def test_alias_table_is_well_formed(self):
        for iata, icao in app.IATA_TO_ICAO.items():
            self.assertRegex(iata, r"^(?:[A-Z][A-Z0-9]|[0-9][A-Z])$")
            for prefix in icao:
                self.assertRegex(prefix, r"^[A-Z]{3}$")

    def test_search_stops_at_first_match_and_reports_what_it_tried(self):
        asked = []

        def feed(url):
            asked.append(url.rsplit("/", 1)[1])
            if asked[-1] == "EZY8123":
                raise urllib.error.HTTPError(url, 404, "none", None, None)
            return {"ac": [{"hex": "1"}] if asked[-1] == "EJU8123" else []}

        with mock.patch.object(app, "get_json", feed):
            found, tried = app.search_aircraft("U28123")
        self.assertEqual((found, tried, asked), ([{"hex": "1"}], ["EZY8123", "EJU8123"], tried))


class DesignSystem(unittest.TestCase):
    def test_no_size_or_spacing_outside_the_system(self):
        sys.path.insert(0, str(Path(__file__).parents[1] / "tools"))
        import ui_audit
        html = Path(app.__file__).with_name("radar.html").read_text(encoding="utf-8")
        problems, sizes, _, _ = ui_audit.audit(html)
        self.assertEqual(problems, [])
        self.assertLessEqual(len({s for s in sizes if s.startswith("var(--t")}), 4)


if __name__ == "__main__":
    unittest.main()
