"""Build paired meshes, a full editable assembly and two web resolutions."""
import numpy as np
import trimesh
import manifold3d as md
from scipy.spatial import cKDTree
from library import DEST
from tissues import envelopes

MASTERS = DEST.parents[4] / "models" / "original"


def reduce_mesh(source, faces=None, tolerance=None):
    # Reproject pigment after decimation. Preserve the original material gradient.
    if tolerance:
        solid = md.Manifold(md.Mesh(source.vertices.astype('f'), source.faces.astype('uint32')))
        result = solid.simplify(tolerance).to_mesh()
        small = trimesh.Trimesh(result.vert_properties, result.tri_verts, process=False)
    else:
        small = source.simplify_quadric_decimation(face_count=faces)
    nearest = cKDTree(source.vertices).query(small.vertices)[1]
    small.visual.vertex_colors = source.visual.vertex_colors[nearest]
    return small


def assemble():
    scenes = {key: trimesh.Scene() for key in ["master", "desktop", "mobile"]}
    for lower in [False, True]:
        group = "lower" if lower else "upper"
        for scene in scenes.values():
            scene.graph.update(frame_to=group, frame_from=scene.graph.base_frame, matrix=np.eye(4))
        # Sample half an ellipse by arc length. Extend the posterior end tangentially.
        a, b = (29.5, 43.) if lower else (32.,46.)
        angles = np.linspace(0,np.pi/2,1200)
        distances = np.cumsum(np.hypot(a*np.cos(angles),b*np.sin(angles)) * angles[1])
        distances -= distances[0]
        cursor = .07
        for n in range(1,9):
            template=(30 if lower else 10)+n
            path="molar-16.glb" if template==16 else f"tooth-{template}.glb"
            original = trimesh.load(DEST/path,force="mesh",process=False)
            original.apply_scale(1000)
            w,h,d=original.extents
            distance=cursor+w/2
            phi=np.interp(distance, distances, angles)
            yaw=np.arctan2(b*np.sin(phi),a*np.cos(phi))
            offset = b*np.cos(phi)-19-max(0,distance-distances[-1])
            cursor += w+.13
            meshes = {"master":original, "desktop":reduce_mesh(original,4600),
                      "mobile":reduce_mesh(original,1280)}
            for side in (-1,1):
                q=(4 if lower else 1) if side==-1 else (3 if lower else 2)
                name=f"tooth_{10*q+n}"
                pose=trimesh.transformations.rotation_matrix(yaw*side,[0,1,0])
                pose[:3,3] = np.array([side*a*np.sin(phi),(-1 if lower else 1)*(h/2+2.25),offset])*.001
                for level,scene in scenes.items():
                    mesh=meshes[level].copy()
                    mesh.apply_transform(np.diag([side, -1 if lower else 1,1,1]))
                    mesh.apply_scale(.001)
                    scene.add_geometry(mesh,node_name=name,geom_name=name,parent_node_name=group,transform=pose)
        for layer, source in envelopes(scenes["master"], lower):
            name = f"{group}_{layer}"
            for level, scene in scenes.items():
                mesh = source if level == "master" else reduce_mesh(
                    source, tolerance=.00012 if level == "desktop" else .00026)
                if not mesh.is_volume or mesh.body_count != 1:
                    raise ValueError((name,level,mesh.is_watertight,mesh.body_count,len(mesh.faces)))
                scene.add_geometry(mesh,node_name=name,geom_name=name,parent_node_name=group)
            print(name, len(source.faces), flush=True)
    MASTERS.mkdir(parents=True,exist_ok=True)
    for level,scene in scenes.items():
        path=(MASTERS if level=="master" else DEST)/f"arches-{level}.glb"
        path.write_bytes(scene.export(file_type="glb",include_normals=True))
        print(path.name,len(scene.geometry),sum(len(m.faces) for m in scene.geometry.values()),path.stat().st_size)


if __name__=="__main__":
    assemble()
