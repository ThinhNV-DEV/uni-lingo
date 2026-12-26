"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import * as THREE from "three";
import type { SceneObject, Snapshot, SnapshotObject } from "@/lib/csharp";

export type GameHandle = { show: (objects: SnapshotObject[]) => void; focus: () => void };

/** Trạng thái đầu của cảnh, vẽ trước khi chạy code. */
export function previewOf(scene: SceneObject[]): Snapshot["objects"] {
  return scene.map((o) => {
    const c = new THREE.Color().setStyle(o.color ?? "#ffffff", THREE.LinearSRGBColorSpace);
    return {
      name: o.name, tag: o.tag ?? "Untagged", shape: o.shape,
      position: o.position ?? [0, 0, 0], rotation: [0, 0, 0, 1], scale: o.scale ?? [1, 1, 1], color: [c.r, c.g, c.b, 1],
    };
  });
}

const box = new THREE.BoxGeometry();
const sphere = new THREE.SphereGeometry(0.5, 24, 16);

export function GameView({ ref, keys, label }: { ref: Ref<GameHandle>; keys: Set<string>; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const draw = useRef<(objects: SnapshotObject[]) => void>(() => {});
  const pending = useRef<SnapshotObject[]>([]);
  const [unsupported, setUnsupported] = useState(false);

  useImperativeHandle(ref, () => ({
    show: (objects) => { pending.current = objects; draw.current(objects); },
    focus: () => host.current?.focus(),
  }), []);

  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      queueMicrotask(() => setUnsupported(true));
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.domElement.className = "block size-full";
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#cfe6ff");
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight("#ffffff", "#9fb8c9", 2));
    const sun = new THREE.DirectionalLight("#fff4de", 2.2);
    sun.position.set(-6, 12, 8);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);
    const meshes = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>();

    draw.current = (objects) => {
      const seen = new Set<string>();
      objects.forEach((o, i) => {
        const key = `${o.name}#${o.shape}#${objects.findIndex((x) => x.name === o.name) === i ? 0 : i}`;
        seen.add(key);
        let mesh = meshes.get(key);
        if (!mesh) {
          mesh = new THREE.Mesh(o.shape === "sphere" ? sphere : box, new THREE.MeshStandardMaterial({ roughness: 0.6 }));
          mesh.castShadow = mesh.receiveShadow = true;
          meshes.set(key, mesh);
          scene.add(mesh);
        }
        // Unity dùng hệ trục tay trái, three.js tay phải: lật trục Z
        mesh.position.set(o.position[0], o.position[1], -o.position[2]);
        mesh.quaternion.set(-o.rotation[0], -o.rotation[1], o.rotation[2], o.rotation[3]);
        mesh.scale.set(...o.scale);
        mesh.material.color.setRGB(o.color[0], o.color[1], o.color[2], THREE.SRGBColorSpace);
      });
      for (const [key, mesh] of meshes) {
        if (seen.has(key)) continue;
        mesh.material.dispose();
        scene.remove(mesh);
        meshes.delete(key);
      }
      renderer.render(scene, camera);
    };

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Lùi camera đủ xa để thấy hết sàn rộng 16m ở mọi tỉ lệ màn hình
      const distance = Math.max(11, 9.2 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect));
      camera.position.set(0, distance * 0.42, distance);
      camera.lookAt(0, 0.8, 0);
      camera.updateProjectionMatrix();
      draw.current(pending.current);
    });
    resize.observe(element);
    return () => {
      resize.disconnect();
      draw.current = () => {};
      for (const mesh of meshes.values()) mesh.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={host}
      tabIndex={0}
      role="application"
      aria-label={label}
      className="relative size-full overflow-hidden bg-[#cfe6ff]"
      onKeyDown={(e) => {
        if (e.key === "Tab" || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        keys.add(e.code);
      }}
      onKeyUp={(e) => keys.delete(e.code)}
      onBlur={() => keys.clear()}
    >
      {unsupported && <p className="grid size-full place-items-center p-6 text-center font-bold text-[#2a2545]">Trình duyệt này không hỗ trợ WebGL nên không vẽ được cảnh game.</p>}
    </div>
  );
}
