"""Bake the C1 inward carriageway and its surroundings from OpenStreetMap (ODbL).
Usage: python development/tracks/import-c1.py CACHE_DIRECTORY
Inputs: roads.json (Overpass motorway and motorway_link ways with geometry in central
Tokyo) and osm-tiles/*.osm (OSM map API excerpts along the ring). Requires shapely.
"""

import heapq
import json
import math
import random
import sys
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree
from shapely.geometry import LineString, Point, Polygon
from shapely.affinity import scale
from shapely.ops import substring, polygonize, unary_union
from shapely.strtree import STRtree

cache = Path(sys.argv[1])
output = Path("dist/assets/maps")
output.mkdir(parents=True, exist_ok=True)


def save(name, value):
    (output / name).write_text(json.dumps(value, separators=(",", ":")) + "\n", encoding="utf8")


def xy(lon, lat):
    return (139.75 - lon) * 90530, (lat - 35.675) * 110960


ways = json.loads((cache / "roads.json").read_text(encoding="utf8"))["elements"]
lines = {w["id"]: LineString([xy(p["lon"], p["lat"]) for p in w["geometry"]]) for w in ways}
edges = defaultdict(list)
for w in ways:
    edges[w["nodes"][0]].append(w)
first = next(w for w in ways if w["id"] == 4848875)  # northbound, Shiodome towards Ginza
queue = [(0, first["nodes"][-1], [])]
visited = set()
while queue:
    cost, node, path = heapq.heappop(queue)
    if node in visited:
        continue
    visited.add(node)
    if node == first["nodes"][0]:
        break
    for w in edges[node]:
        weight = 1 if w["tags"].get("ref") == "C1" else 8
        heapq.heappush(queue, (cost + weight * lines[w["id"]].length, w["nodes"][-1], path + [w["id"]]))
else:
    raise ValueError("The inward carriageway did not close")
ids = [first["id"], *path]
chain = LineString(
    [point for i in ids for point in list(lines[i].coords)[:-1]] + [lines[first["id"]].coords[0]]
)
start = 11200
ring = LineString(
    list(substring(chain, start, chain.length).coords) + list(substring(chain, 0, start).coords)[1:]
)
length = round(ring.length)


def coord(point):
    return [round(point[0], 1), round(point[1], 1)]


def flatten(points):
    return [v for p in points for v in coord(p)]


def station(raw):
    return round((raw - start) % chain.length)


def nearest(x, z):
    at = ring.project(Point(x, z))
    point = ring.interpolate(at)
    return round(at), math.hypot(point.x - x, point.y - z)


way_tags = {w["id"]: w["tags"] for w in ways}
raw = 0
intervals = []
for i in ids:
    end = raw + lines[i].length
    if way_tags[i].get("tunnel") == "yes":
        if intervals and abs(intervals[-1][1] - raw) < 1:
            intervals[-1][1] = end
        else:
            intervals.append([raw, end])
    raw = end
# Uniformly spaced controls, lightly filtered over six metres either side of sharp mapper vertices.
count = round(length / 14)
controls = []
for i in range(count):
    p = [ring.interpolate((i * ring.length / count + d) % ring.length) for d in [-6, 0, 6]]
    controls.append(((p[0].x + 2 * p[1].x + p[2].x) / 4, (p[0].y + 2 * p[1].y + p[2].y) / 4))


# Correct source layer at each station, including the long elevated southern reach.
def layer_at(at):
    raw = (at + start) % chain.length
    for end, layer in boundaries:
        if raw <= end:
            return layer
    return 0


boundaries = []
raw = 0
for i in ids:
    raw += lines[i].length
    boundaries.append((raw, int(way_tags[i].get("layer", 0))))
# Basins and street grids are kept separate from the rideable surface.
nodes = {}
objects = {}
relations = {}
for file in sorted((cache / "osm-tiles").glob("*.osm")):
    tree = ElementTree.parse(file)
    for node in tree.getroot():
        typ = node.tag
        if typ == "node":
            nodes[int(node.get("id"))] = xy(float(node.get("lon")), float(node.get("lat")))
        elif typ == "way":
            key = int(node.get("id"))
            if key not in objects:
                objects[key] = (
                    [int(n.get("ref")) for n in node.findall("nd")],
                    {t.get("k"): t.get("v") for t in node.findall("tag")},
                )
        elif typ == "relation":
            t = {t.get("k"): t.get("v") for t in node.findall("tag")}
            if t.get("natural") == "water" or t.get("leisure") == "park":
                relations[int(node.get("id"))] = (
                    [
                        int(m.get("ref"))
                        for m in node.findall("member")
                        if m.get("type") == "way" and m.get("role") == "outer"
                    ],
                    t,
                )


def polygon(points):
    shape = Polygon(points)
    if not shape.is_valid:
        shape = shape.buffer(0)
    return shape if shape.geom_type == "Polygon" and not shape.is_empty else None


corridor = ring.buffer(350)
buildings = []
roofs = []
sites = []
water = []
parks = []
streets = []
network = []
tree_obstacles = [lines[w["id"]].buffer(7) for w in ways if w["tags"].get("tunnel") != "yes"]


def area(shape, dest):
    for p in getattr(shape, "geoms", [shape]):
        if p.geom_type != "Polygon" or p.area < 70:
            continue
        simple = p.simplify(1.5, preserve_topology=True)
        if simple.geom_type == "Polygon":
            dest.append(flatten(list(simple.exterior.coords)[:-1]))


used = set()
wet_shapes = []
green_shapes = []
for members, t in relations.values():
    ls = [
        LineString([nodes[n] for n in objects[i][0]])
        for i in members
        if i in objects and all(n in nodes for n in objects[i][0])
    ]
    for poly in polygonize(ls):
        if poly.intersects(corridor):
            (wet_shapes if t.get("natural") == "water" else green_shapes).append(poly.intersection(corridor))
            used.update(members)
for i, (refs, t) in sorted(objects.items()):
    if len(refs) < 2 or any(n not in nodes for n in refs):
        continue
    pts = [nodes[n] for n in refs]
    if "building" in t and refs[0] == refs[-1] and len(pts) >= 4:
        poly = polygon(pts)
        if poly is None or poly.area < 65 or not corridor.intersects(poly):
            continue
        c = poly.centroid
        s, d = nearest(c.x, c.y)
        if d > 200 and poly.area < 500:
            continue
        # Keep the modelled roadway, shoulder, tunnel portals and rail foundations clear.
        if poly.distance(ring) < 9:
            continue
        tree_obstacles.append(poly)
        try:
            h = float(t.get("height", "").split(" ")[0])
        except ValueError:
            try:
                h = float(t.get("building:levels", "")) * 3.25
            except ValueError:
                h = min(49, 7 + math.sqrt(poly.area) * 0.58 + (i % 12))
        h = max(4, min(300, round(h, 1)))
        if d < 125 and 200 < poly.area < 2100 and 10 < h < 60 and i % 12 == 0:
            sites.append([s, *coord((c.x, c.y)), h, i % 7])
            continue
        shape = poly.simplify(0.9, preserve_topology=True)
        buildings.append([s, h, i % 8, *flatten(list(shape.exterior.coords)[:-1])])
        if h >= 14 and poly.area > 200 and i % 3 != 0:
            equipment = scale(poly.minimum_rotated_rectangle, xfact=0.32, yfact=0.24, origin="center")
            if poly.contains(equipment):
                roofs.append([h, round(h + 2.4 + i % 4, 1), *flatten(list(equipment.exterior.coords)[:-1])])
    elif (
        i not in used
        and (
            t.get("natural") == "water"
            or t.get("leisure") in ["park", "garden"]
            or t.get("landuse") == "forest"
        )
        and len(pts) > 3
        and refs[0] == refs[-1]
    ):
        poly = polygon(pts)
        if poly is not None and poly.intersects(corridor):
            (wet_shapes if t.get("natural") == "water" else green_shapes).append(poly.intersection(corridor))
    elif (
        t.get("highway") in ["primary", "secondary", "tertiary", "residential", "unclassified"]
        and t.get("tunnel") != "yes"
    ):
        line = LineString(pts).intersection(corridor)
        for l in getattr(line, "geoms", [line]):
            if l.geom_type == "LineString" and l.length > 20:
                tree_obstacles.append(l.buffer(4))
                streets.append(
                    [
                        {"primary": 12, "secondary": 10, "tertiary": 7}.get(t["highway"], 4),
                        *flatten(l.simplify(1).coords),
                    ]
                )
for shapes, dest in [(wet_shapes, water), (green_shapes, parks)]:
    if shapes:
        area(unary_union(shapes), dest)
# Small groves around the Imperial Palace moats and in the district parks. The
# park boundaries are mapped; individual crowns are scattered within those bounds.
randomizer = random.Random(367)
trees = []
obstacles = STRtree(tree_obstacles + wet_shapes)
for outline in parks:
    park = Polygon(list(zip(outline[::2], outline[1::2])))
    xmin, zmin, xmax, zmax = park.bounds
    for x in range(math.floor(xmin), math.ceil(xmax), 22):
        for z in range(math.floor(zmin), math.ceil(zmax), 22):
            pos = Point(x + randomizer.uniform(0, 12), z + randomizer.uniform(0, 12))
            if not park.contains(pos) or len(obstacles.query(pos, predicate="dwithin", distance=3)):
                continue
            s, distance = nearest(pos.x, pos.y)
            if 16 < distance < 165:
                trees.append([s, *coord(pos.coords[0]), randomizer.randrange(6, 12), randomizer.randrange(2)])
for w in ways:
    if w["id"] in ids or w["tags"].get("tunnel") == "yes":
        continue
    line = lines[w["id"]]
    if not line.intersects(ring.buffer(125)):
        continue
    run = []
    width = min(11, 3.3 * int(w["tags"].get("lanes", "1").split(";")[0])) + 1.6
    steps = math.ceil(line.length / 9)
    layer = int(w["tags"].get("layer", 0))
    for j in range(steps + 1):
        p = line.interpolate(line.length * j / steps)
        s, d = nearest(p.x, p.y)
        diff = max(-2, min(2, layer - layer_at(s)))
        # Neighbouring decks sometimes share the centreline in plan. Keep stacked
        # spans on separate levels and trim merge tips outside the playable lanes.
        if d < 145 and (d > 6.3 + width / 2 or diff != 0):
            run.append([*coord(p.coords[0]), s, diff])
        else:
            if len(run) > 2:
                network.append([round(width, 1), run])
            run = []
    if len(run) > 2:
        network.append([round(width, 1), run])
save(
    "c1-alignment.json",
    {
        "length": length,
        "finish": length - 160,
        "points": flatten(controls),
        "tunnels": sorted([station(a), station(b)] for a, b in intervals),
        "sites": sites,
        "trees": trees,
    },
)
save(
    "c1-tokyo.json",
    dict(buildings=buildings, roofs=roofs, water=water, parks=parks, streets=streets, network=network),
)
print(
    length,
    len(buildings),
    "buildings,",
    len(sites),
    "3D sites,",
    len(water),
    "water polygons,",
    len(parks),
    "parks,",
    len(network),
    "decks",
)
