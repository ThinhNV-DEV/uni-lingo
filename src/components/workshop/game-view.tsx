"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import * as THREE from "three";
import type { Snapshot } from "@/lib/csharp";
import type { PressedKeys } from "@/lib/pressed-keys";
import { createRenderer, place, Stage } from "./stage";

export type GameHandle = { show: (snapshot: Snapshot) => void; focus: () => void };

/** Cửa sổ Game: nhìn qua Main Camera, khung 16:9, nhận phím bấm. */
export function GameView({ ref, keys, label }: { ref: Ref<GameHandle>; keys: PressedKeys; label: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const draw = useRef<() => void>(() => {});
  const latest = useRef<Snapshot>(null);
  const [supported, setSupported] = useState(true);
  const [blind, setBlind] = useState(false);

  useImperativeHandle(ref, () => ({
    show: (snapshot) => {
      latest.current = snapshot;
      setBlind(!snapshot.camera);
      draw.current();
    },
    focus: () => frame.current?.focus(),
  }), []);

  useEffect(() => {
    const element = frame.current!;
    const renderer = createRenderer(element);
    if (!renderer) {
      queueMicrotask(() => setSupported(false));
      return;
    }
    const stage = new Stage();
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1000);
    const background = new THREE.Color();
    stage.scene.background = background;
    draw.current = () => {
      const snapshot = latest.current;
      if (!snapshot) return;
      stage.sync(snapshot);
      if (!element.clientWidth || !snapshot.camera) return;
      place(camera, snapshot.camera);
      camera.fov = snapshot.camera.fov;
      camera.updateProjectionMatrix();
      const [r, g, b] = snapshot.camera.background;
      background.setRGB(r, g, b, THREE.SRGBColorSpace);
      renderer.render(stage.scene, camera);
    };
    const resize = new ResizeObserver(() => {
      if (!element.clientWidth) return;
      renderer.setSize(element.clientWidth, element.clientHeight, false);
      camera.aspect = element.clientWidth / element.clientHeight;
      draw.current();
    });
    resize.observe(element);
    return () => {
      resize.disconnect();
      draw.current = () => {};
      stage.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="@container-size grid size-full place-items-center bg-[#1b1b1b]">
      <div
        ref={frame}
        tabIndex={0}
        role="application"
        aria-label={label}
        className="relative aspect-video w-[min(100cqw,calc(100cqh*16/9))] overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-[#3a79bb] focus-visible:ring-inset"
        onKeyDown={(e) => {
          if (e.key === "Tab" || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          keys.press(e.code);
        }}
        onKeyUp={(e) => keys.release(e.code)}
        onBlur={() => keys.clear()}
      >
        {!supported && <p className="grid size-full place-items-center p-6 text-center text-u-text">Trình duyệt này không hỗ trợ WebGL nên không vẽ được cảnh game.</p>}
        {blind && supported && <p className="absolute inset-0 grid place-items-center bg-black text-u-text">No cameras rendering</p>}
      </div>
    </div>
  );
}
