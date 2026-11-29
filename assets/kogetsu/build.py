"""Build the original training blade and its preview."""
from pathlib import Path
from math import pi
import runpy
import bpy

out = Path(__file__).resolve().parent
studio = runpy.run_path(str(out.parent / "marmod" / "build.py"))
material, part = studio["material"], studio["part"]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
root = studio["pivot"]("Kogetsu grip center", None, (0, 0, 0))
metal = material("Warm trion core", (1,.88,.43), .05, glow=6)
edge = material("Luminous edge", (1,.95,.65), .05, glow=7)
black = material("Midnight ceramic", (.024,.043,.068), .52)
wrap = material("Grip bands", (.21,.28,.41), .25)
trim = material("Satin nickel", (.48,.50,.52), .46)

def sweep(name, rings, mats):
    vertices, faces = [], []
    for x, y, width, thick in rings:
        for u,v in ((-1,0),(-.38,1),(.56,.9),(1,0),(.56,-.9),(-.38,-1)):
            vertices.append((x+u*width,y,v*thick))
    faces.append(tuple(reversed(range(6))))
    for i in range(len(rings)-1):
        for k in range(6):
            a=i*6+k
            b=i*6+(k+1)%6
            faces.append((a,b,b+6,a+6))
    faces.append(tuple(range(len(vertices)-6,len(vertices))))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent=root
    for m in mats:
        mesh.materials.append(m)
    for f in list(mesh.polygons)[1:-1]:
        f.material_index=(0,1,2,2,1,0)[(f.index-1)%6]

rings=[(0,.13,.033,.009),(0,.21,.031,.009),(-.008,.53,.028,.008),(-.014,.78,.027,.007),(-.026,.96,.023,.005),(-.039,1.025,.015,.003),(-.056,1.065,.001,.001)]
sweep("Curved blade",rings,(metal,metal,edge))
part("Grip",root,(0,0,0),(.043,.22,.038),black,.009)
for i in range(8):
    band=part("Grip rib",root,(0,-.085+i*.024,0),(.047,.022,.041),wrap,.004)
    band.rotation_euler.z=.045
part("Pommel",root,(0,-.119,0),(.052,.025,.044),wrap,.005)
part("Crossguard",root,(0,.116,0),(.075,.022,.047),black,.013)
part("Collar",root,(0,.145,0),(.072,.075,.052),wrap,.007)
part("Silver collar inset",root,(0,.144,.026),(.008,.049,.003),trim,.002)
bpy.ops.export_scene.gltf(filepath=str(out/"kogetsu.glb"),export_apply=True)
studio["preview"](scene)
bpy.data.objects["Studio floor"].location.z = -.17
for lamp in bpy.data.lights:
    lamp.energy *= .38
scene.camera.location=(.24,-.12,2.8)
studio["aim"](scene.camera,(0,.46,0))
scene.camera.rotation_euler.rotate_axis("Z",-.72)
scene.camera.data.ortho_scale=1.62
scene.render.resolution_x=960
scene.render.resolution_y=860
scene.render.filepath=str(out/"preview.png")
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        area.spaces.active.region_3d.view_perspective="CAMERA"
        area.spaces.active.shading.color_type="MATERIAL"
        area.spaces.active.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(out/"kogetsu.blend"))
bpy.ops.render.render(write_still=True)
scene.camera.location = (0, .46, 3)
scene.camera.rotation_euler = (0, 0, pi / 2)
scene.camera.data.ortho_scale = 1.43
scene.render.resolution_y = 340
scene.render.filepath = str(out / "side.png")
bpy.ops.render.render(write_still=True)
