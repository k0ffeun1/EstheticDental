import * as T from "three";
import { get, type Settings } from "./settings";
import type { Layer } from "./Jaw";

// Apply edits in the arch coordinate system, always from the exported pose.
// Individual tooth meshes keep their original local pivot for selection.
export function createPose(root: T.Group, surfaces: T.Mesh[]) {
  const groups = ["upper", "lower"].map((name) => {
    const group = root.getObjectByName(name)!;
    const members = surfaces.filter((m) => m.parent === group);
    const teeth = members.filter((m) => m.userData.id);
    const parts = members.map((mesh) => {
      mesh.updateMatrix();
      const matrix = mesh.matrix.clone();
      const vertices = mesh.geometry.attributes.position
        .clone()
        .applyMatrix4(matrix);
      return { mesh, vertices, inverse: matrix.invert() };
    });
    return { name, group, teeth, parts };
  });
  const p = new T.Vector3(),
    q = new T.Vector3(),
    delta = new T.Vector3();
  return (s: Settings, layer: Layer, includeBone = false) => {
    for (const { name, group, teeth, parts } of groups) {
      const sign = name === "upper" ? 1 : -1;
      group.scale.set(
        get(s, name, "width") / 100,
        1,
        get(s, name, "depth") / 100,
      );
      group.position.set(
        0,
        sign * get(s, name, "opening") * 0.001,
        get(s, name, "offset") * 0.001,
      );
      const height = get(s, name, "height") / 100;
      const changes = new Map<T.Mesh, T.Matrix4>();
      for (const tooth of teeth) {
        const id = String(tooth.userData.id);
        const { x, y, z } = tooth.position;
        const shift = new T.Matrix4().makeTranslation(
          x + get(s, id, "x") * 0.001,
          y + get(s, id, "y") * 0.001,
          z + get(s, id, "z") * 0.001,
        );
        const rotation = new T.Euler(
          T.MathUtils.degToRad(get(s, id, "tilt")),
          T.MathUtils.degToRad(get(s, id, "turn")),
          0,
        );
        const scale = get(s, id, "scale") / 100;
        if (
          rotation.x ||
          rotation.y ||
          scale !== 1 ||
          get(s, id, "x") ||
          get(s, id, "y") ||
          get(s, id, "z")
        ) {
          changes.set(
            tooth,
            shift
              .multiply(new T.Matrix4().makeRotationFromEuler(rotation))
              .scale(new T.Vector3(scale, scale, scale))
              .multiply(new T.Matrix4().makeTranslation(-x, -y, -z)),
          );
        }
      }
      for (const { mesh, vertices, inverse } of parts) {
        const tissue = mesh.userData.layer;
        mesh.visible = !tissue || tissue === layer;
        if (!mesh.visible && !(includeBone && tissue === "bone")) continue;
        const transform = changes.get(mesh);
        const g = mesh.geometry,
          pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(vertices, i);
          if (transform) p.applyMatrix4(transform);
          else if (tissue && changes.size) {
            // Blend socket movement over neighbouring tissue within 9 mm.
            delta.set(0, 0, 0);
            let total = 0;
            for (const [tooth, change] of changes) {
              const d = Math.hypot(
                p.x - tooth.position.x,
                p.z - tooth.position.z,
              );
              const weight = 1 - T.MathUtils.smoothstep(d, 0.0025, 0.009);
              if (weight) {
                delta.addScaledVector(
                  q.copy(p).applyMatrix4(change).sub(p),
                  weight,
                );
                total += weight;
              }
            }
            p.addScaledVector(delta, 1 / Math.max(1, total));
          }
          // Compact only the display above the cervical region. Apply the same
          // mapping to concealed roots to keep them inside the shortened envelope.
          const base = 0.0135;
          if (layer === "gum" && sign * p.y > base)
            p.y = sign * (base + (sign * p.y - base) * height);
          p.applyMatrix4(inverse);
          pos.setXYZ(i, p.x, p.y, p.z);
        }
        pos.needsUpdate = true;
        g.computeVertexNormals();
        g.computeBoundingSphere();
        g.computeBoundingBox();
      }
    }
  };
}
