"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// Etude de reference (modele Python + schemas 3D) affichee dans le design v2.
const TABS: Record<string, string> = { "/process": "3d", "/comparison": "val" };

export default function Atelier() {
  const tab = TABS[usePathname()] ?? "sim";
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const doc = ref.current?.contentDocument;
    if (!ready || !doc) return;
    doc.querySelector<HTMLElement>(`.tab[data-tab="${tab}"]`)?.click();
    const sync = () => {
      const t = document.documentElement.classList.contains("dark") ? "dark" : "light";
      if (doc.documentElement.dataset.theme !== t) doc.querySelector<HTMLElement>("#btn-theme")?.click();
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, [tab, ready]);
  return <iframe ref={ref} src="/gui" title="Simulateur Trona" className="h-[85vh] w-full rounded-2xl border border-[var(--border-warm)]"
    onLoad={(e) => { e.currentTarget.contentDocument!.documentElement.classList.add("embed"); setReady(true); }} />;
}
