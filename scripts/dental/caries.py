"""Build the reversible occlusal caries example from the original molar."""
import numpy as np
import trimesh
from section import anatomy, solid
from molar import x, y, z, dst

TO_GLTF = np.array([[.001, 0, 0, 0], [0, 0, .001, -.0031],
                    [0, -.001, 0, 0], [0, 0, 0, 1]])


def lesion(rx, ry, rz, depth):
    # The lesion follows the same fissure through every stage.
    along = y + .125*z + 1.6
    across = x + .55 - .12*(z+5)
    radius = np.sqrt((across/rx)**2 + (along/ry)**2 + ((z-depth)/rz)**2)
    return solid(radius - 1 + .055*np.sin(x*5+z*2)*np.cos(y*4), .018)


def stages():
    healthy = anatomy()
    yield healthy
    settings = [
        ((.82, .79, .79, -5.85), None),
        ((1.05, 1.03, 1.18, -5.78), (.57, .55, .91, -6.13)),
        ((1.63, 1.49, 2.26, -5.04), (.76, .77, 1.55, -5.93)),
        ((2.20, 1.92, 3.46, -4.48), (1.10, .96, 2.31, -5.45)),
    ]
    for index, (damage_params, hole_params) in enumerate(settings, 1):
        damage = lesion(*damage_params)
        hole = lesion(*hole_params) if hole_params else None
        tissues = healthy.copy()
        for part in ("enamel", "dentin", "pulp"):
            if part == "enamel" or index >= 3 and part == "dentin" or index == 4:
                affected = tissues[part] ^ damage
                if affected.volume() > .001:
                    tissues["lesion_"+part] = affected if hole is None else affected-hole
                tissues[part] -= damage
            if hole is not None:
                tissues[part] -= hole
        expected = ["lesion_enamel"]
        if index >= 3:
            expected.append("lesion_dentin")
        if index == 4:
            expected.append("lesion_pulp")
        for part in expected:
            assert tissues[part].volume() > .005, (index, part)
        yield tissues


def build():
    scene = trimesh.Scene()
    for index, tissues in enumerate(stages()):
        for part, body in tissues.items():
            for view in ("surface", "section"):
                if view == "surface" and part in ("pulp", "canals"):
                    continue
                clipped = body.trim_by_plane((0,1,.125),-1.6) if view == "section" else body
                raw = clipped.to_mesh()
                mesh = trimesh.Trimesh(raw.vert_properties, raw.tri_verts, process=False)
                assert mesh.is_volume, (index, part, view)
                mesh.apply_transform(TO_GLTF)
                name = f"{view}_{index}_{part}"
                scene.add_geometry(mesh,node_name=name,geom_name=name)
    data = scene.export(file_type="glb",include_normals=True)
    (dst/"caries-16.glb").write_bytes(data)
    print(len(scene.geometry), len(data))


if __name__ == "__main__":
    build()
