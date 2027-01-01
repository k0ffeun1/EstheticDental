import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { asset } from "../asset";
import { teeth, byId, type Tooth } from "./teeth";

export type Layer = "gum" | "bone" | "roots";

export async function loadJaw(
  signal: AbortSignal,
  isolated: number | null = null,
) {
  const template = isolated ? (isolated > 30 ? 30 : 10) + (isolated % 10) : 0;
  const urls = isolated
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
        g.scale(tooth.right ? -1 : 1, tooth.upper ? 1 : -1, 1);
        if (tooth.right === tooth.upper) {
          const index = g.getIndex();
          if (!index) throw Error("Expected indexed tooth");
          for (let i = 0; i < index.count; i += 3) {
            const b = index.getX(i + 1);
            index.setX(i + 1, index.getX(i + 2));
            index.setX(i + 2, b);
          }
          index.needsUpdate = true;
        }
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
