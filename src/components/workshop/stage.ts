import * as THREE from "three";
import type { SceneObject, Snapshot, SnapshotObject } from "@/lib/csharp";

type Quat = [number, number, number, number];

/** Unity dùng hệ trục tay trái, three.js tay phải: lật trục Z. */
export function place(node: THREE.Object3D, o: Pick<SnapshotObject, "position" | "rotation">) {
  node.position.set(o.position[0], o.position[1], -o.position[2]);
  node.quaternion.set(-o.rotation[0], -o.rotation[1], o.rotation[2], o.rotation[3]);
}

const quatOf = (euler: [number, number, number] = [0, 0, 0]): Quat => {
  const [x, y, z] = euler.map(THREE.MathUtils.degToRad);
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ")).toArray() as Quat;
};

/** Cảnh gốc, vẽ được ngay khi máy chạy C# còn đang tải. */
export function previewOf(scene: SceneObject[]): Snapshot {
  const objects = scene.map((o, i): SnapshotObject => {
    const c = new THREE.Color().setStyle(o.color ?? "#ffffff", THREE.LinearSRGBColorSpace);
    return {
      id: i + 1, active: true, visible: o.shape === "cube" || o.shape === "sphere", name: o.name, tag: o.tag ?? "Untagged", shape: o.shape,
      position: o.position ?? [0, 0, 0], rotation: quatOf(o.rotation), scale: o.scale ?? [1, 1, 1], color: [c.r, c.g, c.b, 1],
    };
  });
  const camera = objects.find((o) => o.shape === "camera");
  const light = objects.find((o) => o.shape === "light");
  return {
    time: 0, objects, logs: [],
    camera: camera && { position: camera.position, rotation: camera.rotation, fov: 60, background: [0.81, 0.9, 1, 1] },
    light: light && { position: light.position, rotation: light.rotation, color: [1, 0.957, 0.87, 1], intensity: 1 },
  };
}

const box = new THREE.BoxGeometry();
const sphere = new THREE.SphereGeometry(0.5, 24, 16);

/** Dựng object của Unity thành hình three.js, dùng chung cho cửa sổ Scene và Game. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly nodes = new Map<number, THREE.Object3D>();
  private sun = new THREE.DirectionalLight();

  constructor(private onAdd?: (node: THREE.Object3D, o: SnapshotObject) => void) {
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
        if (o.shape === "cube" || o.shape === "sphere") {
          node = new THREE.Mesh(o.shape === "sphere" ? sphere : box, new THREE.MeshStandardMaterial({ roughness: 0.6 }));
          node.castShadow = node.receiveShadow = true;
        } else node = new THREE.Group();
        node.userData.id = o.id;
        this.nodes.set(o.id, node);
        this.scene.add(node);
        this.onAdd?.(node, o);
      }
      node.visible = node instanceof THREE.Mesh ? o.visible : o.active;
      if (node instanceof THREE.Mesh) (node.material as THREE.MeshStandardMaterial).color.setRGB(o.color[0], o.color[1], o.color[2], THREE.SRGBColorSpace);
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

  private remove(id: number, node: THREE.Object3D) {
    if (node instanceof THREE.Mesh) (node.material as THREE.Material).dispose();
    this.scene.remove(node);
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
