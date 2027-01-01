"""Alternative gingival and alveolar envelopes, in millimetres."""
import mcubes
import numpy as np
import trimesh
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from library import profiles

STEP = .32
X, Y, Z = [np.arange(n + 1) * STEP for n in (144, 110, 244)]
Z -= 40


def seats(meshes):
    # Work on the positive half only. Use the closest surface normal to sign
    # a narrow distance field around each tooth before merging adjacent seats.
    field = np.full((len(X), len(Y), len(Z)), 2., dtype='f')
    for mesh in meshes:
        axes = [np.flatnonzero((grid > lo-2) & (grid < hi+2))
                for grid, lo, hi in zip((X,Y,Z), *mesh.bounds)]
        points = np.stack(np.meshgrid(X[axes[0]], Y[axes[1]], Z[axes[2]],
                                      indexing='ij'), -1)
        dist, idx = cKDTree(mesh.vertices).query(points, workers=4)
        delta = points - mesh.vertices[idx]
        inside = (delta * mesh.vertex_normals[idx]).sum(-1) < 0
        dist[inside] *= -1
        box = np.ix_(*axes)
        field[box] = np.minimum(field[box], dist)
    return gaussian_filter(field, .85)


def envelopes(scene, lower):
    meshes = []
    centers = []
    heights = []
    sign = -1 if lower else 1
    for i in range(1,9):
        pose, ref = scene.graph[f"tooth_{3 if lower else 2}{i}"]
        mesh = scene.geometry[ref].copy()
        mesh.apply_transform(np.diag([1000,1000*sign,1000,1]) @ pose)
        meshes.append(mesh)
        centers.append(pose[[0,2],3]*1000)
        heights.append(7.7 if not lower and i == 6 else profiles[(30 if lower else 10)+i][2])
    sockets = seats(meshes)
    # Fit a symmetric smooth centreline through the actual tooth positions.
    centers = np.array(centers)
    path = np.vstack((centers[::-1]*[-1,1],centers))
    axis = np.arange(-7.5, 8)
    t = np.linspace(0,7.5,1501)
    curve = CubicSpline(axis,path)(t)
    planar = np.stack(np.meshgrid(X,Z,indexing="ij"),-1)
    radius, index = cKDTree(curve).query(planar)
    u = t[index][:,None,:]
    radius = radius[:,None,:]
    swell = np.sin(np.pi*u)**2
    cervical = np.interp(u,axis[8:],heights) + 2.25
    width = np.interp(u,[0,2.5,4.5,5.5,7.5],[5.9,6.6,7.1,8.35,8.1])
    y = Y[None,:,None]
    for layer in ("gum","bone"):
        bone = layer == "bone"
        # Raised interdental peaks and a rounded transition into the base.
        margin = cervical + (1.45 if bone else -.65) - (1-swell)*(1 if bone else 1.65)
        base = (30 if bone else 31.3) - 1.7*(u/7.5)**2
        wall = radius - width + (1.25 if bone else 0)
        wall = wall + .7*((y-20)/11)**2 - .45*swell*np.exp(-((y-margin-3)/4)**2)
        cap = np.maximum(margin-y,y-base)
        r = 1.55 if bone else 2.1
        body = np.hypot(np.maximum(wall+r,0),np.maximum(cap+r,0))-r
        # Slight overlap at the soft edge keeps the seal after simplification.
        body = np.maximum(body, (.12 if bone else -.13)-sockets)
        field = np.concatenate((body[:0:-1],body))
        v, f = mcubes.marching_cubes(-field,0)
        mesh = trimesh.Trimesh(v*STEP+[-X[-1],0,Z[0]],f,process=False)
        trimesh.smoothing.filter_taubin(mesh,lamb=.45,nu=.46,iterations=6)
        mesh.fix_normals()
        if not mesh.is_volume or mesh.body_count != 1:
            raise ValueError((layer,mesh.is_watertight,mesh.body_count,mesh.bounds))
        h = mesh.vertices[:,1,None]
        mix = np.clip((h-10)/17,0,1)
        light, dark = ([238,219,189],[205,177,142]) if bone else ([232,150,147],[169,78,82])
        rgb = (1-mix)*light + mix*dark
        mesh.visual.vertex_colors = np.rint(((rgb/255+.055)/1.055)**2.4*255).astype('uint8')
        mesh.apply_transform(np.diag([.001,sign*.001,.001,1]))
        yield layer,mesh
