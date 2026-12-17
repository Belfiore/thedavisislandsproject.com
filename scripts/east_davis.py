"""Construct a standalone, editable East Davis scene. Run after scripts/prepare-street.ts."""
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[1] / '.local' / 'east-davis'
data = json.loads((root / 'geometry.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
year = data.get('year')
scene.name = f'East Davis Boulevard • {year}' if year else 'East Davis Boulevard'
scene.unit_settings.system = 'METRIC'
scene['year'] = year or 0
scene['reference'] = 'WGS84 -82.458, 27.922. X east, Y north, Z up. See EAST_DAVIS.md.'
scene['geometry'] = ('Building outlines: City of Tampa, 2026. Heights: 2025 lidar survey. '
                     'Each building collection records the dated views it was matched to and a confidence level. '
                     'Street context © OpenStreetMap contributors, ODbL.')
# What each building is drawn from, written by scripts/prepare-street.ts.
records = {b['id']: b for b in data.get('buildings', [])}
materials = {}
collections = {}

def coord(p):
    return Vector((p[0], -p[2], p[1]))

def collection(name):
    if name not in collections:
        collections[name] = bpy.data.collections.new(name)
        scene.collection.children.link(collections[name])
    return collections[name]

def material(hexcolor, finish=None):
    """One material for each colour and finish. Brick and stucco come from the street survey."""
    key = (hexcolor, finish)
    if key in materials:
        return materials[key]
    rgba = tuple((u / 255) ** 2.2 for u in bytes.fromhex(hexcolor[1:])) + (1,)
    m = bpy.data.materials.new(hexcolor + (' • ' + finish if finish else ''))
    m.diffuse_color = rgba
    m.use_nodes = True
    m['finish'] = finish or ''
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba
    glass = finish == 'glass' or hexcolor in ('#294047', '#354d53', '#537075')
    bsdf.inputs['Roughness'].default_value = .77
    base = None
    if glass:
        bsdf.inputs['Metallic'].default_value = .8
        bsdf.inputs['Roughness'].default_value = .055
        bsdf.inputs['Coat Weight'].default_value = .94
        bsdf.inputs['Coat Roughness'].default_value = .05
    elif finish == 'metal':
        # Painted and anodised metal: frames, railings, posts and rooftop plant.
        bsdf.inputs['Metallic'].default_value = .72
        bsdf.inputs['Roughness'].default_value = .36
    elif finish == 'brick':
        # Courses 75 mm high and 225 mm long, laid along each wall by the mesh's wall coordinates.
        uv = nt.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'Wall'
        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.inputs['Scale'].default_value = 1
        brick.inputs['Brick Width'].default_value = .225
        brick.inputs['Row Height'].default_value = .075
        brick.inputs['Mortar Size'].default_value = .009
        brick.inputs['Mortar Smooth'].default_value = .1
        brick.inputs['Bias'].default_value = -.25
        brick.inputs['Color1'].default_value = rgba
        brick.inputs['Color2'].default_value = tuple(c * .78 for c in rgba[:3]) + (1,)
        brick.inputs['Mortar'].default_value = tuple(.5 * c + .5 * .42 for c in rgba[:3]) + (1,)
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .5
        bump.inputs['Distance'].default_value = .006
        nt.links.new(uv.outputs['UV'], brick.inputs['Vector'])
        nt.links.new(brick.outputs['Fac'], bump.inputs['Height'])
        bump.invert = True
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        bsdf.inputs['Roughness'].default_value = .86
        base = brick.outputs['Color']
        uv.location, brick.location, bump.location = (-890, 90), (-670, 90), (-370, -160)
    elif finish == 'stucco' or hexcolor in ('#716f6d', '#c8c2b6', '#f7f6ee', '#ad713f', '#b97a47', '#bf8851',
                    '#f0d6a1', '#faf6e9','#88847e','#efd696','#bcbab0'):
        # A fine sand finish for stucco; a coarser grain for paving.
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 16 if hexcolor == '#716f6d' else 46 if finish == 'stucco' else 34
        noise.inputs['Detail'].default_value = 5 if finish == 'stucco' else 4
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .3 if finish == 'stucco' else .23
        bump.inputs['Distance'].default_value = .013
        tex = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(tex.outputs['Object'], noise.inputs['Vector'])
        nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
        bsdf.inputs['Roughness'].default_value = .9 if finish == 'stucco' else .77
        tex.location, noise.location, bump.location = (-890,90),(-670,90),(-370,90)
    if not glass:
        # Ambient occlusion: corners, reveals and the ground under canopies take less of the sky.
        shade = nt.nodes.new('ShaderNodeAmbientOcclusion')
        shade.inputs['Distance'].default_value = 1.1
        shade.samples = 4
        if base:
            nt.links.new(base, shade.inputs['Color'])
        else:
            shade.inputs['Color'].default_value = rgba
        # Mixed in at a little over half strength, so shaded corners keep their colour.
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs[0].default_value = .55
        first, second = [i for i in mix.inputs if i.type == 'RGBA'][:2]
        if base:
            nt.links.new(base, first)
        else:
            first.default_value = rgba
        nt.links.new(shade.outputs['Color'], second)
        nt.links.new([o for o in mix.outputs if o.type == 'RGBA'][0], bsdf.inputs['Base Color'])
        shade.location, mix.location = (-370, 320), (-180, 320)
    materials[key] = m
    return m

def provenance(obj, source):
    # Source, date and confidence travel with every surveyed object.
    obj['research_id'] = source['source']
    obj['date'] = source['date']
    obj['confidence'] = source['confidence']
    obj['basis'] = source.get('basis', '')
    obj['sources'] = ', '.join(source.get('refs', []))

labels = []
for part in data['parts']:
    owner, name = part['id'], part['name']
    record = records.get(part.get('ref'))
    if record:
        group = collection((record['address'].replace(' E Davis Blvd', '') + ' • ' + record['label'])[:60])
        if 'building' not in group:
            # Provenance travels with the scene: research id, matched views and confidence.
            group['building'] = record['id']
            group['research_name'] = record.get('name') or ''
            group['shown'] = record['shown']
            group['label'] = record['label']
            group['views'] = json.dumps(record['views'])
            group['confidence'] = json.dumps(record['confidence'])
            group['height'] = json.dumps(record.get('height'))
            # Walls set on the parcel line so neighbours touch. Each is marked as an interpretation.
            group['shared_walls'] = json.dumps(record.get('shared', []))
    elif part.get('instances') is not None or part.get('from'):
        # Surveyed props: trees and street lights, grouped by kind.
        group = collection('02 • ' + name.split(' • ')[0])
    else:
        group = collection(f'OSM {owner}' if owner else '00 • Streetscape')
    if part['faces']:
        vertices, faces, colors = [], [], []
        # Maintain separate solids for editing, without welding nearby unrelated parts.
        indices = {}
        for c, *corners in part['faces']:
            ids = []
            for co in corners:
                k = tuple(co)
                if k not in indices:
                    indices[k] = len(vertices)
                    vertices.append(coord(co))
                ids.append(indices[k])
            ids = list(dict.fromkeys(ids))
            if len(ids) >= 3:
                faces.append(ids)
                colors.append(c)
        copies = part.get('instances')
        # A repeated prop keeps its base at the origin, so every copy can be placed and scaled.
        center = Vector() if copies is not None else sum(vertices, Vector()) / len(vertices)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([v-center for v in vertices], [], faces)
        palette = list(dict.fromkeys(colors))
        finishes = part.get('finish') or {}
        for color in palette:
            mesh.materials.append(material(color, finishes.get(color)))
        for face, color in zip(mesh.polygons, colors):
            face.material_index = palette.index(color)
        if 'brick' in finishes.values():
            # Wall coordinates in metres: along the wall and up it, so courses run level and meet at corners.
            wall = mesh.uv_layers.new(name='Wall')
            for poly in mesh.polygons:
                along = Vector((0, 0, 1)).cross(poly.normal)
                if along.length < 1e-6:
                    along = Vector((1, 0, 0))
                along.normalize()
                rise = poly.normal.cross(along)
                if rise.z < 0:
                    rise = -rise
                for k in poly.loop_indices:
                    at = mesh.vertices[mesh.loops[k].vertex_index].co + center
                    wall.data[k].uv = (at.dot(along), at.dot(rise))
        mesh.validate()
        mesh.update()
        if copies is not None:
            # One mesh, many linked objects. Each carries the survey row it stands for.
            for copy in copies:
                obj = bpy.data.objects.new(f"{name} • {copy['from']['source']}", mesh)
                obj.location = coord(copy['at'])
                sx, sy, sz = copy['scale']
                obj.scale = (sx, sz, sy)
                obj.rotation_euler = (0, 0, copy['turn'])
                provenance(obj, copy['from'])
                group.objects.link(obj)
            continue
        obj = bpy.data.objects.new(name, mesh)
        obj.location = center
        group.objects.link(obj)
        if part.get('from'):
            provenance(obj, part['from'])
        if part.get('ghost'):
            obj['form'] = 'unknown for this year'
        if owner:
            obj['osm_way'] = owner
            bevel = obj.modifiers.new('Architectural edge', 'BEVEL')
            bevel.width = .012
            bevel.segments = 2
            bevel.limit_method = 'ANGLE'
            bevel.harden_normals = True
    for sign in part['signs']:
        a,b,c,d = map(coord, sign['corners'])
        right, up = b-a,d-a
        normal = right.cross(up).normalized()
        curve = bpy.data.curves.new(sign['text'], 'FONT')
        curve.body = sign['text']
        curve.align_x, curve.align_y = 'CENTER','CENTER'
        curve.extrude = .006
        curve.bevel_depth = .001
        curve.materials.append(material(sign['color']))
        obj = bpy.data.objects.new(sign['text'],curve)
        group.objects.link(obj)
        obj.location = (a+c)*.5
        obj.rotation_euler = Matrix((right.normalized(),up.normalized(),normal)).transposed().to_euler()
        labels.append((obj,right.length,up.length))
bpy.context.view_layer.update()
for obj,w,h in labels:
    box = obj.bound_box
    obj.scale = (w / max(.001,box[4][0]-box[0][0]), h / max(.001,box[2][1]-box[0][1]),1)

rig = collection('01 • Views and light')
cameras = []
for i,(name,pos,target,lens) in enumerate(data['cameras']):
    # Numbered so a view never takes the name of a sign with the same wording.
    name = f'{i} • {name}'
    cam = bpy.data.objects.new(name,bpy.data.cameras.new(name))
    rig.objects.link(cam)
    cam.location = coord(pos)
    cam.rotation_euler = (coord(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = lens
    cam.data.clip_end = 1800
    cameras.append(cam)
scene.camera = cameras[0]
# Warm Tampa daylight: a low-angle sun the colour of late afternoon and a clear blue sky filling the shade.
sun = bpy.data.lights.new('Afternoon', 'SUN')
sun.energy = 4.1
sun.color = (1.0, .9, .74)
# A sun disc a little wider than the real one, so shadow edges soften with distance.
sun.angle = .045
light = bpy.data.objects.new(sun.name,sun)
rig.objects.link(light)
light.rotation_euler = Vector((.47,.48,-1)).to_track_quat('-Z','Y').to_euler()
world = bpy.data.worlds.new('Bay daylight')
world.use_nodes = True
# The sky: warm haze at the horizon, clear blue overhead.
sky = world.node_tree
look = sky.nodes.new('ShaderNodeTexCoord')
split = sky.nodes.new('ShaderNodeSeparateXYZ')
ramp = sky.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0, (.95, .86, .74, 1)
ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = .5, (.20, .43, .95, 1)
middle = ramp.color_ramp.elements.new(.09)
middle.color = (.48, .70, 1.0, 1)
sky.links.new(look.outputs['Generated'], split.inputs[0])
sky.links.new(split.outputs['Z'], ramp.inputs[0])
sky.links.new(ramp.outputs['Color'], sky.nodes['Background'].inputs[0])
sky.nodes['Background'].inputs[1].default_value = .92
scene.world = world
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1440,900
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = .18
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.clip_end = 2000
            view.shading.color_type = 'MATERIAL'
            view.region_3d.view_location = coord(data['cameras'][0][2])
            view.region_3d.view_distance = 18
            view.region_3d.view_perspective = 'CAMERA'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'East Davis.blend'),compress=True)
if '--render-street' in sys.argv:
    for i in sys.argv[sys.argv.index('--render-street')+1:]:
        scene.camera = cameras[int(i)]
        scene.render.filepath = str(root / ('view-'+i+'.png'))
        bpy.ops.render.render(write_still=True)
