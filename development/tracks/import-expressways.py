"""Bake the three Point to Point carriageways from OpenStreetMap via Valhalla.

Run from any directory with Python 3. Map data © OpenStreetMap contributors, ODbL 1.0.
Coordinates use longitude, latitude. The middle Osaka waypoint selects the clockwise Loop Line.
"""
import json
import math
from bisect import bisect_right
from itertools import accumulate
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

ROUTES = {
    "wangan-west": [(139.757713, 35.613084), (139.688992, 35.467461)],
    "yokohane-down": [(139.745011, 35.600209), (139.676218, 35.493588)],
    "hanshin-run": [(135.495306, 34.682055), (135.509641, 34.691311), (135.502855, 34.655723)],
}
STEP = 12
OSAKA_PORT_FINISH = (135.47351, 34.67525)
OUT = Path(__file__).resolve().parents[2] / "dist/assets/maps/wangan-alignments.json"


def decode(shape):
    """Decode Valhalla's delta-encoded polyline6 into (longitude, latitude)."""
    deltas = []
    value = shift = 0
    for char in shape:
        code = ord(char) - 63
        value |= (code & 31) << shift
        if code < 32:
            deltas.append(~(value >> 1) if value & 1 else value >> 1)
            value = shift = 0
        else:
            shift += 5
    return [(x / 1e6, y / 1e6) for y, x in zip(accumulate(deltas[::2]), accumulate(deltas[1::2]))]


def alignment(legs):
    coords = []
    for leg in legs:
        points = decode(leg["shape"])
        coords.extend(points[1:] if coords else points)
    lon, lat = coords[0]
    scale = 111320 * math.cos(math.radians(lat))
    xy = [((lon - x) * scale, (y - lat) * 110960) for x, y in coords]
    stations = [0, *accumulate(math.dist(a, b) for a, b in zip(xy, xy[1:]))]

    def point(distance):
        d = min(stations[-1], max(0, distance))
        i = min(len(xy) - 2, bisect_right(stations, d) - 1)
        t = (d - stations[i]) / max(1e-8, stations[i+1] - stations[i])
        return tuple((1-t)*a + t*b for a, b in zip(xy[i], xy[i+1]))

    headings = []
    for station in range(0, math.ceil(stations[-1] / STEP) * STEP + 1, STEP):
        a, b = point(station - 15), point(station + 15)
        angle = math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))
        if headings:
            last = headings[-1] / 100
            angle = last + (angle - last + 180) % 360 - 180
        headings.append(round(angle * 100))
    return {"origin": [lon, lat], "length": round(stations[-1]), "step": STEP, "heading": headings}


if __name__ == "__main__":
    result = {}
    for name, route in ROUTES.items():
        query = {"locations": [{"lon": x, "lat": y} for x, y in route], "costing": "auto", "units": "kilometers"}
        url = "https://valhalla1.openstreetmap.de/route?" + urlencode({"json": json.dumps(query)})
        with urlopen(url, timeout=45) as response:
            legs = json.load(response)["trip"]["legs"]
        if name == "hanshin-run":
            # Follow the Loop Line through Minatomachi, then Route 16 past Awaza towards the port.
            points = ";".join(f"{lon},{lat}" for lon, lat in [route[-1], OSAKA_PORT_FINISH])
            url = f"https://routing.openstreetmap.de/routed-car/route/v1/driving/{points}?overview=full&geometries=polyline6"
            with urlopen(url, timeout=45) as response:
                legs.append({"shape": json.load(response)["routes"][0]["geometry"]})
        result[name] = alignment(legs)
    OUT.write_bytes((json.dumps(result, separators=(",", ":")) + "\n").encode("utf8"))
