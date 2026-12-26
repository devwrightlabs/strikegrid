import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import * as THREE from "three";
import {
  buildStoreShowcaseModel,
  type WeaponAppearance,
} from "../game/AssetLoaders";
import { loadEnvironmentIBL } from "../game/pbrMaterials";
import type { WeaponId } from "../game/Weapons";

interface WeaponTurntable3DProps {
  modelKind: "weapon" | "operator" | "bundle" | "pass";
  weaponId: WeaponId | null;
  appearance?: WeaponAppearance;
  accentHex?: string;
  interactive?: boolean;
  autoRotateSpeed?: number;
  className?: string;
}

export function WeaponTurntable3D({
  modelKind,
  weaponId,
  appearance,
  accentHex = "#38bdf8",
  interactive = true,
  autoRotateSpeed = 0.55,
  className = "h-56 w-full",
}: WeaponTurntable3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Orbit rotation refs shared with animation loop
  const rotRef = useRef({ yaw: 0.55, pitch: 0.14 });
  const dragRef = useRef<{ pointerId: number | null; lastX: number; lastY: number }>({
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(200, el.clientWidth || 320);
    const height = Math.max(140, el.clientHeight || 220);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const disposeEnv = loadEnvironmentIBL(renderer, scene, {
      setBackground: false,
      envIntensity: 1.15,
    });

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0, 0.18, 1.85);
    camera.lookAt(0, 0.02, 0);

    const parsedAccent = Number.parseInt(accentHex.replace("#", ""), 16) || 0x38bdf8;

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x0b101b, 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2.8, 3.4, 3.2);
    scene.add(key);

    const rim = new THREE.PointLight(parsedAccent, 3.2, 8, 1.6);
    rim.position.set(-2.0, 0.8, -1.6);
    scene.add(rim);

    const fill = new THREE.PointLight(parsedAccent, 1.8, 6, 1.8);
    fill.position.set(1.6, -0.5, 1.8);
    scene.add(fill);

    // Tactical holographic turntable pedestal ring
    const pedestal = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.012, 10, 48),
      new THREE.MeshBasicMaterial({ color: parsedAccent, transparent: true, opacity: 0.55 })
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.34;
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.006, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35 })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.34;
    pedestal.add(outerRing, innerRing);
    scene.add(pedestal);

    const pivot = new THREE.Group();
    const model = buildStoreShowcaseModel(modelKind, weaponId, appearance);
    if (modelKind === "weapon") {
      model.rotation.y = Math.PI / 2;
      model.scale.setScalar(1.18);
      model.position.set(0.08, 0.02, 0);
    } else {
      model.scale.setScalar(1.08);
    }
    pivot.add(model);
    scene.add(pivot);

    let raf = 0;
    let last = performance.now();
    let disposed = false;

    const onResize = () => {
      if (disposed || !el) return;
      const w = Math.max(200, el.clientWidth || 320);
      const h = Math.max(140, el.clientHeight || 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const tick = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (dragRef.current.pointerId === null) {
        rotRef.current.yaw += dt * autoRotateSpeed;
      }
      pivot.rotation.y = rotRef.current.yaw;
      pivot.rotation.x = rotRef.current.pitch;
      pivot.position.y = Math.sin(now * 0.0022) * 0.025;
      pedestal.rotation.y = -now * 0.0004;

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      disposeEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [modelKind, weaponId, accentHex, autoRotateSpeed, appearance?.accentHex, appearance?.bodyHex, appearance?.trimHex]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic or unsupported pointer */ }
    dragRef.current = { pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    rotRef.current.yaw += dx * 0.012;
    rotRef.current.pitch = Math.max(-0.65, Math.min(0.65, rotRef.current.pitch + dy * 0.009));
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current.pointerId = null;
  };

  if (webglFailed) {
    return (
      <div
        className={`flex items-center justify-center border border-slate-800 bg-slate-950/80 text-xs font-bold uppercase tracking-widest text-slate-400 ${className}`}
      >
        3D Tactical Preview Ready
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative overflow-hidden ${interactive ? "cursor-grab active:cursor-grabbing arena-touch-surface" : "pointer-events-none"} ${className}`}
      data-testid="weapon-turntable-3d"
    />
  );
}
