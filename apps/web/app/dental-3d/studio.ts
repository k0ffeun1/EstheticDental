import * as T from "three";

// The isolated mesh has dense vertices. Compute the studio lighting once per
// pose so the WebGL and software paths share the same highlights and pigment.
export function toothStudio(mesh: T.Mesh) {
  const geometry = mesh.geometry;
  const { position, normal, color: pigment } = geometry.attributes;
  const shaded = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute("color", shaded);
  const enamel = new Float32Array(position.count);
  const id = mesh.userData.id;
  const offset = (
    id > 30
      ? [1.8, 1.8, 2.5, 2.7, 3, 3.05, 2.95, 2.15]
      : [1.25, 2.1, 3.35, 2.4, 2.95, 3.1, 2.55, 1.95]
  )[(id % 10) - 1];
  for (let i = 0; i < position.count; i++) {
    const neck =
      0.36 * Math.cos(2 * Math.atan2(-position.getZ(i), position.getX(i)));
    enamel[i] =
      1 -
      T.MathUtils.smoothstep(
        position.getY(i) * (id > 30 ? -1000 : 1000) + offset - neck,
        -0.8,
        0.8,
      );
  }
  const transform = new T.Matrix3(),
    n = new T.Vector3();
  const key = new T.Vector3(-0.72, 0.92, 0.78).normalize();
  const fill = new T.Vector3(0.9, -0.35, 0.68).normalize();
  const rim = new T.Vector3(0.8, 0.3, -0.55).normalize();
  return () => {
    mesh.updateWorldMatrix(true, false);
    transform.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      n.fromBufferAttribute(normal, i).applyNormalMatrix(transform);
      const e = enamel[i];
      const diffuse =
        0.25 +
        0.63 * Math.max(0, (n.dot(key) + 0.28) / 1.28) +
        0.27 * Math.max(0, n.dot(fill)) +
        0.22 * Math.max(0, n.dot(rim));
      // Two broad rectangular reflections, tighter and brighter on enamel.
      const rx = 2 * n.z * n.x,
        ry = 2 * n.z * n.y;
      const shine =
        (0.075 + 0.28 * e) *
        (Math.exp(-((rx + 0.57) ** 2 * 13 + (ry - 0.48) ** 2 * 6) * (1 + e)) +
          0.62 *
            Math.exp(-((rx - 0.8) ** 2 * 28 + (ry + 0.1) ** 2 * 3) * (1 + e)));
      const edge = e * 0.14 * (1 - Math.abs(n.z)) ** 3;
      shaded.setXYZ(
        i,
        pigment.getX(i) * diffuse + shine + edge * 0.78,
        pigment.getY(i) * diffuse + shine + edge * 0.9,
        pigment.getZ(i) * diffuse + shine + edge,
      );
    }
    shaded.needsUpdate = true;
  };
}
