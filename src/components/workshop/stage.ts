import * as THREE from "three";
import type { Snapshot, SnapshotObject } from "@/lib/csharp";
import { colorOf, isActive, nameOf, poseOf, type SceneDoc } from "@/lib/scene-doc";

/** Unity dùng hệ trục tay trái, three.js tay phải: lật trục Z. */
export function place(node: THREE.Object3D, o: Pick<SnapshotObject, "position" | "rotation">) {
  node.position.set(o.position[0], o.position[1], -o.position[2]);
  node.quaternion.set(-o.rotation[0], -o.rotation[1], o.rotation[2], o.rotation[3]);
}

/** Cảnh đang soạn, vẽ được ngay khi máy chạy C# còn đang tải. */
export function previewOf(doc: SceneDoc): Snapshot {
  const objects: SnapshotObject[] = [];
  const add = (parent: number | undefined, shown: boolean) => {
    for (const o of doc.objects) {
      if (o.parent !== parent) continue;
      const active = isActive(doc, o);
      const { position, rotation, scale } = poseOf(doc, o);
      const c = new THREE.Color().setStyle(o.color ?? "#ffffff", THREE.LinearSRGBColorSpace);
      objects.push({
        id: o.id, parent, active, visible: shown && active && o.components.includes("MeshRenderer"), name: nameOf(doc, o), tag: o.tag ?? "Untagged", shape: o.shape,
        position, rotation: rotation.toArray() as Quat, scale, color: (colorOf(doc, o) as Quat | undefined) ?? [c.r, c.g, c.b, 1],
      });
      add(o.id, shown && active);
    }
  };
  add(undefined, true);
  const camera = objects.find((o) => o.shape === "camera" && o.active && !o.parent);
  const light = objects.find((o) => o.shape === "light" && o.active && !o.parent);
  return {
    time: 0, objects, logs: [],
    camera: camera && { position: camera.position, rotation: camera.rotation, fov: 60, background: [0.81, 0.9, 1, 1] },
    light: light && { position: light.position, rotation: light.rotation, color: [1, 0.957, 0.87, 1], intensity: 1 },
  };
}
type Quat = [number, number, number, number];

const shapes: Record<string, THREE.BufferGeometry> = {
  cube: new THREE.BoxGeometry(),
  sphere: new THREE.SphereGeometry(0.5, 24, 16),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 8, 24),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 2, 32),
  plane: new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2),
};

/** Object trong cây three.js; hình vẽ là con riêng để ẩn hình mà không ẩn các object con. */
export type Node = THREE.Group & { mesh?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> };

let stripeMap: THREE.Texture | undefined;
function stripes(): THREE.Texture {
  if (stripeMap) return stripeMap;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 8;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 128, 8);
  c.fillStyle = "#e3e3e3";
  for (let i = 0; i < 128; i += 32) c.fillRect(i, 0, 16, 8);
  stripeMap = new THREE.CanvasTexture(canvas);
  stripeMap.colorSpace = THREE.SRGBColorSpace;
  return stripeMap;
}

/** Dựng object của Unity thành hình three.js, dùng chung cho cửa sổ Scene và Game. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly nodes = new Map<number, Node>();
  private sun = new THREE.DirectionalLight();

  constructor(private onAdd?: (node: Node, o: SnapshotObject) => void) {
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#9fb8c9", 2), this.sun, this.sun.target);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
    this.sun.shadow.mapSize.set(1024, 1024);
  }

  /** `held`: id của object đang được kéo bằng chuột, đừng giật nó về chỗ cũ. */
  sync(snapshot: Snapshot, held = 0) {
    const seen = new Set<number>();
    for (const o of snapshot.objects) {
      seen.add(o.id);
      let node = this.nodes.get(o.id);
      if (!node) {
        node = new THREE.Group() as Node;
        const shape = shapes[o.shape];
        if (shape) {
          node.mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ roughness: 0.6 }));
          node.mesh.castShadow = node.mesh.receiveShadow = true;
          // Quả bóng một màu thì không thấy nó lăn: kẻ thêm vạch mờ
          if (o.shape === "sphere") node.mesh.material.map = stripes();
          node.add(node.mesh);
        }
        node.userData.id = o.id;
        this.nodes.set(o.id, node);
        this.onAdd?.(node, o);
      }
      // Trong snapshot, cha luôn đứng trước con
      const parent = (o.parent && this.nodes.get(o.parent)) || this.scene;
      if (node.parent !== parent) parent.add(node);
      node.visible = o.active;
      if (node.mesh) {
        node.mesh.visible = o.visible;
        node.mesh.material.color.setRGB(o.color[0], o.color[1], o.color[2], THREE.SRGBColorSpace);
      }
      if (o.id === held) continue;
      place(node, o);
      node.scale.set(...o.scale);
    }
    for (const [id, node] of this.nodes) if (!seen.has(id)) this.remove(id, node);

    const { light } = snapshot;
    this.sun.intensity = light ? light.intensity * 2.2 : 0;
    if (light) {
      this.sun.color.setRGB(light.color[0], light.color[1], light.color[2], THREE.SRGBColorSpace);
      place(this.sun, light);
      // Đèn của Unity chiếu theo hướng nó nhìn, vị trí không quan trọng
      this.sun.position.set(0, 0, 15).applyQuaternion(this.sun.quaternion);
    }
  }

  private remove(id: number, node: Node) {
    node.mesh?.material.dispose();
    node.removeFromParent();
    this.nodes.delete(id);
  }

  dispose() {
    for (const [id, node] of this.nodes) this.remove(id, node);
    this.sun.dispose();
  }
}

/** Tạo khung vẽ trong `host`, trả về null nếu trình duyệt không có WebGL. */
export function createRenderer(host: HTMLElement): THREE.WebGLRenderer | null {
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.domElement.className = "block size-full touch-none";
    host.appendChild(renderer.domElement);
    return renderer;
  } catch {
    return null;
  }
}
