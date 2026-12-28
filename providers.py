"""Public ADS-B endpoints. Convert readsb variants before computing passes."""
import math
from dataclasses import dataclass
from urllib.parse import quote


@dataclass(frozen=True)
class Provider:
    name: str
    root: str
    version: int
    registration: str

    def area(self, lat, lon, radius):
        nm = max(1, min(250, math.ceil(radius / 1.852)))
        return f"{self.root}/v{self.version}/lat/{lat}/lon/{lon}/dist/{nm}"

    def lookup(self, kind, identifier):
        if kind == "reg":
            kind = self.registration
        return f"{self.root}/v2/{kind}/{quote(identifier, safe='')}"


FI = Provider("adsb.fi", "https://opendata.adsb.fi/api", 3, "registration")
LOL = Provider("adsb.lol", "https://api.adsb.lol", 2, "reg")
FIELDS = ("hex flight r t desc ownOp type lat lon alt_baro alt_geom gs track baro_rate geom_rate "
          "seen seen_pos mlat squawk category emergency messages").split()


def normalize(payload):
    rows = payload.get("ac", payload.get("aircraft")) if isinstance(payload, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Missing aircraft list")
    result = []
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("hex"), str) or not row["hex"].strip():
            raise ValueError("Invalid aircraft identifier")
        plane = {k: row[k] for k in FIELDS if row.get(k) is not None}
        for k in ("hex", "flight", "r", "t", "type", "desc", "ownOp"):
            if k in plane:
                if not isinstance(plane[k], str):
                    raise ValueError("Invalid aircraft text")
                plane[k] = plane[k].strip()
        plane["hex"] = plane["hex"].lower()
        for k in ("gs", "track", "baro_rate", "geom_rate", "seen", "seen_pos", "lat", "lon", "alt_geom", "alt_baro"):
            if k in plane and not (k == "alt_baro" and plane[k] == "ground"):
                if not isinstance(plane[k], (float, int)) or not math.isfinite(plane[k]):
                    raise ValueError("Invalid telemetry")
        result.append(plane)
    return result
