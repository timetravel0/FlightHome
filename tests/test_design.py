"""Contrast of the Avorio e Corallo tokens that are actually on screen."""
import re
import unittest
from pathlib import Path

HTML = Path(__file__).parents[1].joinpath("radar.html").read_text(encoding="utf-8")


def luminance(value):
    value = value.lstrip("#")
    if len(value) == 3:
        value = "".join(c * 2 for c in value)
    channels = [int(value[i:i+2], 16) / 255 for i in (0, 2, 4)]
    channels = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
    return sum(k * c for k, c in zip((.2126, .7152, .0722), channels))


def ratio(a, b):
    a, b = sorted((luminance(a), luminance(b)), reverse=True)
    return (a + .05) / (b + .05)


def tokens(block):
    return {k: v.lower() for k, v in re.findall(r"--([\w-]+):(#[0-9a-fA-F]{3,8})(?=[;}\s]|$)", block)}


def block(start):
    return HTML.split(start, 1)[1].split("}", 1)[0]


LIGHT = tokens(block("body.ac{"))
SYSTEM_DARK = tokens(block('body.ac:not([data-mode="light"]){'))
DARK = tokens(block('body.ac[data-mode="dark"]{'))


class Design(unittest.TestCase):
    def test_dark_choice_matches_system_dark(self):
        self.assertEqual(SYSTEM_DARK, DARK)

    def test_text_on_panels(self):
        for theme in (LIGHT, {**LIGHT, **DARK}):
            for bg in ("ac-surface", "ac-bg", "ac-well"):
                for fg in ("ac-ink", "ac-muted", "warn"):
                    self.assertGreaterEqual(ratio(theme[fg], theme[bg]), 4.5, (fg, bg, theme[bg]))
            self.assertGreaterEqual(ratio(theme["ac-on-action"], theme["ac-accent"]), 4.5)
            self.assertGreaterEqual(ratio(theme["ac-accent"], theme["ac-tint"]), 4.5)

    def test_chart_bars_stand_out(self):
        for theme in (LIGHT, {**LIGHT, **DARK}):
            for bar in ("ac-bar", "ac-accent"):
                self.assertGreaterEqual(ratio(theme[bar], theme["ac-surface"]), 3, bar)

    def test_map_marks_follow_the_map_light(self):
        night = tokens(block("    [data-ambient]{")) | tokens(block("body.ac[data-ambient]{"))
        day = tokens(block('[data-ambient="day"]{--map-line')) | {"map-line": "#b93522"}
        day |= tokens(block('body.ac[data-ambient="day"]{'))
        self.assertIn('[data-ambient="day"]{--map-line:#b93522', HTML)
        for name in ("map-line", "map-route", "plane"):
            self.assertGreaterEqual(ratio(night[name], "#1c1f26"), 4.5, name)
            self.assertGreaterEqual(ratio(day[name], "#f2efe9"), 4.5, name)

    def test_warning_status_beats_the_button_colour(self):
        self.assertGreater(HTML.index("body.ac .status.stale{color:var(--warn)}"),
                           HTML.index("body.ac .btn{"))


if __name__ == "__main__":
    unittest.main()
