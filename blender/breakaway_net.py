"""Renders the Breakaway picture: a puck flying toward a hockey net.

Makes one picture for each look of the site. Everything is built by this
script, so there is no .blend file to keep.

Run from the repo root (Blender 4.2 or later):
    blender --background --factory-startup --python blender/breakaway_net.py -- out_folder [width]

It writes breakaway-day.png and breakaway-night.png. The site uses them as
images/breakaway-day.webp and images/breakaway-night.webp.
"""
import math
import sys

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]
WIDTH = int(ARGS[1]) if len(ARGS) > 1 else 1400

LOOKS = {
    "day": dict(world=(0.80, 0.82, 0.77), world_strength=0.9, ice=(0.80, 0.83, 0.81), ice_rough=0.16,
                boards=(0.84, 0.86, 0.81), strip=(0.50, 0.03, 0.002), strip_glow=0.0,
                frame=(0.43, 0.020, 0.001), net=(0.95, 0.95, 0.93), key=260, rim=(1.0, 0.80, 0.66), rim_power=45, exposure=0.55),
    "night": dict(world=(0.004, 0.005, 0.007), world_strength=1.0, ice=(0.020, 0.025, 0.031), ice_rough=0.13,
                  boards=(0.010, 0.012, 0.015), strip=(0.56, 1.0, 0.045), strip_glow=1.6,
                  frame=(0.42, 0.86, 0.03), net=(0.80, 0.84, 0.88), key=70, rim=(0.72, 1.0, 0.30), rim_power=16, exposure=0.35),
}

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
    obj.data.materials.append(mat)
    wire = obj.modifiers.new("wire", "WIREFRAME")
    wire.thickness = 0.0065
    wire.use_replace = True
    bpy.context.collection.objects.link(obj)


def area_light(location, target, size, power, color=(1, 1, 1)):
    light = bpy.data.lights.new("area", "AREA")
    light.energy = power
    light.size = size
    light.color = color
    obj = bpy.data.objects.new("area", light)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)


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
    netting(rows, cord)
    netting([[(x, y * r / 8, HEIGHT - 0.025 * math.sin(math.pi * r / 8)) for x, y, _ in top] for r in range(9)], cord)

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


def render(name, exposure):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 160
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = exposure
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = round(WIDTH * 0.72)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = f"{OUT}/breakaway-{name}.png"
    bpy.ops.render.render(write_still=True)


for look_name, settings in LOOKS.items():
    build(settings)
    render(look_name, settings["exposure"])
