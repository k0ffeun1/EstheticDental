"""Check neutral GLB tooth spacing in mm. This is not a clinical bite test."""
from itertools import combinations
from pathlib import Path
import numpy as np
import manifold3d as md
import trimesh

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "apps/web/public/models/original"


def solid(mesh):
    body = md.Manifold(md.Mesh(mesh.vertices.astype('f'), mesh.faces.astype('uint32')))
    if body.status() != md.Error.NoError or body.is_empty():
        raise ValueError(body.status())
    return body


def inspect(path):
    scene = trimesh.load(path, force="scene", process=False)
    teeth = {}
    boxes = {}
    for name in sorted(scene.graph.nodes_geometry):
        if not name.startswith("tooth_"):
            continue
        pose, ref = scene.graph[name]
        mesh = scene.geometry[ref].copy()
        mesh.apply_transform(pose)
        mesh.apply_scale(1000)
        fdi = int(name[-2:])
        teeth[fdi] = solid(mesh)
        boxes[fdi] = mesh.bounds
    rows = [list(range(q+8,q,-1))+list(range(q+11,q+19)) for q in (10,30)]
    if set(teeth) != set(sum(rows, [])):
        raise ValueError("Incomplete FDI map")
    adjacent = {(a,b) if a<b else (b,a) for row in rows for a,b in zip(row,row[1:])}
    gaps = []
    collisions = []
    for a,b in combinations(teeth,2):
        lo,hi = boxes[a]
        other_lo,other_hi = boxes[b]
        separated = np.any((lo>other_hi)|(hi<other_lo))
        if (a,b) in adjacent:
            gap = teeth[a].min_gap(teeth[b],5.)
            gaps.append(gap)
            print(f"{a}/{b} {gap:.3f}",end="  ")
        if not separated:
            overlap = teeth[a] ^ teeth[b]
            if overlap.status() != md.Error.NoError:
                raise ValueError((a,b,overlap.status()))
            if overlap.volume()>1e-6:
                collisions.append((a,b,round(overlap.volume(),5)))
    opening = min(boxes[i][0,1] for i in rows[0])-max(boxes[i][1,1] for i in rows[1])
    print(f"\n{path.name}: gap {min(gaps):.4f} to {max(gaps):.4f} mm, vertical clearance {opening:.3f} mm")
    print("Overlapping FDI pairs (mm^3):",collisions)
    return not collisions


if __name__=="__main__":
    results = [inspect(WEB / f"arches-{level}.glb") for level in ("desktop","mobile")]
    if not all(results):
        raise SystemExit(1)
