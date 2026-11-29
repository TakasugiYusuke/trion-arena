"""Build the editable model, animated GLB and studio preview with Blender."""

from math import pi, radians
from pathlib import Path

import bpy
from mathutils import Vector


OUTPUT = Path(__file__).resolve().parent


def material(name, color, metallic=0.0, glow=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = 0.34
    shader.inputs["Emission Color"].default_value = mat.diffuse_color
    shader.inputs["Emission Strength"].default_value = glow
    return mat


def part(name, parent, location, size, mat, bevel=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.parent = parent
    obj.location = location
    obj.data.materials.append(mat)
    rounded = obj.modifiers.new("Edge chamfers", "BEVEL")
    rounded.width = bevel
    rounded.segments = 1
    obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return obj


def shell(name, parent, sections, materials):
    """Loft a six-sided armored section along the local Y axis."""
    verts, faces = [], []
    for x, y, z, width, height in sections:
        for dx, dz in ((-1, 0), (-0.65, 0.65), (0, 1), (0.65, 0.65), (1, 0), (0, -0.55)):
            verts.append((x + dx * width, y, z + dz * height))
    faces.append(tuple(reversed(range(6))))
    for ring in range(len(sections) - 1):
        for edge in range(6):
            a = ring * 6 + edge
            b = ring * 6 + (edge + 1) % 6
            faces.append((a, b, b + 6, a + 6))
    faces.append(tuple(range(len(verts) - 6, len(verts))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    for mat in materials:
        mesh.materials.append(mat)
    for poly in list(mesh.polygons)[1:-1]:
        edge = (poly.index - 1) % 6
        poly.material_index = 1 if edge in (4, 5) else 0
    return obj


def pivot(name, parent, location):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    obj.empty_display_size = 0.08
    return obj


def clip(name, poses):
    for obj, channels in poses:
        for channel, axis, keys in channels:
            for frame, value in keys:
                getattr(obj, channel)[axis] = value
                obj.keyframe_insert(channel, index=axis, frame=frame)
        action = obj.animation_data.action
        action.name = f"{name} - {obj.name}"
        track = obj.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 1, action)
        track.mute = True
        obj.animation_data.action = None


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.render.fps = 60
    scene.frame_end = 37
    bpy.context.preferences.filepaths.save_version = 0
    armor = material("Ceramic / pale blue", (0.34, 0.48, 0.57), 0.55)
    dark = material("Frame / graphite", (0.035, 0.055, 0.075), 0.62)
    steel = material("Edge / brushed steel", (0.52, 0.62, 0.70), 0.75)
    cyan = material("Sensor / ice blue", (0.025, 0.64, 0.85), glow=2.4)
    amber = material("Warning / hot orange", (1.0, 0.12, 0.022), glow=3.0)
    root = pivot("Marmod Prototype", None, (0, 0, 0))
    hull = pivot("Hull Pivot", root, (0, 0, 0.64))

    for side in (-1, 1):
        shell("Split mantle", hull, [
            (side * x, y, z, w, h) for x, y, z, w, h in (
                (0.12, -0.48, 0.05, 0.086, 0.05),
                (0.205, -0.27, 0.09, 0.19, 0.13),
                (0.23, 0.04, 0.12, 0.22, 0.17),
                (0.19, 0.31, 0.085, 0.17, 0.13),
                (0.12, 0.56, 0.015, 0.028, 0.047),
            )
        ], (armor, dark))
    part("Recessed chassis", hull, (0, 0.02, -0.105), (0.62, 0.78, 0.16), dark, 0.05)
    part("Dorsal spine", hull, (0, 0.08, 0.215), (0.28, 0.56, 0.15), dark, 0.045)
    part("Sensor housing", hull, (0, -0.429, 0.005), (0.41, 0.12, 0.15), dark, 0.045)
    part("Sensor slit", hull, (0, -0.493, 0.018), (0.24, 0.015, 0.033), cyan, 0.007)
    for index in range(5):
        part(f"Spine vent {index + 1}", hull, (0, -0.10 + index * 0.078, 0.294),
             (0.16, 0.023, 0.012), steel, 0.004)

    legs, blades, signals = [], [], []
    for side, label in ((-1, "L"), (1, "R")):
        part(f"Shoulder plate {label}", hull, (side * 0.32, -0.20, 0.10),
             (0.23, 0.30, 0.15), armor, 0.04)
        blade = pivot(f"Cutter pivot {label}", hull, (side * 0.35, -0.25, -0.01))
        part(f"Cutter socket {label}", blade, (0, 0, 0), (0.19, 0.18, 0.19), dark, 0.036)
        shell(f"Sickle {label}", blade, [
            (side * x, y, z, w, h) for x, y, z, w, h in (
                (-0.07, -0.55, 0.14, 0.003, 0.004),
                (0.04, -0.43, 0.075, 0.049, 0.045),
                (0.087, -0.30, 0.03, 0.088, 0.077),
                (0.068, -0.15, 0.02, 0.080, 0.089),
                (0, 0, 0, 0.060, 0.057),
            )
        ], (steel, dark))
        signal = part(f"Warning lamp {label}", blade, (side * 0.042, -0.17, 0.105),
                      (0.068, 0.18, 0.042), amber, 0.014)
        blades.append((blade, side))
        signals.append(signal)
        for end, y in (("Front", -0.20), ("Rear", 0.31)):
            leg = pivot(f"{end} leg {label}", root, (side * 0.29, y, 0.47))
            upper = part(f"{end} actuator {label}", leg, (side * 0.068, 0, -0.074),
                         (0.135, 0.15, 0.25), dark, 0.027)
            upper.rotation_euler.y = radians(-side * 40)
            lower = part(f"{end} greave {label}", leg, (side * 0.15, 0.025, -0.29),
                         (0.145, 0.16, 0.31), armor, 0.038)
            lower.rotation_euler.x = radians(-10)
            part(f"{end} foot {label}", leg, (side * 0.15, -0.015, -0.434),
                 (0.15, 0.24, 0.072), dark, 0.025)
            legs.append((leg, side if end == "Front" else -side))

    spin = "rotation_euler"
    for signal in signals:
        signal.scale = (0.001,) * 3
    clip("walk", [
        (leg, [(spin, 0, [(1, 0), (7, phase * 0.27), (13, 0),
                         (19, -phase * 0.27), (25, 0)]),
               ("location", 2, [(1, 0.47), (7, 0.47 + (0.055 if phase > 0 else 0)),
                                (13, 0.47), (19, 0.47 + (0.055 if phase < 0 else 0)), (25, 0.47)])])
        for leg, phase in legs
    ])
    clip("windup", [
        (blade, [(spin, 0, [(1, 0), (16, -0.55)]),
                 (spin, 2, [(1, 0), (16, side * 0.48)])])
        for blade, side in blades
    ] + [(lamp, [("scale", axis, [(1, 0.001), (6, 1), (16, 1)]) for axis in range(3)])
         for lamp in signals])
    clip("slash", [
        (blade, [(spin, 0, [(1, -0.55), (4, 0.39), (11, 0.25), (37, 0)]),
                 (spin, 2, [(1, side * 0.48), (4, -side * 0.28),
                            (11, -side * 0.12), (37, 0)])])
        for blade, side in blades
    ] + [(lamp, [("scale", axis, [(1, 1), (5, 0.001), (37, 0.001)]) for axis in range(3)])
         for lamp in signals])
    for blade, _ in blades:
        blade.rotation_euler = (0, 0, 0)
    for leg, _ in legs:
        leg.rotation_euler.x = 0
        leg.location.z = 0.47
    for signal in signals:
        signal.scale = (0.001,) * 3

    bpy.ops.object.select_all(action="SELECT")
    for obj in list(scene.objects):
        if obj.animation_data:
            for track in obj.animation_data.nla_tracks:
                track.mute = False
    # Blender -Y maps to glTF +Z. The game expects forward to be -Z.
    root.rotation_euler.z = pi
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT / "marmod.glb"), use_selection=True,
        export_apply=True, export_animation_mode="NLA_TRACKS", export_anim_slide_to_zero=True,
    )
    root.rotation_euler.z = 0
    for obj in list(scene.objects):
        if obj.animation_data:
            for track in obj.animation_data.nla_tracks:
                track.mute = track.name != "windup"

    preview(scene)
    scene.frame_set(12)
    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    bpy.context.view_layer.objects.active = root
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
                area.spaces.active.shading.color_type = "MATERIAL"
                area.spaces.active.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / "marmod.blend"))
    bpy.ops.render.render(write_still=True)


def preview(scene):
    studio = bpy.data.collections.new("Preview studio")
    scene.collection.children.link(studio)

    def move_to_studio(obj):
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
        studio.objects.link(obj)

    floor = material("Studio / slate", (0.045, 0.065, 0.091), 0.12)
    move_to_studio(part("Studio floor", None, (0, 0, -0.055), (200, 200, 0.10), floor))
    bpy.ops.object.camera_add(location=(1.65, -3.9, 3.05))
    camera = bpy.context.object
    move_to_studio(camera)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 2.30
    aim(camera, (0, -0.08, 0.45))
    scene.camera = camera
    for name, location, color, power, size in (
        ("Key", (1.4, -2.5, 3.8), (0.81, 0.89, 1.0), 370, 3.0),
        ("Fill", (-2.3, -0.8, 2.1), (0.43, 0.70, 1.0), 170, 2.5),
        ("Rim", (0.4, 2.4, 2.8), (1.0, 0.58, 0.31), 430, 2.0),
    ):
        light = bpy.data.lights.new(name, "AREA")
        light.energy, light.color, light.size = power, color, size
        obj = bpy.data.objects.new(name, light)
        studio.objects.link(obj)
        obj.location = location
        aim(obj, (0, 0, 0.4))
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 760
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUTPUT / "preview.png")


if __name__ == "__main__":
    build()
