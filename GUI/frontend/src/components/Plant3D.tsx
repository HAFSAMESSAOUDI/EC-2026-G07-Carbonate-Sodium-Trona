"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Focus } from "lucide-react";
import { useApp } from "./AppProvider";
import type { SimulationResult } from "@/lib/core";

interface Plant3DProps {
  simResult: SimulationResult;
  activeStepIndex: number;
  running: boolean;
  speed: number;
  onSelectUnit?: (tag: string) => void;
}

const PLANT_LAYOUT = [
  { tag: "ST-002", x: -10.5, z: 0, h: 2.2, color: 0xd9923f },
  { tag: "CR-001", x: -8.2, z: 0, h: 1.5, color: 0xc8742b },
  { tag: "CA-001", x: -5.5, z: 0, h: 1.7, color: 0xb8442f },
  { tag: "AD-001", x: -2.8, z: 0, h: 2.3, color: 0x7fb4de },
  { tag: "CL-001", x: -0.2, z: 0, h: 1.4, color: 0x5da0d1 },
  { tag: "F-001", x: 2.2, z: 0, h: 2.2, color: 0x4a2410 },
  { tag: "E-001", x: 4.5, z: -1.4, h: 2.8, color: 0x7fb4de },
  { tag: "E-002", x: 4.5, z: 1.5, h: 2.7, color: 0x3f8f5b },
  { tag: "CE-001", x: 7.2, z: 0.4, h: 1.5, color: 0xc8742b },
  { tag: "D-001", x: 9.6, z: 0.4, h: 1.6, color: 0xd9923f },
  { tag: "ST-001", x: 11.8, z: 0.4, h: 2.6, color: 0xfff8ee },
];

export function Plant3D({ simResult, activeStepIndex, running, speed, onSelectUnit }: Plant3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const { theme, lang } = useApp();
  const [focusTag, setFocusTag] = useState<string | null>(null);
  const [webglFail, setWebglFail] = useState(false);

  const runRef = useRef(running);
  const speedRef = useRef(speed);
  const activeIdxRef = useRef(activeStepIndex);
  const focusRef = useRef<{ x: number; z: number; dist: number }>({ x: 0.5, z: 0, dist: 19 });
  const yawRef = useRef(0.18);

  useEffect(() => { runRef.current = running; }, [running]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { activeIdxRef.current = activeStepIndex; }, [activeStepIndex]);

  useEffect(() => {
    if (!focusTag) {
      focusRef.current = { x: 0.5, z: 0, dist: 19 };
      return;
    }
    const found = PLANT_LAYOUT.find((u) => u.tag === focusTag);
    if (found) focusRef.current = { x: found.x, z: found.z, dist: 8.5 };
  }, [focusTag]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglFail(true);
      return;
    }

    const height = 390;
    const width = container.clientWidth || 720;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const isDark = theme === "dark";
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);

    scene.add(new THREE.AmbientLight(isDark ? 0xf6e6d2 : 0xfff8ee, isDark ? 0.85 : 1.2));
    const sun = new THREE.DirectionalLight(0xffe0b2, 1.35);
    sun.position.set(12, 22, 16);
    scene.add(sun);
    const cool = new THREE.DirectionalLight(0x7fb4de, 0.55);
    cool.position.set(-14, 10, -10);
    scene.add(cool);

    // Plant floor pad
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(27, 0.35, 9),
      new THREE.MeshStandardMaterial({ color: isDark ? 0x2a1b11 : 0xf5ddbf, roughness: 0.9 })
    );
    floor.position.set(0.6, -0.2, 0);
    scene.add(floor);

    const grid = new THREE.GridHelper(26, 26, 0xc8742b, isDark ? 0x4d3424 : 0xe8cfae);
    grid.position.set(0.6, -0.01, 0);
    scene.add(grid);

    // Build equipment meshes & status beacon LEDs
    const beacons: THREE.Mesh[] = [];
    PLANT_LAYOUT.forEach((u) => {
      const grp = new THREE.Group();
      grp.position.set(u.x, 0, u.z);
      const isKiln = u.tag === "CA-001" || u.tag === "D-001";
      const isClar = u.tag === "CL-001";
      const geo = isKiln
        ? new THREE.CylinderGeometry(0.65, 0.65, 2.2, 18)
        : isClar
        ? new THREE.CylinderGeometry(1.15, 1.05, u.h, 24)
        : new THREE.CylinderGeometry(0.78, 0.78, u.h, 20);
      const mat = new THREE.MeshStandardMaterial({
        color: u.color,
        metalness: 0.35,
        roughness: 0.38,
        transparent: u.tag === "AD-001" || u.tag === "E-001" || u.tag === "E-002",
        opacity: u.tag === "AD-001" || u.tag === "E-001" || u.tag === "E-002" ? 0.78 : 1.0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      if (isKiln) {
        mesh.rotation.z = Math.PI / 2;
        mesh.position.y = 0.9;
      } else {
        mesh.position.y = u.h / 2;
      }
      grp.add(mesh);

      // Status beacon sphere above equipment
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x3f8f5b })
      );
      beacon.position.y = isKiln ? 2.0 : u.h + 0.55;
      grp.add(beacon);
      beacons.push(beacon);

      scene.add(grp);
    });

    // Connecting pipes & flowing material particles
    const pipeCurvePoints = PLANT_LAYOUT.map((u) => new THREE.Vector3(u.x, 0.85, u.z));
    const pipeCurve = new THREE.CatmullRomCurve3(pipeCurvePoints);
    const pipeGeo = new THREE.TubeGeometry(pipeCurve, 80, 0.1, 8, false);
    const pipeMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x8e6b4f : 0x7a3b10,
      transparent: true,
      opacity: 0.42,
      roughness: 0.5,
    });
    scene.add(new THREE.Mesh(pipeGeo, pipeMat));

    // Flowing spheres scaled to flowrate
    const flowScale = Math.max(0.5, Math.min(2.4, simResult.kpis.oreFeed_kg_h / 1000));
    const pCount = 34;
    const particles: THREE.Mesh[] = [];
    for (let i = 0; i < pCount; i++) {
      const pm = new THREE.Mesh(
        new THREE.SphereGeometry(0.14 * Math.min(1.4, 0.85 + flowScale * 0.25), 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x7fb4de : i % 3 === 1 ? 0xd9923f : 0xfff8ee })
      );
      scene.add(pm);
      particles.push(pm);
    }

    // Mouse drag orbit
    let dragging = false;
    let lastX = 0;
    const el = renderer.domElement;
    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yawRef.current -= (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
    };
    const onUp = () => { dragging = false; };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const onResize = () => {
      const nw = container.clientWidth || 720;
      camera.aspect = nw / height;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, height);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let rafId = 0;
    let camTargetX = 0.5;
    let camTargetZ = 0;
    let camDist = 19;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      if (runRef.current) elapsed += dt * speedRef.current;

      // Update particles along process flow
      particles.forEach((p, idx) => {
        const u = ((elapsed * 0.08 * flowScale + idx / pCount) % 1 + 1) % 1;
        const pos = pipeCurve.getPointAt(u);
        p.position.copy(pos);
        // Color shifts from amber ore -> blue brine -> white crystals
        const mat = p.material as THREE.MeshBasicMaterial;
        if (u < 0.25) mat.color.setHex(0xd9923f);
        else if (u < 0.65) mat.color.setHex(0x7fb4de);
        else mat.color.setHex(0xfff8ee);
      });

      // Beacon status colors matching step progression + alerts
      const unitStatusMap = new Map(simResult.units.map((u) => [u.tag, u.status]));
      beacons.forEach((b, idx) => {
        const tag = PLANT_LAYOUT[idx].tag;
        const mat = b.material as THREE.MeshBasicMaterial;
        const uStatus = unitStatusMap.get(tag);
        if (uStatus === "err") mat.color.setHex(0xb8442f);
        else if (idx === activeIdxRef.current) mat.color.setHex(0xf0b64d);
        else if (idx < activeIdxRef.current) mat.color.setHex(0x3f8f5b);
        else mat.color.setHex(isDark ? 0x5c4230 : 0xc5aa8f);
        const pulse = idx === activeIdxRef.current ? 1.25 + Math.sin(elapsed * 8) * 0.25 : 1.0;
        b.scale.setScalar(pulse);
      });

      // Smooth camera transition
      camTargetX += (focusRef.current.x - camTargetX) * 0.08;
      camTargetZ += (focusRef.current.z - camTargetZ) * 0.08;
      camDist += (focusRef.current.dist - camDist) * 0.08;
      camera.position.set(
        camTargetX + Math.sin(yawRef.current) * camDist,
        camDist * 0.56,
        camTargetZ + Math.cos(yawRef.current) * camDist
      );
      camera.lookAt(camTargetX, 0.8, camTargetZ);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", onResize);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [theme, simResult]);

  if (webglFail) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded-2xl border border-[var(--border-warm)] bg-[var(--surface)] text-sm text-[var(--muted)]">
        {lang === "fr" ? "Usine 3D indisponible (WebGL désactivé)" : "3D Plant unavailable (WebGL disabled)"}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border-warm)] bg-gradient-to-b from-[#7FB4DE]/15 via-[var(--surface-card)] to-[var(--surface-2)]">
      <div ref={mountRef} className="w-full cursor-grab active:cursor-grabbing" style={{ height: 390 }} />

      {/* Camera focus pill bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-warm)] bg-[var(--surface)]/90 px-3 py-2">
        <button
          type="button"
          onClick={() => setFocusTag(null)}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
            focusTag === null ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface-card)] text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
          }`}
        >
          <Focus className="h-3 w-3" />
          {lang === "fr" ? "Vue globale" : "Overview"}
        </button>
        {PLANT_LAYOUT.map((u, idx) => (
          <button
            key={u.tag}
            type="button"
            onClick={() => {
              setFocusTag(u.tag);
              onSelectUnit?.(u.tag);
            }}
            className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
              focusTag === u.tag
                ? "bg-[var(--accent)] text-white"
                : idx === activeStepIndex
                ? "bg-[#D99A2B]/30 text-[var(--brown-900)] ring-1 ring-[#D99A2B]"
                : "bg-[var(--surface-card)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--brown-900)]"
            }`}
          >
            {u.tag}
          </button>
        ))}
      </div>

      {/* Color legend overlay */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2 rounded-xl border border-[var(--border-warm)] bg-[var(--bg)]/80 px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md">
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#D9923F]" /> {lang === "fr" ? "Minerai" : "Ore"}</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#7FB4DE]" /> {lang === "fr" ? "Liqueur" : "Brine"}</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full border border-[#7A3B10] bg-[#FFF8EE]" /> Na₂CO₃</span>
      </div>
    </div>
  );
}
