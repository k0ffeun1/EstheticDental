"""Shared surface extraction and linear vertex pigments. Input units: mm."""
import numpy as np
import mcubes
import trimesh
from scipy.ndimage import gaussian_filter, map_coordinates


def finish(body, step, start):
    vertices, faces = mcubes.marching_cubes(-body, 0)
    mesh = trimesh.Trimesh(vertices*step+start, faces)
    trimesh.smoothing.filter_taubin(mesh, lamb=.43, nu=.45, iterations=6)
    mesh.fix_normals()
    if not mesh.is_volume or mesh.body_count != 1:
        raise ValueError("Expected one closed tooth")
    # Gradual shift from enamel to a warmer root surface at the cervical line.
    vx, vy, vz = mesh.vertices.T
    neck = .36*np.cos(2*np.arctan2(vy,vx))
    mix = (1/(1+np.exp(-(vz-neck)*3)))[:, None]
    shade = (1-mix)*np.array([251,247,237])+mix*np.array([223,197,162])
    shade -= np.exp(-((vz[:,None]-neck[:,None]+.55)/1.44)**2)*[6,14,24]
    shade += np.clip((-vz[:,None]-4.8)/2.7,0,1)*[0,3,11]
    # Estimate ambient occlusion from nearby solid volume at two scales.
    # A flat boundary fills half of the kernel. Concave areas fill more.
    coords = ((mesh.vertices-start)/step).T
    solid = (body < 0).astype('f')
    for radius, strength in [(.42,.52),(1.6,.69)]:
        occupancy = map_coordinates(gaussian_filter(solid,radius/step),coords,order=1)
        shade *= 1-strength*np.maximum(0,occupancy[:,None]-.50)
    # glTF COLOR_0 stores linear values. The palette above is specified in sRGB.
    linear = ((shade.clip(0,255)/255 + .055)/1.055)**2.4
    mesh.visual.vertex_colors = np.rint(linear*255).astype(np.uint8)
    # Blender's Z-up to glTF's Y-up, centred in the independent viewer.
    mesh.apply_translation(-mesh.bounding_box.centroid)
    mesh.apply_transform(trimesh.transformations.rotation_matrix(-np.pi/2,[1,0,0]))
    mesh.apply_scale(.001)
    return mesh
