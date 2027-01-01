"""Validate each export in world space, including FDI quadrant and symmetry."""
from pathlib import Path
import numpy as np
import trimesh

root = Path(__file__).resolve().parents[2]
web = root / "apps/web/public/models/original"
for path in [root / "models/original/arches-master.glb", web / "arches-desktop.glb",
             web / "arches-mobile.glb"]:
    scene = trimesh.load(path, force="scene", process=False)
    triangles = sum(len(mesh.faces) for mesh in scene.geometry.values())
    budgets = {"arches-desktop.glb":(6_000_000,250_000),
               "arches-mobile.glb":(3_000_000,80_000)}
    if path.name in budgets:
        byte_limit, triangle_limit = budgets[path.name]
        assert path.stat().st_size <= byte_limit, path
        assert triangles <= triangle_limit, path
    for ref, mesh in scene.geometry.items():
        assert np.isfinite(mesh.vertices).all(), ref
        assert np.isfinite(mesh.vertex_normals).all(), ref
        assert np.all(np.linalg.norm(mesh.vertex_normals,axis=1) > .9), ref
    expected = {f"tooth_{q}{n}" for q in range(1, 5) for n in range(1, 9)}
    layers = {f"{group}_{part}" for group in ("upper","lower") for part in ("gum","bone")}
    assert set(scene.graph.nodes_geometry) == expected | layers
    for name in sorted(layers):
        matrix, ref = scene.graph[name]
        mesh = scene.geometry[ref]
        assert mesh.is_volume and mesh.body_count == 1, (path, name)
        assert mesh.visual.kind == "vertex"
        assert np.allclose(matrix,np.eye(4))
        assert scene.graph.transforms.parents[name] == name.split("_")[0]
        assert np.all(mesh.vertices[:,1] * (1 if name.startswith("upper") else -1) > 0)
    bounds = {}
    for name in sorted(expected):
        quadrant = int(name[-2])
        assert scene.graph.transforms.parents[name] == ("upper" if quadrant<=2 else "lower")
        matrix, ref = scene.graph[name]
        mesh = scene.geometry[ref].copy()
        assert mesh.is_volume and mesh.body_count == 1, (path, name)
        assert mesh.visual.kind == "vertex"
        mesh.apply_transform(matrix)
        assert np.all(mesh.vertices[:, 1] * (1 if quadrant <= 2 else -1) > 0)
        assert mesh.centroid[0] * (-1 if quadrant in (1, 4) else 1) > 0
        bounds[name] = mesh.bounds
    for q in [1, 3]:
        for n in range(1, 9):
            reflected = bounds[f"tooth_{q}{n}"] * [-1, 1, 1]
            np.testing.assert_allclose(np.sort(reflected, axis=0), bounds[f"tooth_{q+1}{n}"], atol=1e-7)
    print(path.name, "32 FDI positions and 4 tissue layers OK", triangles, path.stat().st_size)
