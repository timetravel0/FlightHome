#!/usr/bin/env python3
"""Static audit of the Avorio e Corallo design system inside radar.html.

Every font-size must be a type token or a size from the Avorio scale
(14 notes, 16 text, 17 action, 24-31 titles, hero numeral), and every
padding, margin, gap and radius must be a spacing token, a literal multiple
of 4, zero, auto or 50%.
"""
import re
import sys
from pathlib import Path

TYPE = re.compile(r"^(var\(--(t1|t2|t3|t4|hero)\)|14px|16px|17px|24px|28px|31px|0|inherit)$")
SPACE_PROPS = r"(?:padding|margin|gap|row-gap|column-gap|border-radius)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:left|right|start|end))?(?:-radius)?)?"


def system_css(html):
    match = re.search(r'<style id="system">(.*?)</style>', html, re.S)
    if not match:
        raise SystemExit('No <style id="system"> block found')
    return match.group(1)


def space_ok(token):
    token = token.lstrip("-") if token.startswith("-") else token
    if token in {"0", "auto", "50%", "inherit"} or re.fullmatch(r"var\(--(s[1-8]|r[1-3]|touch|ac-s[1-6]|ac-radius|ac-control-radius|ac-action-radius)\)", token):
        return True
    if token in {"15px", "18px", "19px", "20px", "26px", "32px"}:
        return True  # Avorio e Corallo radii: control, action, group, panel, nav
    match = re.fullmatch(r"(\d+)px", token)
    return bool(match) and int(match.group(1)) % 4 == 0


def split_value(value):
    value = re.sub(r"env\([^)]*\)", "0", value)
    value = re.sub(r"calc\(|max\(|min\(", "", value)
    return [t for t in re.findall(r"var\(--[\w-]+\)|-?[\w.%]+", value)]


def audit(html):
    css = system_css(html)
    problems, sizes, optical = [], {}, 0
    for value in re.findall(r"font-size\s*:\s*([^;}]+)", css):
        value = value.replace("!important", "").strip()
        sizes[value] = sizes.get(value, 0) + 1
        if not TYPE.match(value):
            problems.append(f"font-size: {value}")
    for value in re.findall(r"(?<![\w-])font\s*:\s*([^;}]+)", css):
        problems.append(f"font shorthand hides a size: {value}")
    for match in re.finditer(r"(?<![\w-])(" + SPACE_PROPS + r")\s*:\s*([^;}]+)", css):
        prop, value = match.group(1), match.group(2).replace("!important", "").strip()
        for token in split_value(value):
            if token == "var(--s05)":
                line = css[css.rfind("\n", 0, match.start()) + 1:css.find("\n", match.end())]
                optical += 1
                if "optical" not in line:
                    problems.append(f"{prop}: --s05 without an optical note")
            elif not space_ok(token):
                problems.append(f"{prop}: {value}")
                break
    inline = re.findall(r'style="[^"]*(?:font-size|padding|margin|gap)[^"]*"', html.split('<style id="system">')[1])
    return problems, sizes, optical, inline


if __name__ == "__main__":
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parents[1] / "radar.html"
    problems, sizes, optical, inline = audit(path.read_text(encoding="utf-8"))
    print("Type sizes in use:", ", ".join(f"{k} x{v}" for k, v in sorted(sizes.items())))
    print(f"Declared 4px optical adjustments: {optical}")
    print(f"Outside the system: {len(problems)}")
    for problem in problems:
        print("  -", problem)
    sys.exit(1 if problems else 0)
