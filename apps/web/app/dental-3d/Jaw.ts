import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { asset } from "../asset";
import { teeth, byId, type Tooth } from "./teeth";
import { parts } from "./anatomy";

export type Layer = "gum" | "bone" | "roots";

function orient(g: T.BufferGeometry, tooth: Tooth) {
  g.scale(tooth.right ? -1 : 1, tooth.upper ? 1 : -1, 1);
  if (tooth.right !== tooth.upper) return;
  const index = g.getIndex();
  if (!index) throw Error("Expected indexed tooth");
  for (let i = 0; i < index.count; i += 3) {
    const b = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, b);
  }
  index.needsUpdate = true;
}

export async function loadJaw(
  signal: AbortSignal,
  isolated: number | null = null,
  section = false,
  caries = false,
) {
  const template = isolated ? (isolated > 30 ? 30 : 10) + (isolated % 10) : 0;
  const cut = section && template === 16;
  const urls = cut
    ? [
        asset(
          caries
            ? "/models/original/caries-16.glb"
            : "/models/original/section-16.glb",
        ),
      ]
    : isolated
      ? [
          asset(
            template === 16
              ? "/models/original/molar-16.glb"
              : `/models/original/tooth-${template}.glb`,
          ),
        ]
      : [
          asset("/models/original/arches-desktop.glb"),
          asset("/models/original/arches-mobile.glb"),
        ];
  if (matchMedia("(max-width: 760px)").matches) urls.reverse();
  for (const url of urls) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) throw Error("HTTP " + response.status);
      const { scene } = await new GLTFLoader().parseAsync(
        await response.arrayBuffer(),
        "",
      );
      if (signal.aborted) throw signal.reason;
      if (cut && isolated) {
        const surfaces: T.Mesh[] = [];
        const materials = new Set<T.Material>();
        if (caries) {
          scene.traverse((mesh) => {
            if (!(mesh instanceof T.Mesh)) return;
            const match = /^(surface|section)_([0-4])_(.+)$/.exec(mesh.name);
            if (!match) throw Error("Unexpected caries mesh " + mesh.name);
            const [, view, stage, part] = match;
            const tissue = parts.find((item) => item.id === part);
            const color =
              tissue?.color ??
              (stage === "1"
                ? "#fffff6"
                : part === "lesion_pulp"
                  ? "#831c36"
                  : "#6c3629");
            const material = new T.MeshStandardMaterial({
              color,
              roughness: 0.65,
            });
            mesh.material = material;
            materials.add(material);
            orient(mesh.geometry, byId.get(isolated)!);
            mesh.userData = {
              id: isolated,
              part,
              view,
              stage: Number(stage),
              caries: true,
            };
            mesh.visible = view === "section" && stage === "0";
            surfaces.push(mesh);
          });
          if (!surfaces.length) throw Error("Missing caries meshes");
          scene.scale.setScalar(265);
          return {
            root: scene,
            nodes: new Map([[isolated, surfaces[0]]]),
            surfaces,
            materials,
          };
        }
        for (const part of [...parts].reverse()) {
          const material = new T.MeshStandardMaterial({
            color: part.color,
            roughness: part.id === "enamel" ? 0.32 : 0.65,
          });
          materials.add(material);
          for (let index = 0; index <= 8; index++) {
            const mesh = scene.getObjectByName(part.id + "_" + index);
            if (!(mesh instanceof T.Mesh))
              throw Error("Missing section " + part.id);
            orient(mesh.geometry, byId.get(isolated)!);
            mesh.material = material;
            mesh.userData.part = part.id;
            mesh.userData.step = index;
            mesh.userData.id = isolated;
            mesh.visible = index === 3;
            surfaces.push(mesh);
          }
        }
        scene.scale.setScalar(265);
        return {
          root: scene,
          nodes: new Map<number, T.Mesh>([[isolated, surfaces[0]]]),
          surfaces,
          materials,
        };
      }
      if (isolated) {
        const tooth = byId.get(isolated);
        const mesh = scene.getObjectByName("tooth_" + template);
        if (
          !tooth ||
          !(mesh instanceof T.Mesh) ||
          !mesh.geometry.attributes.color
        )
          throw Error("Missing tooth " + template);
        mesh.userData.id = isolated;
        mesh.name = tooth.node;
        const g = mesh.geometry;
        orient(g, tooth);
        g.computeBoundingBox();
        scene.scale.setScalar(5.65 / g.boundingBox.getSize(new T.Vector3()).y);
        const material = new T.MeshBasicMaterial({ vertexColors: true });
        mesh.material = material;
        return {
          root: scene,
          nodes: new Map<number, T.Mesh>([[isolated, mesh]]),
          surfaces: [mesh],
          materials: new Set<T.Material>([material]),
        };
      }
      return prepare(scene);
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn("Dental model load failed", url, error);
    }
  }
  throw Error("Dental model unavailable");
}

function prepare(root: T.Group) {
  const nodes = new Map<number, T.Mesh>();
  const surfaces: T.Mesh[] = [];
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
  });
  const materials = new Set<T.Material>([enamel]);
  root.scale.setScalar(100);
  for (const tooth of teeth) {
    const mesh = root.getObjectByName(tooth.node);
    if (!(mesh instanceof T.Mesh)) throw Error("Missing " + tooth.node);
    mesh.userData.id = tooth.id;
    mesh.material = enamel;
    surfaces.push(mesh);
    nodes.set(tooth.id, mesh);
  }
  for (const layer of ["gum", "bone"]) {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: layer === "gum" ? 0.48 : 0.82,
    });
    materials.add(material);
    for (const group of ["upper", "lower"]) {
      const name = group + "_" + layer;
      const mesh = root.getObjectByName(name);
      if (!(mesh instanceof T.Mesh)) throw Error("Missing " + name);
      mesh.material = material;
      mesh.userData.layer = layer;
      mesh.visible = layer === "gum";
      surfaces.push(mesh);
    }
  }
  return { root, nodes, surfaces, materials };
}

export function sideView(t: Tooth) {
  return (t.right ? 1 : -1) * (t.position - 1) * 0.23;
}
