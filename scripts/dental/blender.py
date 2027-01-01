"""Build the editable master from the original mesh with Blender 4.3 Python."""
from pathlib import Path
import bpy
from mathutils import Vector

project = Path(__file__).resolve().parents[2]
source = project / "apps/web/public/models/original/molar-16.glb"
target = project / "models/original/molar-16.blend"
target.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
obj.name = "tooth_16"
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.shade_smooth()
# Keep the baked cavity shading and drive roughness from the cervical line.
material = bpy.data.materials.new("FDI 16 · Enamel and root")
material.use_nodes = True
obj.data.materials.clear()
obj.data.materials.append(material)
nodes = material.node_tree.nodes
link = material.node_tree.links.new
surface = nodes.get("Principled BSDF")
paint = nodes.new("ShaderNodeVertexColor")
paint.layer_name = obj.data.color_attributes[0].name
paint.location = (-560, 420)
link(paint.outputs["Color"], surface.inputs["Base Color"])
coords = nodes.new("ShaderNodeTexCoord")
coords.location = (-980, 0)
split = nodes.new("ShaderNodeSeparateXYZ")
split.location = (-760, 0)
link(coords.outputs["Generated"], split.inputs[0])
rough = nodes.new("ShaderNodeMapRange")
rough.location = (-520, 0)
for name,value in [("From Min",.31),("From Max",.39),("To Min",.24),("To Max",.57)]:
    rough.inputs[name].default_value = value
link(split.outputs["Z"], rough.inputs["Value"])
link(rough.outputs[0], surface.inputs["Roughness"])
surface.inputs["IOR"].default_value = 1.53
for label, pos, power, size in [
    ("Softbox",(-.032,-.04,.042),.047,.042),
    ("Fill",(.036,-.03,-.02),.019,.05),
    ("Rim",(.024,.038,.03),.045,.032),
]:
    light = bpy.data.lights.new(label, "AREA")
    light.energy, light.size = power, size
    lamp = bpy.data.objects.new(label,light)
    bpy.context.scene.collection.objects.link(lamp)
    lamp.location = pos
    lamp.rotation_euler = (-Vector(pos)).to_track_quat('-Z','Y').to_euler()
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.scene.unit_settings.length_unit = 'MILLIMETERS'
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        space = area.spaces.active
        space.clip_start = .0001
        space.region_3d.view_distance = .043
        space.region_3d.view_location = obj.location
        space.shading.color_type = "VERTEX"
        space.overlay.show_overlays = False
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
