"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useApp } from "./AppProvider";

interface Equipment3DProps {
  tag: string;
  temperatureC?: number;
  flowRateKgH?: number;
  crystalSizeUm?: number;
  height?: number;
}

/**
 * Animation 3D procédurale Three.js dédiée à chaque équipement du procédé Trona.
 * Inclut contrôles lecture/pause, vitesse, rotation manuelle (glisser), zoom molette,
 * libération mémoire dispose() et repli SVG si WebGL est indisponible.
 */
export function Equipment3D({
  tag,
  temperatureC = 85,
  flowRateKgH = 1000,
  crystalSizeUm = 250,
  height = 310,
}: Equipment3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const { theme, lang } = useApp();
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [webglError, setWebglError] = useState(false);

  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  const angleRef = useRef({ yaw: 0.5, pitch: 0.35, dist: 7.2 });

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError(true);
      return;
    }

    const w = container.clientWidth || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / height, 0.1, 100);

    // Lighting synced with theme
    const isDark = theme === "dark";
    scene.add(new THREE.AmbientLight(isDark ? 0xf5ddbf : 0xfff8ee, isDark ? 0.9 : 1.15));
    const dir1 = new THREE.DirectionalLight(0xffdfb8, 1.4);
    dir1.position.set(8, 12, 8);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x7fb4de, 0.55);
    dir2.position.set(-8, -3, -6);
    scene.add(dir2);

    // Ground disc
    const groundGeo = new THREE.CylinderGeometry(3.4, 3.6, 0.16, 40);
    const groundMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x36231a : 0xf5ddbf,
      roughness: 0.85,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -2.0;
    scene.add(ground);

    const steelMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xb5977c : 0x8e6b4f,
      metalness: 0.65,
      roughness: 0.3,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xc8742b,
      metalness: 0.55,
      roughness: 0.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x7fb4de,
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      metalness: 0.05,
      depthWrite: false,
    });
    const brineMat = new THREE.MeshStandardMaterial({
      color: temperatureC > 80 ? 0x7fb4de : 0x5da0d1,
      transparent: true,
      opacity: 0.62,
      roughness: 0.2,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ee,
      emissive: 0xd9923f,
      emissiveIntensity: 0.18,
      roughness: 0.2,
    });

    const unitGroup = new THREE.Group();
    scene.add(unitGroup);

    const movers: Array<(t: number, dt: number) => void> = [];
    const flowFactor = Math.max(0.5, Math.min(2.2, flowRateKgH / 1000));

    // Build equipment geometry tailored to unit tag
    if (tag === "CR-001") {
      // Jaw crusher: twin moving jaws crushing amber trona lumps into smaller pieces
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.0), steelMat);
      frame.material = new THREE.MeshStandardMaterial({ color: 0x7a3b10, wireframe: true });
      unitGroup.add(frame);

      const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.0, 1.8), steelMat);
      jawL.position.set(-0.9, 0, 0);
      jawL.rotation.z = 0.22;
      unitGroup.add(jawL);

      const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.0, 1.8), steelMat);
      jawR.position.set(0.9, 0, 0);
      jawR.rotation.z = -0.22;
      unitGroup.add(jawR);

      const rocks: THREE.Mesh[] = [];
      for (let i = 0; i < 16; i++) {
        const rock = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xd9923f : 0xc8742b, roughness: 0.7 })
        );
        rock.position.set((Math.random() - 0.5) * 1.1, 2.0 - i * 0.25, (Math.random() - 0.5) * 1.0);
        unitGroup.add(rock);
        rocks.push(rock);
      }
      movers.push((t) => {
        jawL.rotation.z = 0.2 + Math.sin(t * 5 * flowFactor) * 0.08;
        jawR.rotation.z = -0.2 - Math.sin(t * 5 * flowFactor) * 0.08;
        rocks.forEach((r, idx) => {
          r.position.y -= 0.025 * speedRef.current * flowFactor;
          const s = r.position.y > 0.2 ? 1.0 : 0.45;
          r.scale.setScalar(s);
          r.rotation.x += 0.03;
          if (r.position.y < -1.7) {
            r.position.y = 2.0 + (idx % 3) * 0.2;
            r.position.x = (Math.random() - 0.5) * 0.9;
          }
        });
      });
    } else if (tag === "CA-001") {
      // Inclined rotary kiln with flame + CO2 plume + ore color transition (beige -> white)
      const kiln = new THREE.Group();
      kiln.rotation.z = -0.18;
      unitGroup.add(kiln);

      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 4.2, 24, 1, true), steelMat);
      drum.rotation.z = Math.PI / 2;
      drum.material = new THREE.MeshStandardMaterial({ color: 0x7a3b10, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide });
      kiln.add(drum);

      const rings = [-1.2, 0, 1.2].map((x) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.11, 10, 24), bronzeMat);
        r.rotation.y = Math.PI / 2;
        r.position.x = x;
        kiln.add(r);
        return r;
      });

      // Flame glow at discharge end
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.1, 12),
        new THREE.MeshBasicMaterial({ color: 0xff8c2b, transparent: true, opacity: 0.85 })
      );
      flame.rotation.z = Math.PI / 2;
      flame.position.set(2.3, 0, 0);
      kiln.add(flame);

      // CO2 + H2O plumes rising at feed end
      const puffs: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xf5ddbf, transparent: true, opacity: 0.5 })
        );
        p.position.set(-2.2, 0.5 + i * 0.25, (Math.random() - 0.5) * 0.4);
        unitGroup.add(p);
        puffs.push(p);
      }
      movers.push((t) => {
        drum.rotation.x = t * 1.4;
        rings.forEach((r) => (r.rotation.x = t * 1.4));
        flame.scale.set(1, 0.9 + Math.sin(t * 14) * 0.18, 1);
        puffs.forEach((p, idx) => {
          p.position.y += 0.02 * speedRef.current;
          p.scale.setScalar(0.6 + (p.position.y - 0.4) * 0.35);
          if (p.position.y > 2.6) p.position.y = 0.6 + (idx % 2) * 0.2;
        });
      });
    } else if (tag === "AD-001" || tag === "E-002") {
      // Agitated vessel / evaporative crystallizer with growing translucent crystals
      const vessel = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.35, 2.8, 28), glassMat);
      unitGroup.add(vessel);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.85, 28), steelMat);
      cone.rotation.x = Math.PI;
      cone.position.y = -1.82;
      unitGroup.add(cone);

      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.3, 2.0, 28), brineMat);
      liquid.position.y = -0.35;
      unitGroup.add(liquid);

      // Impeller shaft & blades
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 12), steelMat);
      shaft.position.y = 0.2;
      unitGroup.add(shaft);
      const blades = new THREE.Group();
      blades.position.y = -0.9;
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 0.08), bronzeMat);
        b.rotation.y = (i * Math.PI) / 4;
        blades.add(b);
      }
      unitGroup.add(blades);

      const cScale = Math.max(0.06, Math.min(0.22, crystalSizeUm / 1800));
      const crystals: Array<{ mesh: THREE.Mesh; ang: number; rad: number; yOff: number }> = [];
      for (let i = 0; i < (tag === "E-002" ? 28 : 16); i++) {
        const c = new THREE.Mesh(
          new THREE.OctahedronGeometry(cScale, 0),
          tag === "E-002" ? crystalMat : new THREE.MeshStandardMaterial({ color: 0xf5ddbf })
        );
        const ang = (i / 28) * Math.PI * 2;
        const rad = 0.35 + (i % 4) * 0.22;
        const yOff = -1.1 + (i % 5) * 0.38;
        unitGroup.add(c);
        crystals.push({ mesh: c, ang, rad, yOff });
      }

      movers.push((t) => {
        blades.rotation.y = t * 3.2 * flowFactor;
        crystals.forEach((c, idx) => {
          const a = c.ang + t * (1.2 + (idx % 3) * 0.25) * flowFactor;
          c.mesh.position.set(
            Math.cos(a) * c.rad,
            c.yOff + Math.sin(t * 2 + idx) * 0.16,
            Math.sin(a) * c.rad
          );
          c.mesh.rotation.x += 0.02;
          c.mesh.rotation.y += 0.025;
          if (tag === "E-002") {
            // Crystals pulse/grow subtly to depict G·τ growth
            const grow = 0.75 + 0.55 * ((Math.sin(t * 0.8 + idx) + 1) / 2);
            c.mesh.scale.setScalar(grow);
          }
        });
      });
    } else if (tag === "E-001") {
      // Multi-effect tubular evaporator with rising bubbles & steam header
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.1, 24), glassMat);
      unitGroup.add(body);
      const topDome = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
      topDome.position.y = 1.55;
      unitGroup.add(topDome);

      // Tube bundle
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), bronzeMat);
        tube.position.set(Math.cos(ang) * 0.65, -0.35, Math.sin(ang) * 0.65);
        unitGroup.add(tube);
      }

      const liq = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 1.5, 24), brineMat);
      liq.position.y = -0.7;
      unitGroup.add(liq);

      const bubbles: THREE.Mesh[] = [];
      for (let i = 0; i < 24; i++) {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.08 + (i % 3) * 0.03, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })
        );
        b.position.set((Math.random() - 0.5) * 1.4, -1.2 + Math.random() * 2.2, (Math.random() - 0.5) * 1.4);
        unitGroup.add(b);
        bubbles.push(b);
      }

      movers.push((t) => {
        bubbles.forEach((b) => {
          b.position.y += 0.03 * speedRef.current * flowFactor;
          if (b.position.y > 1.45) b.position.y = -1.25;
        });
        liq.position.y = -0.7 + Math.sin(t * 2.5) * 0.05;
      });
    } else if (tag === "CE-001") {
      // Rotating centrifuge basket separating liquid filtrate and wet cake
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 1.5, 28, 1, true), glassMat);
      unitGroup.add(housing);
      const basket = new THREE.Group();
      unitGroup.add(basket);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.2, 24, 1, true), steelMat);
      drum.material = new THREE.MeshStandardMaterial({ color: 0xc8742b, wireframe: true });
      basket.add(drum);
      const cakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.2, 10, 24), crystalMat);
      cakeRing.rotation.x = Math.PI / 2;
      basket.add(cakeRing);

      const drops: THREE.Mesh[] = [];
      for (let i = 0; i < 18; i++) {
        const d = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0x7fb4de })
        );
        unitGroup.add(d);
        drops.push(d);
      }
      movers.push((t) => {
        basket.rotation.y = t * 6.5 * flowFactor;
        drops.forEach((d, idx) => {
          const ang = t * 4 + (idx * Math.PI * 2) / 18;
          const rad = 1.2 + ((t * 1.4 + idx * 0.2) % 0.8);
          d.position.set(Math.cos(ang) * rad, ((idx % 5) - 2) * 0.22, Math.sin(ang) * rad);
        });
      });
    } else if (tag === "D-001") {
      // Steam tube rotary dryer: wet monohydrate -> dry anhydrous crystals + vapor
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.8, 22), steelMat);
      drum.rotation.z = Math.PI / 2;
      unitGroup.add(drum);
      const steamPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.6, 12), bronzeMat);
      steamPipe.rotation.z = Math.PI / 2;
      steamPipe.position.y = 1.15;
      unitGroup.add(steamPipe);
      const vapors: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const v = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xe6f2fc, transparent: true, opacity: 0.55 })
        );
        v.position.set(-1.3 + (i % 6) * 0.5, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.4);
        unitGroup.add(v);
        vapors.push(v);
      }
      movers.push((t) => {
        drum.rotation.x = t * 1.6;
        vapors.forEach((v) => {
          v.position.y += 0.025 * speedRef.current;
          if (v.position.y > 2.4) v.position.y = 0.9;
        });
      });
    } else if (tag === "CL-001" || tag === "CL-002") {
      // Clarifier/thickener tank with rotating rake & settling sludge layer
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.0, 1.8, 32), glassMat);
      unitGroup.add(tank);
      const sludge = new THREE.Mesh(
        new THREE.CylinderGeometry(1.98, 1.98, 0.45, 32),
        new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.9 })
      );
      sludge.position.y = -0.68;
      unitGroup.add(sludge);
      const clearTop = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.9, 32), brineMat);
      clearTop.position.y = 0.1;
      unitGroup.add(clearTop);
      const rake = new THREE.Group();
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 0.12), bronzeMat);
      arm.position.y = -0.45;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.3, 12), steelMat);
      rake.add(arm, shaft);
      unitGroup.add(rake);
      movers.push((t) => {
        rake.rotation.y = t * 0.7;
      });
    } else if (tag === "F-001") {
      // Activated carbon polish filter column
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.0, 24), glassMat);
      unitGroup.add(col);
      const carbonBed = new THREE.Mesh(
        new THREE.CylinderGeometry(1.08, 1.08, 1.25, 24),
        new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.95 })
      );
      carbonBed.position.y = -0.35;
      unitGroup.add(carbonBed);
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.9, 24), brineMat);
      liq.position.y = 0.75;
      unitGroup.add(liq);
      movers.push((t) => {
        liq.scale.y = 0.92 + Math.sin(t * 2) * 0.08;
      });
    } else if (tag === "SC-001") {
      // Vibrating screen separating fine/target/oversize particles
      const deck = new THREE.Group();
      deck.rotation.z = -0.2;
      const mesh1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.8), bronzeMat);
      const mesh2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.8), steelMat);
      mesh2.position.y = -0.55;
      deck.add(mesh1, mesh2);
      unitGroup.add(deck);
      const granules: THREE.Mesh[] = [];
      for (let i = 0; i < 20; i++) {
        const g = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (i % 3) * 0.04, 8, 8), crystalMat);
        g.position.set(-1.3 + (i % 10) * 0.28, 0.35 - (i % 2) * 0.55, (Math.random() - 0.5) * 1.2);
        deck.add(g);
        granules.push(g);
      }
      movers.push((t) => {
        deck.position.y = Math.sin(t * 28) * 0.04;
        granules.forEach((g) => {
          g.position.x += 0.025 * speedRef.current;
          if (g.position.x > 1.55) g.position.x = -1.55;
        });
      });
    } else {
      // ST-002 / ST-001 storage silo with live level pulsing
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 2.5, 28), glassMat);
      unitGroup.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.85, 28), bronzeMat);
      roof.position.y = 1.65;
      unitGroup.add(roof);
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(1.25, 1.25, 1.6, 28),
        tag === "ST-001" ? crystalMat : new THREE.MeshStandardMaterial({ color: 0xd9923f, roughness: 0.75 })
      );
      fill.position.y = -0.45;
      unitGroup.add(fill);
      movers.push((t) => {
        const lv = 0.55 + 0.35 * ((Math.sin(t * 0.8) + 1) / 2);
        fill.scale.y = lv;
        fill.position.y = -1.25 + lv * 0.8;
      });
    }

    // Pointer orbit interaction
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      angleRef.current.yaw -= (e.clientX - lastX) * 0.01;
      angleRef.current.pitch = Math.max(-0.2, Math.min(1.15, angleRef.current.pitch + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      angleRef.current.dist = Math.max(4.5, Math.min(12, angleRef.current.dist + e.deltaY * 0.004));
    };

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      const nw = container.clientWidth || 500;
      camera.aspect = nw / height;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, height);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let rafId = 0;
    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      if (playingRef.current) {
        elapsed += dt * speedRef.current;
        movers.forEach((fn) => fn(elapsed, dt));
        if (!dragging) angleRef.current.yaw += dt * 0.14 * speedRef.current;
      }
      const { yaw, pitch, dist } = angleRef.current;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.4,
        Math.cos(yaw) * Math.cos(pitch) * dist
      );
      camera.lookAt(0, -0.2, 0);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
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
  }, [tag, theme, height, temperatureC, flowRateKgH, crystalSizeUm]);

  if (webglError) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-warm)] bg-[var(--surface)] text-center"
        style={{ height }}
      >
        <div className="font-display text-lg font-extrabold text-[var(--brown-900)]">{tag}</div>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {lang === "fr" ? "Aperçu schématique (WebGL indisponible)" : "Schematic preview (WebGL unavailable)"}
        </p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border-warm)] bg-gradient-to-b from-[var(--surface-card)] to-[var(--surface-2)]/70">
      <div ref={mountRef} className="w-full cursor-grab active:cursor-grabbing" style={{ height }} />
      <div className="absolute left-3 top-3 rounded-lg bg-[#7A3B10]/90 px-2.5 py-1 text-[11px] font-bold text-[#FFFAF3] shadow">
        3D · {tag}
      </div>
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-warm)] bg-[var(--bg)]/85 px-3 py-1.5 backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7A3B10] text-[#FFFAF3] dark:bg-[#C9834A] dark:text-[#1B120C]"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              angleRef.current = { yaw: 0.5, pitch: 0.35, dist: 7.2 };
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-warm)] text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
            aria-label="Reset camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--muted)]">
          <span>{lang === "fr" ? "Vitesse" : "Speed"} ×{speed.toFixed(1)}</span>
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.5}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="trona-slider w-20"
          />
        </div>
      </div>
    </div>
  );
}
