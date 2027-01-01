import { controls, type CameraState } from "./camera";
import * as T from "three";
import { softwareRenderer } from "./software";
import { loadJaw, sideView, type Layer } from "./Jaw";
export { loadJaw };
import { byId } from "./teeth";
import { toothStudio } from "./studio";
import { createPose } from "./pose";
import type { Settings } from "./settings";

export function mount(
  canvas: HTMLCanvasElement,
  choose: (id: number | null) => void,
  fail: () => void,
  jaw: Awaited<ReturnType<typeof loadJaw>>,
) {
  let gpu: T.WebGLRenderer | undefined;
  try {
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
    });
    if (context)
      gpu = new T.WebGLRenderer({
        canvas,
        context,
        alpha: true,
        antialias: true,
      });
  } catch (error) {
    console.warn("WebGL2 initialization failed", error);
  }
  gpu?.setPixelRatio(Math.min(devicePixelRatio, 2));
  const renderer = gpu ?? softwareRenderer(canvas, jaw.surfaces);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 50);
  camera.position.z = 16;
  const { root, nodes, surfaces, materials } = jaw;
  const original = new Map(
    Array.from(nodes, ([id, mesh]) => [id, mesh.material] as const),
  );
  const selected = new T.MeshStandardMaterial({
    color: 0x42baa6,
    roughness: 0.36,
  });
  const edge = new T.MeshBasicMaterial({ color: 0x143d36, side: T.BackSide });
  const isolated = nodes.size === 1;
  const applyPose = isolated ? null : createPose(root, surfaces);
  const specimen = nodes.values().next().value!;
  const startPitch = isolated
    ? specimen.userData.id > 30
      ? 0.46
      : -0.46
    : 0.16;
  const illuminate = isolated ? toothStudio(specimen) : null;
  const outline = new T.Mesh(specimen.geometry, edge);
  outline.scale.setScalar(1.075);
  const light = new T.DirectionalLight(0xfff8ef, 2.1);
  light.position.set(-4, 6, 6);
  const fill = new T.DirectionalLight(0xfff5ef, 1.3);
  fill.position.set(3, -3, 4);
  scene.add(root, light, fill, new T.HemisphereLight(0xfffaff, 0xffdbcb, 1.15));
  let visible = true;
  const events = new AbortController(),
    options = { signal: events.signal };
  const ray = new T.Raycaster();
  let layer: Layer = "gum";
  const center = new T.Vector3();
  function render({ pitch, yaw, zoom, focus, row }: CameraState) {
    root.rotation.set(pitch, yaw, 0, isolated ? "XYZ" : "YXZ");
    if (!visible || document.hidden) return;
    for (const mesh of surfaces) {
      mesh.visible =
        (!row || mesh.parent?.name === row) &&
        (!mesh.userData.layer || mesh.userData.layer === layer);
    }
    center
      .copy(focus)
      .applyQuaternion(root.quaternion)
      .multiplyScalar(Math.min(1, (zoom - 1) / 1.35));
    camera.position.set(center.x, center.y, 16);
    camera.zoom = zoom * (illuminate ? 1 + 0.68 * Math.sin(pitch) ** 8 : 1);
    camera.updateProjectionMatrix();
    illuminate?.();
    renderer.render(scene, camera);
  }
  const navigation = controls(
    canvas,
    startPitch,
    render,
    (e) => {
      if (isolated) return;
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - b.left) * 2) / b.width - 1,
          1 - ((e.clientY - b.top) * 2) / b.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects(
        surfaces.filter((m) => m.visible),
        false,
      )[0];
      choose(hit?.object.userData.id ?? null);
    },
    events.signal,
  );
  const draw = navigation.draw;
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const half = Math.max(
      isolated ? 3.4 : 4.95,
      ((isolated ? 3.55 : 4.9) * w) / h,
    );
    camera.left = -half;
    camera.right = half;
    camera.top = (half * h) / w;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    draw();
  });
  canvas.addEventListener("webglcontextlost", fail, options);
  document.addEventListener("visibilitychange", draw, options);
  observer.observe(canvas);
  intersection.observe(canvas);
  resize();
  let active: number | null = null;
  return {
    ...navigation,
    configure(settings: Settings, value: Layer) {
      layer = value;
      applyPose?.(settings, value);
      draw();
    },
    select(id: number | null, align = true) {
      outline.removeFromParent();
      if (active) nodes.get(active)!.material = original.get(active)!;
      active = id;
      if (id) {
        const mesh = nodes.get(id)!;
        mesh.material = selected;
        outline.geometry = mesh.geometry;
        mesh.add(outline);
        if (align) {
          const tooth = byId.get(id)!;
          // Locate the visible crown in arch coordinates before the viewer rotation.
          mesh.geometry.computeBoundingBox();
          const focus = mesh.geometry.boundingBox!.getCenter(new T.Vector3());
          focus.applyMatrix4(mesh.matrix);
          focus.y = (tooth.upper ? 1 : -1) * 0.006;
          mesh.parent!.updateMatrix();
          focus.applyMatrix4(mesh.parent!.matrix).multiply(root.scale);
          navigation.focus(focus, sideView(tooth), tooth.upper ? -0.14 : 0.14);
        }
      }
      draw();
    },
    reset() {
      this.select(null, false);
      navigation.reset();
    },
    dispose() {
      events.abort();
      observer.disconnect();
      intersection.disconnect();
      const geometry = new Set<T.BufferGeometry>();
      root.traverse((obj) => {
        if (obj instanceof T.Mesh) geometry.add(obj.geometry);
      });
      geometry.forEach((g) => g.dispose());
      for (const m of [...materials, edge, selected]) m.dispose();
      gpu?.dispose();
      gpu?.forceContextLoss();
    },
  };
}
