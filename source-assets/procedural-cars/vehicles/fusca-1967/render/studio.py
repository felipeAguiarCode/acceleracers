"""Render an independent studio still of any of the three exported static poses."""

import bpy
import math
import sys
from pathlib import Path

from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Run in Blender background mode. See README.md.")
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
folder = Path(__file__).resolve().parent

mode = args[0] if args else "normal"
if mode not in {"normal", "herbie", "black"}:
    raise ValueError("Choose normal, herbie or black")
suf = "" if mode == "normal" else "-" + mode
w = int(args[1]) if len(args) > 1 else 1536
samples = int(args[2]) if len(args) > 2 else 48
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

scene.render.engine = "CYCLES"
scene.cycles.samples = samples
try:
    import _cycles

    scene.cycles.use_denoising = bool(_cycles.with_openimagedenoise)
except (AttributeError, ImportError):
    scene.cycles.use_denoising = False
scene.cycles.max_bounces = 5
scene.cycles.transparent_max_bounces = 10
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.use_adaptive_sampling = True
scene.cycles.sample_clamp_indirect = 4.0
scene.render.resolution_x = w
scene.render.resolution_y = round(w * 9 / 16)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(folder / ("fusca-" + mode + "-" + str(w) + ".png"))
scene.world = bpy.data.worlds.new("Gallery")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.51, 0.58, 0.65, 1)
bg.inputs[1].default_value = 0.34
source = folder.parent / "dist" / ("fusca-1967-v2" + suf + ".glb")
if not source.exists():
    raise FileNotFoundError(
        "Extract fusca-1967-v2-modelos.zip in the project folder first."
    )
bpy.ops.import_scene.gltf(filepath=str(source))
print("LOADED", len(bpy.data.objects), len(bpy.data.materials))
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    bs = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bs is None:
        continue
    if m.name in ("Windscreen", "Backlight", "Side glass"):
        bs.inputs["Alpha"].default_value = 1.0
        bs.inputs["Base Color"].default_value = (0.19, 0.22, 0.2, 1)
        bs.inputs["Roughness"].default_value = 0.05
        bs.inputs["Metallic"].default_value = 0.34
        bs.inputs["Coat Weight"].default_value = 0.35
        out = next(n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL")
        mix = m.node_tree.nodes.new("ShaderNodeMixShader")
        transp = m.node_tree.nodes.new("ShaderNodeBsdfTransparent")
        transp.inputs[0].default_value = (0.73, 0.81, 0.78, 1)
        mix.inputs[0].default_value = 0.71
        m.node_tree.links.new(bs.outputs[0], mix.inputs[1])
        m.node_tree.links.new(transp.outputs[0], mix.inputs[2])
        m.node_tree.links.new(mix.outputs[0], out.inputs[0])


def place(obj, pt):
    obj.rotation_euler = (Vector(pt) - obj.location).to_track_quat("-Z", "Y").to_euler()


def panel(name, loc, target, x, y, power, color, visible=True):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = power
    data.shape = "RECTANGLE"
    data.size = x
    data.size_y = y
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = loc
    place(obj, target)
    obj.visible_glossy = visible
    return obj


def finish(name, rgb, rough=0.7, met=0.015):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = met
    return m


# Broad cyc, rolled seamlessly into the far wall.
dx, dy = 0.628, 0.778
pts = [(-25, -0.002), (1.6, -0.002), (2.3, -0.002)]
for i in range(25):
    a = i / 24 * math.pi / 2
    pts.append((3.65 + 1.8 * math.sin(a), 1.8 - 1.8 * math.cos(a) - 0.002))
pts.append((5.45, 12))
verts = [
    (dx * r - dy * side, dy * r + dx * side, h) for r, h in pts for side in [-26, 26]
]
mesh = bpy.data.meshes.new("Cyc")
mesh.from_pydata(
    verts, [], [(k, k + 2, k + 3, k + 1) for k in range(0, len(verts) - 2, 2)]
)
mesh.update()
for f in mesh.polygons:
    f.use_smooth = True
obj = bpy.data.objects.new("Cyc", mesh)
scene.collection.objects.link(obj)
mat = finish("Warm plaster", (0.188, 0.185, 0.172), 0.46)
mesh.materials.append(mat)


def flag(name, loc, size, rgb):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.dimensions = size
    o.data.materials.append(finish(name, rgb))
    o.visible_camera = False


flag("Black flag", (-5, -0.8, 1.12), (0.02, 8.0, 1.65), (0.016, 0.018, 0.023))
flag("Bounce", (-0.5, -5, 0.55), (9.0, 0.08, 1.1), (0.65, 0.66, 0.68))
flag("Tall V-flat", (3.8, -3.0, 2.4), (0.07, 5, 4.8), (0.021, 0.023, 0.027))
panel("Longbox", (-0.5, 0, 5.6), (0, 0, 0.25), 6.1, 1.88, 830, (1.0, 0.98, 0.935))
panel("North", (-3.7, -4.0, 3.15), (-0.65, 0, 0.8), 3.4, 2.5, 365, (0.84, 0.92, 1))
panel("Strip", (2.4, -2.85, 2.28), (0.86, 0, 0.8), 3.8, 0.37, 245, (1.0, 0.89, 0.7))
panel("Door", (-4.6, 1.35, 2.0), (-1, 0, 0.78), 1.08, 3.1, 275, (1.0, 0.9, 0.776))
panel("Feather light", (1.3, 3.7, 3.9), (0.71, 0, 1.0), 4.6, 1.3, 510, (0.85, 0.92, 1))
panel(
    "Wash",
    (-1.62, 3.0, 1.55),
    (1.6, 5.5, 0.87),
    4.0,
    1.5,
    380,
    (1.0, 0.88, 0.73),
    False,
)
panel(
    "Floor bounce", (-0.34, -3.2, 0.33), (-0.1, 0, 0.78), 5.0, 0.55, 32, (0.94, 0.98, 1)
)
bpy.ops.object.camera_add(location=(-5.55, -7.7, 2.25))
camera = bpy.context.object
place(camera, (-0.15, 0, 0.717))
scene.camera = camera
camera.data.lens = 68
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = -0.66
bpy.ops.render.render(write_still=True)
