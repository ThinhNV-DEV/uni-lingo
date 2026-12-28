"use client";

import { Hand, Move3d, Rotate3d, Scale3d } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import type { Edit, Snapshot } from "@/lib/csharp";
import { createRenderer, Stage } from "./stage";

export type SceneHandle = { show: (snapshot: Snapshot) => void };
type Tool = "hand" | "translate" | "rotate" | "scale";
const tools: { id: Tool; key: string; label: string; Icon: typeof Hand }[] = [
  { id: "hand", key: "q", label: "Xem", Icon: Hand },
  { id: "translate", key: "w", label: "Dời", Icon: Move3d },
  { id: "rotate", key: "e", label: "Xoay", Icon: Rotate3d },
  { id: "scale", key: "r", label: "Đổi cỡ", Icon: Scale3d },
];

/** Biểu tượng camera và đèn nổi trong cảnh, giống gizmo của Unity. */
function gizmoIcon(shape: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  c.strokeStyle = "#2b2b2b";
  c.lineWidth = 3;
  if (shape === "camera") {
    c.fillStyle = "#f4f4f4";
    for (const path of ["M6 22h34v26H6Z", "M42 32l15-9v24l-15-9Z", "M10 14a7 7 0 1 0 14 0a7 7 0 1 0-14 0Z", "M26 13a8 8 0 1 0 16 0a8 8 0 1 0-16 0Z"]) {
      const p = new Path2D(path);
      c.fill(p);
      c.stroke(p);
    }
  } else {
    c.fillStyle = "#ffe27a";
    c.translate(32, 32);
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillRect(-2.5, 17, 5, 11);
    }
    c.beginPath();
    c.arc(0, 0, 13, 0, 7);
    c.fill();
    c.stroke();
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), sizeAttenuation: false, depthTest: false }));
}

const round = (n: number) => Math.round(n * 1000) / 1000;

type Props = {
  ref: Ref<SceneHandle>;
  selected: number;
  onSelect: (id: number) => void;
  onEdit: (edit: Edit) => void;
};

/** Cửa sổ Scene: đi quanh cảnh, bấm chọn object và kéo để dời, xoay, đổi cỡ. */
export function SceneView({ ref, selected, onSelect, onEdit }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>("translate");
  const [supported, setSupported] = useState(true);
  const latest = useRef<Snapshot>(null);
  const view = useRef<{ draw: () => void; frame: () => void }>(null);
  const props = useRef({ selected, onSelect, onEdit, tool });

  useEffect(() => {
    props.current = { selected, onSelect, onEdit, tool };
    view.current?.draw();
  });
  useImperativeHandle(ref, () => ({
    show: (snapshot) => { latest.current = snapshot; view.current?.draw(); },
  }), []);

  useEffect(() => {
    const element = host.current!;
    const renderer = createRenderer(element);
    if (!renderer) {
      queueMicrotask(() => setSupported(false));
      return;
    }
    const stage = new Stage((node, o) => {
      if (o.shape !== "camera" && o.shape !== "light") return;
      const icon = gizmoIcon(o.shape);
      icon.scale.setScalar(0.09);
      node.add(icon);
    });
    stage.scene.background = new THREE.Color("#7d8ea1");
    const grid = new THREE.GridHelper(60, 60, "#4d5a69", "#66768a");
    grid.position.y = 0.01;
    const outline = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#ff8a1f", side: THREE.BackSide }));
    outline.visible = false;
    stage.scene.add(grid, outline);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
    camera.position.set(13, 11.5, 17);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.target.set(0, 0.3, 0);
    orbit.update();
    const gizmo = new TransformControls(camera, renderer.domElement);
    gizmo.setSize(0.9);
    stage.scene.add(gizmo.getHelper());

    const nodeOf = (id: number) => stage.nodes.get(id);
    const draw = () => {
      if (!latest.current) return;
      const { selected: id, tool: mode } = props.current;
      stage.sync(latest.current, gizmo.dragging ? id : 0);
      const node = nodeOf(id);
      if (node?.visible && mode !== "hand") {
        gizmo.setMode(mode);
        // Unity cũng dời theo trục thế giới, còn xoay và đổi cỡ theo trục của object
        gizmo.setSpace(mode === "translate" ? "world" : "local");
        if (gizmo.object !== node) gizmo.attach(node);
      } else gizmo.detach();
      outline.visible = node instanceof THREE.Mesh && node.visible;
      if (node instanceof THREE.Mesh) {
        outline.geometry = node.geometry;
        outline.position.copy(node.position);
        outline.quaternion.copy(node.quaternion);
        outline.scale.set(Math.abs(node.scale.x) + 0.09, Math.abs(node.scale.y) + 0.09, Math.abs(node.scale.z) + 0.09);
      }
      if (element.clientWidth) renderer.render(stage.scene, camera);
    };
    const frame = () => {
      const node = nodeOf(props.current.selected);
      if (!node) return;
      const away = camera.position.clone().sub(orbit.target).setLength(Math.max(5, Math.max(...node.scale.toArray()) * 1.6));
      orbit.target.copy(node.position);
      camera.position.copy(node.position).add(away);
      orbit.update();
      draw();
    };
    view.current = { draw, frame };

    orbit.addEventListener("change", draw);
    gizmo.addEventListener("change", draw);
    gizmo.addEventListener("dragging-changed", (e) => { orbit.enabled = !e.value; });
    gizmo.addEventListener("objectChange", () => {
      const node = gizmo.object;
      if (!node) return;
      const { position: p, quaternion: q, scale: s } = node;
      const edit = { id: node.userData.id as number, component: "Transform" };
      if (gizmo.mode === "translate") props.current.onEdit({ ...edit, field: "localPosition", value: [round(p.x), round(p.y), round(-p.z)] });
      else if (gizmo.mode === "rotate") props.current.onEdit({ ...edit, field: "localEulerAngles", value: [-q.x, -q.y, q.z, q.w] });
      else props.current.onEdit({ ...edit, field: "localScale", value: s.toArray().map(round) });
    });

    // Bấm chọn, phân biệt với kéo để xoay góc nhìn
    let down: { x: number; y: number } | null = null;
    const ray = new THREE.Raycaster();
    const canvas = renderer.domElement;
    const onDown = (e: PointerEvent) => { down = gizmo.axis ? null : { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const hit = ray.intersectObjects([...stage.nodes.values()].filter((n) => n.visible), true)[0]?.object;
      props.current.onSelect(hit ? (hit.userData.id ?? hit.parent?.userData.id ?? 0) : 0);
    };
    canvas.addEventListener("pointerdown", onDown, true);
    canvas.addEventListener("pointerup", onUp);

    const resize = new ResizeObserver(() => {
      if (!element.clientWidth || !element.clientHeight) return;
      renderer.setSize(element.clientWidth, element.clientHeight, false);
      camera.aspect = element.clientWidth / element.clientHeight;
      camera.updateProjectionMatrix();
      draw();
    });
    resize.observe(element);
    return () => {
      resize.disconnect();
      view.current = null;
      gizmo.detach();
      gizmo.dispose();
      orbit.dispose();
      stage.dispose();
      grid.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return (
    <div
      className="relative size-full overflow-hidden bg-[#7d8ea1]"
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const next = tools.find((t) => t.key === e.key.toLowerCase());
        if (next) setTool(next.id);
        else if (e.key.toLowerCase() === "f") view.current?.frame();
      }}
    >
      <div ref={host} tabIndex={0} role="application" aria-label="Cửa sổ Scene. Kéo để xoay góc nhìn, cuộn để lại gần, bấm để chọn object." className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-[#3a79bb] focus-visible:ring-inset" />
      {!supported && <p className="absolute inset-0 grid place-items-center p-6 text-center text-white">Trình duyệt này không hỗ trợ WebGL nên không vẽ được cảnh.</p>}
      <div role="group" aria-label="Công cụ Scene" className="absolute top-2 left-2 flex flex-col overflow-hidden rounded-md border border-u-bar bg-u-panel">
        {tools.map(({ id, key, label, Icon }) => (
          <button key={id} type="button" aria-pressed={tool === id} aria-label={`${label} (${key.toUpperCase()})`} title={`${label} (${key.toUpperCase()})`} onClick={() => setTool(id)} className={`grid size-8 place-items-center max-lg:size-11 ${tool === id ? "bg-u-pick text-white" : "text-u-text hover:bg-white/10"}`}><Icon size={18} /></button>
        ))}
      </div>
    </div>
  );
}
