import * as T from "three";

// Orthographic fallback for browsers without WebGL2. Use the same meshes,
// camera and raycaster, with a CPU depth buffer for hidden surfaces.
export function softwareRenderer(canvas: HTMLCanvasElement, meshes: T.Mesh[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const context = ctx;
  const point = new T.Vector3(),
    normal = new T.Vector3();
  const matrix = new T.Matrix4(),
    normals = new T.Matrix3();
  const light = new T.Vector3(-0.4, 0.6, 0.8).normalize();
  const capacity = Math.max(
    ...meshes.map((m) => m.geometry.attributes.position.count),
  );
  const vertices = new Float32Array(capacity * 4);
  const colors = new Float32Array(capacity * 4);
  const tint = new T.Color();
  let frame: ImageData, depth: Float32Array;
  return {
    setSize(w: number, h: number) {
      const ratio = Math.min(devicePixelRatio, 760 / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * ratio));
      canvas.height = Math.max(1, Math.round(h * ratio));
      frame = context.createImageData(canvas.width, canvas.height);
      depth = new Float32Array(canvas.width * canvas.height);
    },
    render(scene: T.Scene, camera: T.OrthographicCamera) {
      if (!frame) return;
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      const { width, height, data } = frame;
      depth.fill(Infinity);
      data.fill(0);
      const view = new T.Matrix4().multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      for (const mesh of meshes) {
        if (!mesh.visible) continue;
        const { position, normal: n } = mesh.geometry.attributes;
        const index = mesh.geometry.index;
        if (!index) continue;
        const color = (mesh.material as T.MeshStandardMaterial).color
          .clone()
          .convertLinearToSRGB();
        const paint = mesh.geometry.attributes.color;
        const lit = mesh.material instanceof T.MeshBasicMaterial;
        matrix.multiplyMatrices(view, mesh.matrixWorld);
        normals.getNormalMatrix(mesh.matrixWorld);
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(matrix);
          normal.fromBufferAttribute(n, i).applyNormalMatrix(normals);
          vertices[i * 4] = ((1 + point.x) * width) / 2;
          vertices[i * 4 + 1] = ((1 - point.y) * height) / 2;
          vertices[i * 4 + 2] = point.z;
          const gain = lit
            ? 255
            : 255 *
              (0.55 + 0.48 * Math.max(0, normal.dot(light)) + 0.1 * normal.z);
          if (paint && (mesh.material as T.Material).vertexColors)
            tint
              .setRGB(paint.getX(i), paint.getY(i), paint.getZ(i))
              .convertLinearToSRGB();
          else tint.setRGB(1, 1, 1);
          colors[i * 4] = color.r * tint.r * gain;
          colors[i * 4 + 1] = color.g * tint.g * gain;
          colors[i * 4 + 2] = color.b * tint.b * gain;
        }
        const v = vertices;
        for (let i = 0; i < index.count; i += 3) {
          const a = index.getX(i) * 4,
            b = index.getX(i + 1) * 4,
            c = index.getX(i + 2) * 4;
          const ax = v[a],
            ay = v[a + 1],
            bx = v[b],
            by = v[b + 1],
            cx = v[c],
            cy = v[c + 1];
          const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
          if (area >= 0) continue;
          const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
          const right = Math.min(width - 1, Math.max(ax, bx, cx));
          const bottom = Math.min(height - 1, Math.max(ay, by, cy));
          for (
            let y = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
            y <= bottom;
            y++
          ) {
            for (let x = left; x <= right; x++) {
              const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area;
              const t = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
              const s = 1 - u - t;
              if (u < 0 || t < 0 || s < 0) continue;
              const pixel = y * width + x;
              const z = s * v[a + 2] + u * v[b + 2] + t * v[c + 2];
              if (z >= depth[pixel]) continue;
              depth[pixel] = z;
              for (let k = 0; k < 3; k++) {
                data[4 * pixel + k] =
                  s * colors[a + k] + u * colors[b + k] + t * colors[c + k];
              }
              data[4 * pixel + 3] = 255;
            }
          }
        }
      }
      context.putImageData(frame, 0, 0);
    },
  };
}
