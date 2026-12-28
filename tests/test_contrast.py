"""Conservative glass contrast checks on the two extreme tile backgrounds."""
import re
import unittest
from pathlib import Path


def color(value):
    if value.startswith('#'):
        return list(bytes.fromhex(value[1:]))
    return list(map(float, value[5:-1].split(',')))


def mix(layer, base):
    return [x*layer[3] + y*(1-layer[3]) for x,y in zip(layer,base)]


def luminance(rgb):
    channels = [((v/255+.055)/1.055)**2.4 if v>10.314 else v/3294.6 for v in rgb]
    return sum(k*v for k,v in zip((.2126,.7152,.0722),channels)) + .05


class Contrast(unittest.TestCase):
    def test_all_lights(self):
        html = Path(__file__).parents[1].joinpath('radar.html').read_text()
        for mode in ('day','sunset','night'):
            css = html.split(f'[data-ambient="{mode}"]'+'{')[1].split('}')[0]
            colors = {k:color(v) for k,v in re.findall('--([a-z-]+):(#[a-f0-9]+|rgba[^;]+);',css)}
            for tile in (0,255):
                for material in ('glass','glass-flat'):
                    glass = mix(colors[material],[tile]*3)
                    for bg in (glass,mix(colors['raise'],glass),colors['glass-solid']):
                        for key in ('ink','muted','accent','warn'):
                            a,b = luminance(colors[key]),luminance(bg)
                            self.assertGreaterEqual(max(a/b,b/a),4.8,(mode,key,material))
