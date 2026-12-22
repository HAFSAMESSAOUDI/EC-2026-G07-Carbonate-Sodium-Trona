import { createRoot } from "react-dom/client";
import { AppProvider } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import { usePathname } from "./shims/next";
import * as simulate from "@/app/api/simulate/route";
import * as compare from "@/app/api/compare/route";
import * as sensitivity from "@/app/api/sensitivity/route";
import * as step from "@/app/api/step/[id]/route";
import * as scen from "@/app/api/scenarios/route";
import Home from "@/app/page";
import Theory from "@/app/theory/page";
import Atelier from "@/app/atelier/page";

// Les calculs s'exécutent dans le navigateur ; le reste va vers Flask.
const realFetch = window.fetch.bind(window);
(window as any).realFetch = realFetch;
window.fetch = async (input: any, init?: RequestInit) => {
  const url = String(input);
  if (init?.method === "POST") {
    const req = new Request(new URL(url, location.origin), init);
    if (url === "/api/simulate") return simulate.POST(req as any);
    if (url === "/api/compare") return compare.POST(req as any);
    if (url === "/api/sensitivity") return sensitivity.POST(req as any);
    if (url === "/api/scenarios") return scen.POST(req as any);
    const m = url.match(/^\/api\/step\/([^/]+)$/);
    if (m) return step.POST(req as any, { params: Promise.resolve({ id: m[1] }) });
  }
  return realFetch(input, init);
};

const pages: Record<string, any> = { "/": Home, "/theory": Theory, "/process": Atelier, "/simulation": Atelier,
  "/results": Atelier, "/sensitivity": Atelier, "/comparison": Atelier, "/atelier": Atelier };
function Router() {
  const Page = pages[usePathname()] ?? Home;
  return <Page />;
}
createRoot(document.getElementById("root")!).render(<AppProvider><AppShell><Router /></AppShell></AppProvider>);
