"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useApp } from "./AppProvider";

/**
 * Fond permanent Three.js : cristaux / éclats de trona semi-transparents en lente
 * dérive avec parallaxe souris et fine poussière minérale.
 * Respecte prefers-reduced-motion, pause sur onglet caché, pixelRatio <= 2.
 */
export function TronaBackground() {
  const mountRef = useRef<HTMLDivElement>(null);
  const { theme, reduceMotion } = useApp();

  useEffect(() => {
    const container = mountRef.current;
    if (!container || reduceMotion) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return; // WebGL unavailable — graceful CSS fallback
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 18);

    const ambient = new THREE.AmbientLight(theme === "dark" ? 0xffe0be : 0xfff5e8, theme === "dark" ? 0.9 : 1.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(theme === "dark" ? 0xe0a15a : 0xd9923f, 1.4);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7fb4de, theme === "dark" ? 0.65 : 0.45);
    rimLight.position.set(-10, -6, 6);
    scene.add(rimLight);

    const geometries = [
      new THREE.OctahedronGeometry(1, 0),
      new THREE.IcosahedronGeometry(0.95, 0),
      new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6),
    ];

    const colors =
      theme === "dark"
        ? [0xe0a15a, 0xc9834a, 0x7a3b10, 0xf5ddbf]
        : [0xf5ddbf, 0xe8c094, 0xd9923f, 0xc8742b];

    const crystals: Array<{
      mesh: THREE.Mesh;
      rx: number;
      ry: number;
      baseY: number;
      speed: number;
      phase: number;
    }> = [];

    const count = 26;
    for (let i = 0; i < count; i++) {
      const geo = geometries[i % geometries.length];
      const mat = new THREE.MeshPhysicalMaterial({
        color: colors[i % colors.length],
        roughness: 0.25,
        metalness: 0.05,
        transparent: true,
        opacity: theme === "dark" ? 0.14 : 0.19,
        transmission: 0.35,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const scale = 0.45 + (i % 5) * 0.22;
      mesh.scale.set(scale * (i % 2 === 0 ? 1.4 : 0.8), scale, scale * 0.65);
      const x = ((i * 7.3) % 34) - 17;
      const y = ((i * 5.1) % 20) - 10;
      const z = -((i * 3.7) % 14) - 2;
      mesh.position.set(x, y, z);
      mesh.rotation.set(i * 0.6, i * 0.9, i * 0.3);
      scene.add(mesh);
      crystals.push({
        mesh,
        rx: 0.0012 + (i % 4) * 0.0005,
        ry: 0.0015 + (i % 3) * 0.0006,
        baseY: y,
        speed: 0.25 + (i % 5) * 0.08,
        phase: i * 1.1,
      });
    }

    // Fine mineral dust particles
    const pCount = 90;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 34;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      pPos[i * 3 + 2] = -Math.random() * 14;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: theme === "dark" ? 0xe0a15a : 0xc8742b,
      size: 0.09,
      transparent: true,
      opacity: theme === "dark" ? 0.35 : 0.26,
    });
    const dust = new THREE.Points(pGeo, pMat);
    scene.add(dust);

    let mouseX = 0;
    let mouseY = 0;
    const onMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let paused = false;
    const onVis = () => {
      paused = document.hidden;
    };
    document.addEventListener("visibilitychange", onVis);

    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (paused) return;
      const t = clock.getElapsedTime();

      camera.position.x += (mouseX * 1.1 - camera.position.x) * 0.03;
      camera.position.y += (-mouseY * 0.7 - camera.position.y) * 0.03;
      camera.lookAt(0, 0, -4);

      for (const c of crystals) {
        c.mesh.rotation.x += c.rx;
        c.mesh.rotation.y += c.ry;
        c.mesh.position.y = c.baseY + Math.sin(t * c.speed + c.phase) * 0.65;
      }
      dust.rotation.y = t * 0.015;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      geometries.forEach((g) => g.dispose());
      pGeo.dispose();
      pMat.dispose();
      crystals.forEach((c) => (c.mesh.material as THREE.Material).dispose());
      renderer.dispose();
    };
  }, [theme, reduceMotion]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    />
  );
}
