"""Ajudantes 2D (cenas chapadas, câmera ortográfica no plano XZ; y = profundidade)."""
import bpy, math
from mathutils import Vector
from common import link, emit_mat, keys

def ortho_cam(portrait, land_w=16.0, port_h=11.0, y=-20):
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'
    if portrait: cd.sensor_fit = 'VERTICAL'; cd.ortho_scale = port_h
    else: cd.sensor_fit = 'HORIZONTAL'; cd.ortho_scale = land_w
    cd.clip_end = 200
    cam = link(bpy.data.objects.new('cam', cd)); cam.location = (0, y, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.camera = cam
    return cam

def shape(name, pts, mat, depth=0.0, parent=None, loc=(0, 0)):
    """polígono preenchido (aceita côncavo) a partir de [(x, z)]"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
    for p, (x, z) in zip(sp.points, pts): p.co = (x, z, 0, 1)
    ob = link(bpy.data.objects.new(name, cu)); ob.rotation_euler = (math.pi / 2, 0, 0)
    ob.location = (loc[0], depth, loc[1]); cu.materials.append(mat)
    if parent: ob.parent = parent
    return ob

def stroke(name, pts, mat, width=0.04, depth=0.0, parent=None, cyclic=False, smooth=False):
    """linha de nanquim por [(x, z)]"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = width; cu.bevel_resolution = 2
    if smooth:
        sp = cu.splines.new('NURBS'); sp.order_u = 3; sp.use_endpoint_u = True
    else:
        sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1); sp.use_cyclic_u = cyclic
    for p, (x, z) in zip(sp.points, pts): p.co = (x, depth, z, 1)
    ob = link(bpy.data.objects.new(name, cu)); cu.materials.append(mat)
    if parent: ob.parent = parent
    return ob

def circle_pts(cx, cz, r, n=40, a0=0.0, a1=math.tau):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * r, cz + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n)]

def empty(name, loc=(0, 0), depth=0.0, parent=None):
    e = link(bpy.data.objects.new(name, None)); e.location = (loc[0], depth, loc[1])
    if parent: e.parent = parent
    return e

def paper(name, color, depth, amount=0.1, scale=60.0, size=30):
    """grão de papel por cima de tudo (alfa normal, escurece de leve)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 6; nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.45; mr.inputs['From Max'].default_value = 0.75
    mr.inputs['To Max'].default_value = amount; nt.links.new(nz.outputs['Fac'], mr.inputs['Value'])
    em.inputs['Color'].default_value = (*color, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mr.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return shape(name, [(-size, -size), (size, -size), (size, size), (-size, size)], m, depth)
