import { controls, type CameraState } from "./camera";
import * as T from "three";
import { softwareRenderer } from "./software";
import { loadJaw, sideView, type Layer } from "./Jaw";
export { loadJaw };
import { byId } from "./teeth";
import { toothStudio } from "./studio";
import { createPose } from "./pose";
import type { Settings } from "./settings";
import { examples, type Direction } from "./presets";
import { parts, type Part, type Section } from "./anatomy";

export function mount(
  canvas: HTMLCanvasElement,
  choose: (id: number | null) => void,
  fail: () => void,
  jaw: Awaited<ReturnType<typeof loadJaw>>,
  preview: (id: number | null) => void,
  inspect?: (part: Part) => void,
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
  const hoverMaterial = new T.MeshStandardMaterial({
    color: 0xb0dbbf,
    roughness: 0.4,
  });
  const accent = new T.MeshStandardMaterial({
    roughness: 0.36,
    vertexColors: true,
  });
  const marked = new Set<number>();
  let hiddenTooth: number | null = null;
  function baseMaterial(id: number) {
    return marked.has(id) ? accent : original.get(id)!;
  }
  let active: number | null = null,
    hovered: number | null = null;
  const edge = new T.MeshBasicMaterial({ color: 0x143d36, side: T.BackSide });
  const isolated = nodes.size === 1;
  const applyPose = isolated ? null : createPose(root, surfaces);
  // Keep the editor's local transforms separate from the demonstration motion.
  const hinge = new T.Group();
  if (!isolated) {
    const lower = root.getObjectByName("lower")!;
    lower.parent!.add(hinge);
    hinge.add(lower);
  }
  const pivot = new T.Vector3(0, 0.008, -0.044);
  const tracked = new T.Vector3();
  let opening = 0;
  const specimen = nodes.values().next().value!;
  const caries = !!specimen.userData.caries;
  const cut = !!specimen.userData.part;
  const startPitch = cut
    ? -0.1
    : isolated
      ? specimen.userData.id > 30
        ? 0.46
        : -0.46
      : 0.16;
  const illuminate = isolated && !cut ? toothStudio(specimen) : null;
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
  let film: ReturnType<typeof softwareRenderer> | null = null;
  let filmCanvas: HTMLCanvasElement | null = null;
  function render({ pitch, yaw, zoom, focus, row, lowerWeight }: CameraState) {
    root.rotation.set(pitch, yaw, 0, isolated ? "XYZ" : "YXZ");
    if (!visible || document.hidden) return;
    for (const mesh of surfaces) {
      if (cut) continue;
      mesh.visible =
        mesh.userData.id !== hiddenTooth &&
        (!row || mesh.parent?.name === row) &&
        (!mesh.userData.layer || mesh.userData.layer === layer);
    }
    center.copy(focus);
    if (lowerWeight && opening) {
      tracked
        .copy(focus)
        .divide(root.scale)
        .applyMatrix4(hinge.matrix)
        .multiply(root.scale);
      center.lerp(tracked, lowerWeight);
    }
    center
      .applyQuaternion(root.quaternion)
      .multiplyScalar(Math.min(1, (zoom - 1) / 1.35));
    camera.position.set(center.x, center.y, 16);
    const fit = 1 - 0.12 * opening * Math.max(0, 2 - zoom);
    camera.zoom = zoom * (illuminate ? 1 + 0.68 * Math.sin(pitch) ** 8 : fit);
    camera.updateProjectionMatrix();
    illuminate?.();
    renderer.render(scene, camera);
    if (film) {
      for (const mesh of surfaces) {
        if (mesh.userData.layer)
          mesh.visible =
            mesh.userData.layer === "bone" &&
            (!row || mesh.parent?.name === row);
      }
      film.render(scene, camera, { active, hovered });
      for (const mesh of surfaces) {
        if (mesh.userData.layer)
          mesh.visible =
            mesh.userData.layer === layer &&
            (!row || mesh.parent?.name === row);
      }
    }
  }
  function hitTest(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) * 2) / b.width - 1,
        1 - ((e.clientY - b.top) * 2) / b.height,
      ),
      camera,
    );
    const filmRegion = filmCanvas?.parentElement;
    const throughBone =
      filmRegion &&
      (filmRegion.dataset.view === "full" ||
        (filmRegion.dataset.view === "split" &&
          e.clientX - b.left <=
            (b.width * Number(filmRegion.dataset.x)) / 100));
    const hit = ray.intersectObjects(
      surfaces.filter((m) => m.visible && (!throughBone || !m.userData.layer)),
      false,
    )[0];
    return hit?.object.userData;
  }
  function highlight(id: number | null) {
    if (hovered === id) return;
    if (hovered && hovered !== active)
      nodes.get(hovered)!.material = baseMaterial(hovered);
    hovered = id;
    if (id && id !== active) nodes.get(id)!.material = hoverMaterial;
    canvas.style.cursor = id ? "pointer" : "";
    // A tab opened before the hover update can still call mount with four arguments.
    if (typeof preview === "function") preview(id);
    draw();
  }
  const navigation = controls(
    canvas,
    startPitch,
    render,
    (e) => {
      if (!isolated) choose(hitTest(e)?.id ?? null);
      if (cut) {
        const part = hitTest(e)?.part;
        if (part) inspect?.(part);
      }
    },
    events.signal,
  );
  const draw = navigation.draw;
  if (!isolated) {
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse" && !e.buttons)
          highlight(hitTest(e)?.id ?? null);
      },
      options,
    );
    for (const event of [
      "pointerleave",
      "pointerdown",
      "wheel",
      "pointercancel",
    ]) {
      canvas.addEventListener(event, () => highlight(null), options);
    }
  }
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
    film?.setSize(w, h);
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
  function focusTooth(id: number, height = 0.006) {
    const tooth = byId.get(id)!;
    const mesh = nodes.get(id)!;
    mesh.geometry.computeBoundingBox();
    const focus = mesh.geometry.boundingBox!.getCenter(new T.Vector3());
    focus.applyMatrix4(mesh.matrix);
    focus.y = (tooth.upper ? 1 : -1) * height;
    mesh.parent!.updateMatrix();
    focus.applyMatrix4(mesh.parent!.matrix).multiply(root.scale);
    navigation.focus(
      focus,
      sideView(tooth),
      tooth.upper ? -0.14 : 0.14,
      tooth.upper ? 0 : 1,
    );
  }
  function clearExample() {
    hiddenTooth = null;
    for (const id of marked)
      if (id !== active && id !== hovered)
        nodes.get(id)!.material = original.get(id)!;
    marked.clear();
  }
  return {
    ...navigation,
    caries(stage: number, view: "section" | "surface") {
      if (!caries) return;
      for (const mesh of surfaces) {
        mesh.visible =
          mesh.userData.stage === stage && mesh.userData.view === view;
      }
      draw();
    },
    sectionLabel(e: PointerEvent) {
      const id = cut && !e.buttons ? hitTest(e)?.part : null;
      return parts.find((p) => p.id === id)?.name;
    },
    section(state: Section) {
      if (!cut || caries) return;
      for (const mesh of surfaces) {
        const part = mesh.userData.part as Part;
        const alpha = state.opacity[part] / 100;
        mesh.visible = mesh.userData.step === state.step && alpha > 0;
        const material = mesh.material as T.MeshStandardMaterial;
        const transparent = alpha < 1;
        if (transparent !== material.transparent) {
          material.transparent = transparent;
          material.depthWrite = !transparent;
          material.needsUpdate = true;
        }
        material.opacity = alpha;
        mesh.renderOrder = parts.length - parts.findIndex((p) => p.id === part);
      }
      draw();
    },
    setOpening(percent: number) {
      if (isolated) return;
      opening = T.MathUtils.clamp(percent / 100, 0, 1);
      // Illustrative posterior pivot and forward glide, in metres.
      hinge.rotation.x = opening * 0.29;
      hinge.position
        .copy(pivot)
        .applyQuaternion(hinge.quaternion)
        .negate()
        .add(pivot);
      hinge.position.z += 0.003 * opening * opening;
      hinge.position.y -= 0.001 * opening;
      hinge.updateMatrix();
      draw();
    },
    example(key: Direction | null, option: number) {
      clearExample();
      if (!key) {
        draw();
        return;
      }
      const { teeth, target } = examples[key];
      if (key === "implant" && option === 1) hiddenTooth = 36;
      if (key === "whitening")
        accent.color.setHex([0xffdbac, 0xffffff, 0xeffaff][option]);
      else if (key === "aesthetics")
        accent.color.setHex(option ? 0xf5fbff : 0xffffff);
      else accent.color.setHex(0x84d8bc);
      const bright =
        (key === "whitening" && option === 2) ||
        (key === "aesthetics" && option === 1);
      if (bright) accent.color.multiplyScalar(1.33);
      for (const id of teeth) {
        marked.add(id);
        if (id !== hovered && id !== active) nodes.get(id)!.material = accent;
      }
      if (target) focusTooth(target, key === "hygiene" ? 0.011 : 0.006);
      else if (key === "consultation") navigation.reset();
      else
        navigation.focus(
          new T.Vector3(0, key === "aesthetics" ? 0.55 : 0, 2.6),
          0,
          0,
          key === "whitening" ? 0.5 : 0,
        );
    },
    configure(
      settings: Settings,
      value: Layer,
      overlay: HTMLCanvasElement | null = null,
    ) {
      if (filmCanvas !== overlay) {
        filmCanvas = overlay;
        film = overlay ? softwareRenderer(overlay, surfaces) : null;
        film?.setSize(canvas.clientWidth, canvas.clientHeight);
      }
      layer = value;
      applyPose?.(settings, value, !!overlay);
      draw();
    },
    select(id: number | null, align = true) {
      highlight(null);
      outline.removeFromParent();
      clearExample();
      if (active) nodes.get(active)!.material = original.get(active)!;
      active = id;
      if (id) {
        const mesh = nodes.get(id)!;
        mesh.material = selected;
        outline.geometry = mesh.geometry;
        mesh.add(outline);
        if (align) focusTooth(id);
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
      for (const m of [...materials, edge, selected, hoverMaterial, accent])
        m.dispose();
      gpu?.dispose();
      gpu?.forceContextLoss();
    },
  };
}
