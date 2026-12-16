"""Renders the Breakaway animation: a puck flies into a hockey net.

The site stacks three layers so they can move apart when the card tilts:
    ice    the rink without the puck, with the net's shadow and reflection
    net    the net alone, see-through; plus the frames where it bulges
    puck   the puck alone, see-through, one small square per frame
There is one set for every color scheme in Daylight and in Night.
Everything is built by this script, so there is no .blend file to keep.

Run from the repo root (Blender 4.2 or later), then pack the frames:
    blender --background --factory-startup --python blender/breakaway_net.py -- out_folder [variant ...]
    python blender/pack_frames.py out_folder

Variants: gold-day gold-night ember-day ember-night aurora-day aurora-night
          electric-day electric-night
Add "preview" for a quick, rough version.
"""
import json
import math
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]
PREVIEW = "preview" in ARGS
WIDTH, HEIGHT_PX = 1400, 1008     # full picture
NET_WIDTH = 800                   # the moving net frames are smaller
CELL = 320                        # square around the puck, in full-picture pixels

LOOKS = {
    "electric-day": dict(edge=0.35, world=(0.74, 0.80, 0.93), world_strength=0.9, ice=(0.77, 0.82, 0.90), ice_rough=0.16,
                         boards=(0.80, 0.85, 0.95), strip=(0.006, 0.022, 0.52), strip_glow=0.0,
                         frame=(0.006, 0.022, 0.52), net=(0.94, 0.96, 1.0), key=260, rim=(0.70, 0.82, 1.0),
                         rim_power=45, exposure=0.55),
    "electric-night": dict(edge=0.9, world=(0.002, 0.003, 0.010), world_strength=1.0, ice=(0.008, 0.012, 0.045), ice_rough=0.13,
                           boards=(0.003, 0.005, 0.020), strip=(0.10, 0.27, 1.0), strip_glow=6.0,
                           frame=(0.025, 0.075, 1.0), net=(0.72, 0.84, 1.0), key=75, rim=(0.28, 0.48, 1.0),
                           rim_power=40, exposure=0.35),
    "gold-day": dict(edge=0.35, world=(0.92, 0.84, 0.70), world_strength=0.9, ice=(0.88, 0.83, 0.73), ice_rough=0.16,
                     boards=(0.93, 0.86, 0.73), strip=(0.004, 0.006, 0.016), strip_glow=0.0,
                     frame=(0.36, 0.13, 0.015), net=(1.0, 0.97, 0.91), key=260, rim=(1.0, 0.84, 0.60),
                     rim_power=45, exposure=0.5),
    "gold-night": dict(edge=0.9, world=(0.003, 0.004, 0.011), world_strength=1.0, ice=(0.010, 0.014, 0.036), ice_rough=0.13,
                       boards=(0.004, 0.006, 0.017), strip=(0.80, 0.47, 0.05), strip_glow=2.2,
                       frame=(0.68, 0.42, 0.035), net=(0.95, 0.90, 0.80), key=75, rim=(1.0, 0.76, 0.34),
                       rim_power=22, exposure=0.35),
    "ember-day": dict(edge=0.35, world=(0.95, 0.78, 0.55), world_strength=0.9, ice=(0.90, 0.78, 0.66), ice_rough=0.16,
                      boards=(0.95, 0.80, 0.62), strip=(0.042, 0.003, 0.013), strip_glow=0.0,
                      frame=(0.39, 0.032, 0.003), net=(1.0, 0.95, 0.88), key=260, rim=(1.0, 0.70, 0.45),
                      rim_power=45, exposure=0.5),
    "ember-night": dict(edge=0.9, world=(0.010, 0.002, 0.004), world_strength=1.0, ice=(0.045, 0.010, 0.014), ice_rough=0.13,
                        boards=(0.020, 0.004, 0.006), strip=(1.0, 0.32, 0.047), strip_glow=2.4,
                        frame=(1.0, 0.24, 0.03), net=(1.0, 0.88, 0.74), key=75, rim=(1.0, 0.50, 0.20),
                        rim_power=22, exposure=0.35),
    "aurora-day": dict(edge=0.35, world=(0.80, 0.80, 0.95), world_strength=0.9, ice=(0.76, 0.86, 0.90), ice_rough=0.16,
                       boards=(0.82, 0.84, 0.97), strip=(0.011, 0.007, 0.127), strip_glow=0.0,
                       frame=(0.003, 0.155, 0.188), net=(0.96, 0.97, 1.0), key=260, rim=(0.70, 0.80, 1.0),
                       rim_power=45, exposure=0.5),
    "aurora-night": dict(edge=0.9, world=(0.004, 0.005, 0.018), world_strength=1.0, ice=(0.010, 0.022, 0.050), ice_rough=0.13,
                         boards=(0.005, 0.010, 0.030), strip=(0.115, 0.87, 0.63), strip_glow=2.4,
                         frame=(0.07, 0.78, 0.56), net=(0.90, 0.86, 1.0), key=75, rim=(0.55, 0.45, 1.0),
                         rim_power=30, exposure=0.35),
}

# The shot, 36 frames at 30 a second
FRAMES = 36
HIT = 11                          # the puck reaches the netting
NET_FRAMES = range(HIT, HIT + 16) # the netting moves in these
START = Vector((-0.800, -2.115, 0.128))
TARGET = Vector((0.56, 0.55, 0.90))
REST = Vector((0.40, 0.42, 0.0127))
GROWTH = 2.6                      # at true scale the puck would vanish by the net

# Net size in meters: 6 ft by 4 ft
HALF_WIDTH, HEIGHT, DEPTH, SHELF = 0.915, 1.22, 1.0, 0.45


def material(name, color, rough=0.5, metal=0.0, glow=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if glow:
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = glow
    return mat, shader


def tube(points, radius, mat):
    curve = bpy.data.curves.new("tube", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 6
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1)
    spline.use_smooth = True
    obj = bpy.data.objects.new("tube", curve)
    obj["net"] = True
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)


def back_curve(half, depth, z, steps=48):
    """The rounded back of the net, from the left post to the right post.

    A squarish ellipse, flat across the back, with evenly spaced points so
    the cords of the netting are evenly spaced too.
    """
    fine = []
    for i in range(2001):
        a = math.pi * i / 2000
        x = -math.copysign(abs(math.cos(a)) ** 0.62, math.cos(a)) * half
        fine.append((x, abs(math.sin(a)) ** 0.62 * depth, z))
    walked = [0.0]
    for p, q in zip(fine, fine[1:]):
        walked.append(walked[-1] + math.dist(p, q))
    out, i = [], 0
    for step in range(steps + 1):
        goal = walked[-1] * step / steps
        while i < len(fine) - 1 and walked[i] < goal:
            i += 1
        out.append(fine[i])
    return out


def netting(rows, mat):
    verts = [p for row in rows for p in row]
    n = len(rows[0])
    faces = [(r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i)
             for r in range(len(rows) - 1) for i in range(n - 1)]
    mesh = bpy.data.meshes.new("netting")
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new("netting", mesh)
    obj["net"] = True
    obj.data.materials.append(mat)
    wire = obj.modifiers.new("wire", "WIREFRAME")
    wire.thickness = 0.0065
    wire.use_replace = True
    bpy.context.collection.objects.link(obj)
    # Cords tied to the frame stay put; the middle moves most
    hold = []
    for r in range(len(rows)):
        for i in range(n):
            edge = min(r, len(rows) - 1 - r, i, n - 1 - i)
            hold.append(min(1.0, edge / 5))
    return obj, [Vector(v) for v in verts], hold


def bulge(sheet, frame):
    """Pushes the netting out where the puck hit it, then lets it swing back."""
    obj, rest, hold = sheet
    t = frame - HIT
    push = 0.0 if t < 0 else math.exp(-t / 5.0) * math.cos(t * 0.62 - 0.3)
    for vert, home, free in zip(obj.data.vertices, rest, hold):
        to_hit = TARGET - home
        near = math.exp(-to_hit.length_squared / 0.16) * push * free
        # Pushed back and up, with the cords around the hit drawn toward it
        vert.co = home + Vector((0.10, 0.40, 0.16)) * near + to_hit * (0.62 * near)
    obj.data.update()


def puck_pose(frame):
    """Where the puck is, how it is turned and how big it is on a frame."""
    if frame <= HIT:
        t = frame / HIT
        t = t * t * (0.55 + 0.45 * t)            # a quick start, then full speed
        place = START.lerp(TARGET, t)
        place.z += 0.08 * math.sin(math.pi * t)
        return place, Euler((0.36 + 0.75 * t, -0.62 + 1.0 * t, 6.2 * t)), 1 + (GROWTH - 1) * t
    t = (frame - HIT) / (FRAMES - 1 - HIT)
    fall = min(1.0, t / 0.6)
    floor = REST.z * GROWTH
    place = TARGET.lerp(REST, fall)
    place.z = TARGET.z + (floor - TARGET.z) * fall * fall
    if fall == 1.0:
        place.z += 0.09 * abs(math.sin((t - 0.6) / 0.4 * math.pi)) * (1 - t) * 2
    left = (1 - fall) ** 0.7                     # how much of the tilt is left
    return place, Euler((1.11 * left, 0.38 * left, 6.2 + 1.2 * t)), GROWTH


def area_light(location, target, size, power, color=(1, 1, 1)):
    light = bpy.data.lights.new("area", "AREA")
    light.energy = power
    light.size = size
    light.color = color
    obj = bpy.data.objects.new("area", light)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    return obj


def build(look):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    world = bpy.data.worlds.new("world")
    scene.world = world
    world.use_nodes = True
    sky = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    sky.inputs["Color"].default_value = (*look["world"], 1)
    sky.inputs["Strength"].default_value = look["world_strength"]

    # Ice, with faint skate marks in the reflections
    ice, shader = material("ice", look["ice"], look["ice_rough"])
    nodes, links = ice.node_tree.nodes, ice.node_tree.links
    coords = nodes.new("ShaderNodeTexCoord")
    stretch = nodes.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (2.2, 34, 1)
    stretch.inputs["Rotation"].default_value = (0, 0, 0.9)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.5
    noise.inputs["Detail"].default_value = 6
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    links.new(coords.outputs["Object"], stretch.inputs["Vector"])
    links.new(stretch.outputs["Vector"], noise.inputs["Vector"])
    links.new(noise.outputs[0], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    bpy.ops.mesh.primitive_plane_add(size=40)
    bpy.context.object.data.materials.append(ice)

    # Goal line
    line, _ = material("line", look["frame"], 0.5)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.0008))
    bpy.context.object.scale = (30, 0.05, 1)
    bpy.context.object.data.materials.append(line)

    # Boards behind the net with a colored strip along the bottom
    boards, _ = material("boards", look["boards"], 0.35)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 4.1, 0.6))
    bpy.context.object.scale = (40, 0.1, 1.2)
    bpy.context.object.data.materials.append(boards)
    strip, _ = material("strip", look["strip"], 0.4, glow=look["strip_glow"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 4.04, 0.09))
    bpy.context.object.scale = (40, 0.02, 0.07)
    bpy.context.object.data.materials.append(strip)

    # Net
    frame, _ = material("frame", look["frame"], 0.28)
    corner = 0.07
    bend = [(HALF_WIDTH - corner + corner * math.sin(a), 0, HEIGHT - corner + corner * math.cos(a))
            for a in (math.pi / 2 * i / 12 for i in range(13))]
    right = [*bend, (HALF_WIDTH, 0, 0)]
    left = [(-x, y, z) for x, y, z in right]
    tube([*left[::-1], *right], 0.030, frame)
    top = back_curve(HALF_WIDTH - 0.03, SHELF, HEIGHT - 0.01)
    base = back_curve(HALF_WIDTH - 0.03, DEPTH, 0.03)
    tube(top, 0.018, frame)
    tube(base, 0.024, frame)
    tube([(0, SHELF, HEIGHT), (0, DEPTH, 0.03)], 0.018, frame)

    cord, _ = material("cord", look["net"], 0.8)
    rows = []
    for r in range(25):
        t = r / 24
        sag = 0.05 * math.sin(math.pi * t)
        rows.append([(a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t - sag, a[2] * (1 - t) + b[2] * t)
                     for a, b in zip(top, base)])
    sheets = [netting(rows, cord), netting([[(x, y * r / 8, HEIGHT - 0.025 * math.sin(math.pi * r / 8)) for x, y, _ in top] for r in range(9)], cord)]

    # Puck: 3 in by 1 in of rubber, tilted as it flies
    rubber, shader = material("rubber", (0.013, 0.013, 0.014), 0.42)
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=0.0381, depth=0.0254,
                                        location=(-0.800, -2.115, 0.128), rotation=(0.36, -0.62, 0))
    puck = bpy.context.object
    puck.data.materials.append(rubber)
    edge = puck.modifiers.new("edge", "BEVEL")
    edge.width = 0.0026
    edge.segments = 4
    edge.limit_method = "ANGLE"
    bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
    puck.name = "puck"
    puck.rotation_mode = "XYZ"

    area_light((-2.2, -2.6, 3.4), (0, -0.6, 0.3), 2.6, look["key"])
    area_light((0.5, -1.2, 0.8), puck.location, 0.5, look["rim_power"] * 0.35, look["rim"])
    area_light((-1.6, 1.8, 1.9), (0, -0.4, 0.5), 1.2, look["rim_power"] * 1.4, look["rim"])

    camera = bpy.data.cameras.new("camera")
    camera.lens = 33
    camera.dof.use_dof = True
    camera.dof.focus_object = puck
    camera.dof.aperture_fstop = 13.0
    obj = bpy.data.objects.new("camera", camera)
    obj.location = (-0.98, -2.45, 0.185)
    obj.rotation_euler = (Vector((0.02, 0.0, 0.43)) - Vector(obj.location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    scene.camera = obj
    return puck, sheets


def render(path, samples, width=WIDTH, box=None):
    scene = bpy.context.scene
    scene.cycles.samples = 12 if PREVIEW else samples
    scene.render.resolution_x = width
    scene.render.resolution_y = round(width * HEIGHT_PX / WIDTH)
    scene.render.use_border = scene.render.use_crop_to_border = box is not None
    if box:
        scene.render.border_min_x, scene.render.border_min_y, scene.render.border_max_x, scene.render.border_max_y = box
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def show(layer, puck):
    """Only the chosen layer faces the camera. The others still light it and
    show up in its reflections, except that the net and the puck ignore each
    other."""
    for obj in bpy.context.scene.objects:
        if obj.type not in {"MESH", "CURVE"}:
            continue
        mine = "puck" if obj == puck else "net" if obj.get("net") else "ice"
        obj.visible_camera = mine == layer
        # The moving net would throw odd shadows on the puck, so it sits that pass out
        obj.hide_render = (obj == puck and layer != "puck") or (mine == "net" and layer == "puck")
    bpy.context.scene.render.film_transparent = layer != "ice"


def render_variant(name, look):
    puck, sheets = build(look)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = look["exposure"]
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    folder = f"{OUT}/{name}"
    os.makedirs(folder, exist_ok=True)

    show("ice", puck)
    render(f"{folder}/ice.png", 160)
    show("net", puck)
    render(f"{folder}/net.png", 160)
    for frame in NET_FRAMES:
        for sheet in sheets:
            bulge(sheet, frame)
        render(f"{folder}/net-{frame:02d}.png", 48, NET_WIDTH)
    for sheet in sheets:
        bulge(sheet, -1)

    show("puck", puck)
    # A small light that travels with the puck, so its edge never gets lost
    spot = area_light((0, 0, 0.5), (0, 0, 0), 0.14, 1, look["rim"])
    path = []
    for frame in range(FRAMES):
        puck.location, puck.rotation_euler, size = puck_pose(frame)
        puck.scale = (size, size, size)
        spot.location = puck.location + Vector((0.20, 0.10, 0.13)) * size
        spot.data.energy = 0.9 * size * size * look["edge"]
        bpy.context.view_layer.update()
        view = world_to_camera_view(scene, scene.camera, puck.location)
        # Whole pixels, so the square lands exactly where the site puts it
        left = round(view.x * WIDTH - CELL / 2)
        bottom = round(view.y * HEIGHT_PX - CELL / 2)
        render(f"{folder}/puck-{frame:02d}.png", 64,
               box=(left / WIDTH, bottom / HEIGHT_PX, (left + CELL) / WIDTH, (bottom + CELL) / HEIGHT_PX))
        path.append([left, HEIGHT_PX - bottom - CELL])
    with open(f"{OUT}/path.json", "w") as file:
        json.dump(path, file)


for variant, settings in LOOKS.items():
    wanted = [a for a in ARGS[1:] if a != "preview"]
    if not wanted or variant in wanted:
        render_variant(variant, settings)
