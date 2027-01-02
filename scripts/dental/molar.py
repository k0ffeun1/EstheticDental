"""Original procedural study of FDI 16. Coordinates in mm, Z toward apices.
Requires numpy, scipy, PyMCubes, trimesh.
"""
from pathlib import Path
import numpy as np
import trimesh
from surface import finish

ROOT = Path(__file__).resolve().parents[2]
STEP = 0.155
START = np.array([-8, -9, -9])
x, y, z = np.ogrid[-8:8:STEP, -9:9:STEP, -9:16:STEP]
x, y, z = (a.astype('f') for a in (x, y, z))


def union(a, b, k):
    return np.minimum(a, b) - np.maximum(k - np.abs(a-b), 0)**2 / (4*k)


def join(a, b, k):
    return -union(-a, -b, k)


def hill(cx, cy, wx, wy):
    return np.exp(-((x-cx)/wx)**2 - ((y-cy)/wy)**2)


def fissure(ax, ay, bx, by, width):
    dx, dy = bx-ax, by-ay
    t = np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy), 0, 1)
    return np.exp(-((x-ax-t*dx)**2+(y-ay-t*dy)**2)/width**2)


# Occlusal table: four uneven cusps, marginal ridges, oblique ridge and pits.
height = (5.76 + 1.86*hill(-2.2,-2.95,1.98,1.84)
          + 1.55*hill(2.42,-2.62,1.75,1.92)
          + 1.94*hill(-2.24,2.52,2.26,2.28)
          + 1.13*hill(1.78,3.04,1.75,1.54)
          + .64*fissure(-1.85,2.1,2.36,-2.6,.87)
          + .52*hill(-4.05,-.2,.73,3.4) + .43*hill(3.76,.1,.76,3.5))
grooves = (fissure(-3.12,-.54,-.58,-.8,.22)
           + fissure(-.58,-.8,.38,-3.86,.19)
           + fissure(-.58,-.8,1.02,-.16,.22)
           + fissure(3.08,.04,.48,1.98,.2)
           + fissure(.48,1.98,-.38,4.52,.19))
grooves += (.46*fissure(-2.2,-.63,-2.62,-1.62,.17)
            + .39*fissure(.24,-3.42,1.14,-3.78,.18)
            + .37*fissure(1.56,1.22,2.4,1.91,.17))
height -= .30*grooves + .51*hill(-.63,-.82,.74,.7) + .34*hill(1.6,1.2,.77,.71)
# Rhomboid outline and a constricted neck.
u = x + .135*y
v = y + .08*x
shape = ((abs(u)/5.04)**2.85 + (abs(v)/(5.63-.1*x))**2.85)**(1/2.85)
bulge = .77 + .24*np.exp(-((z+3.12)/3.3)**2) - .055*np.maximum(z,0)
wall = ((shape-bulge)*5 + .24*hill(.48,-5.1,.43,1.55)
        + .18*hill(-.47,5.24,.42,1.33) - .13*hill(-2.6,-4.8,1.2,1.8))
crown = join(join(wall, -z-height, 1.08), z-2.65, 1.9)
# Small accessory elevation on the palatal face.
body = union(crown, np.sqrt(((x+2.25)*.87)**2+(y-4.9)**2+((z+4.5)*.8)**2)-1.04,.59)


def root(cx, cy, dx, dy, rx, ry, length, bend):
    t = np.clip((z-.35)/(length-.35), 0, 1)
    a = (x-cx-dx*t-bend*np.sin(np.pi*t))/rx
    b = (y-cy-dy*t-.42*np.sin(1.5*np.pi*t))/ry
    # Keep depressions proportional to radius so tips close smoothly.
    section = np.sqrt(a*a+b*b) * (1 + .035*np.cos(4*np.arctan2(b,a)))
    radius = (1-.48*t)*np.sqrt(1-t**4)
    return join(join((section-radius)*1.7,z-length,.24),.32-z,.9)


ROOTS = [(-1.74,-1.7,-1.62,-1.55,1.64,2.06,12.9,-.47),
               (1.72,-1.55,1.95,-1.43,1.52,1.77,11.85,.54),
               (-.13,1.96,.28,3.18,2.33,1.92,13.85,-.37)]
for params in ROOTS:
    body = union(body, root(*params), 1.65)

dst = ROOT / 'apps/web/public/models/original'
if __name__ == "__main__":
    mesh = finish(body, STEP, START)
    scene = trimesh.Scene()
    scene.add_geometry(mesh, node_name="tooth_16", geom_name="tooth_16")
    dst.mkdir(parents=True, exist_ok=True)
    (dst/'molar-16.glb').write_bytes(scene.export(file_type='glb', include_normals=True))
    print(len(mesh.faces), mesh.extents*1000)
