"""Closed teaching sections of our original upper molar. Local units are mm."""
import manifold3d as md
import mcubes
import numpy as np
import trimesh
from molar import body, x, y, z, ROOTS, START, STEP, dst, union, hill


def solid(field, tolerance):
    v, f = mcubes.marching_cubes(-field, 0)
    mesh = trimesh.Trimesh(v*STEP+START, f, process=False)
    mesh.fix_normals()
    raw = md.Mesh(mesh.vertices.astype('f'), mesh.faces.astype('uint32'))
    result = md.Manifold(raw).simplify(tolerance)
    if result.status() != md.Error.NoError or result.is_empty():
        raise ValueError(result.status())
    return result


def anatomy():
    outer = solid(body,.045)
    # Taper the cap towards the neck. Use a single shared boundary between layers.
    core = solid(body + np.clip(-z*.22, -.55, 1.45),.045)
    dentin = outer ^ core
    enamel = outer - core
    roof = 2.45 + sum(.95*hill(a,b,1.05,1.15) for a,b in
                      [(-1.6,-1.7),(1.6,-1.55),(-1.4,1.7),(1.3,1.6)])
    chamber = np.maximum(np.sqrt((x/2.63)**2+(y/2.72)**2)-1,
                         np.maximum(-roof-z,z-.88))
    for cx,cy,dx,dy,_,_,length,bend in ROOTS:
        t = np.clip((z-.35)/(length-.35),0,1)
        u = x-cx-dx*t-bend*np.sin(np.pi*t)
        v = y-cy-dy*t-.42*np.sin(1.5*np.pi*t)
        channel = np.maximum(np.sqrt(u*u+v*v)-(.54-.34*t),
                             np.maximum(-z-.45,z-length+.38))
        chamber = union(chamber,channel,.42)
    pulp = solid(chamber,.025)
    if (pulp-dentin).volume() > .001:
        raise ValueError("Pulp protrudes through dentin")
    canals, cavity = pulp.split_by_plane((0,0,1),1.25)
    layers = dict(enamel=enamel,dentin=dentin-pulp,pulp=cavity,canals=canals)
    assert abs(sum(m.volume() for m in layers.values())-outer.volume())<.001
    return layers


def build():
    layers = anatomy()
    scene = trimesh.Scene()
    # Increasing offsets remove more of the buccal side. Keep the caps generated
    # by the solid modeller so the cuts also work without GPU clipping.
    previous = float("inf")
    for step,offset in enumerate([None,-3.15,-2.35,-1.6,-1.05,-.45,.25,1.05,1.82]):
        total=0
        for part,source in layers.items():
            cut=source if offset is None else source.trim_by_plane((0,1,.125),offset)
            if cut.status()!=md.Error.NoError or cut.is_empty():
                raise ValueError((part,step,cut.status()))
            raw=cut.to_mesh()
            mesh=trimesh.Trimesh(raw.vert_properties,raw.tri_verts,process=False)
            if not mesh.is_volume:
                raise ValueError((part,step,mesh.is_watertight))
            total+=mesh.volume
            # GLB Y points towards the roots and +Z towards the viewer.
            mesh.apply_transform(np.array([[.001,0,0,0],[0,0,.001,-.0031],
                                           [0,-.001,0,0],[0,0,0,1]]))
            name=f"{part}_{step}"
            scene.add_geometry(mesh,node_name=name,geom_name=name)
        assert 0<total<previous
        previous=total
        print(step,round(total,2),flush=True)
    data=scene.export(file_type="glb",include_normals=True)
    dst.mkdir(parents=True,exist_ok=True)
    (dst/"section-16.glb").write_bytes(data)
    print(len(data),"bytes",sum(len(m.faces) for m in scene.geometry.values()),"triangles")


if __name__=="__main__":
    build()
