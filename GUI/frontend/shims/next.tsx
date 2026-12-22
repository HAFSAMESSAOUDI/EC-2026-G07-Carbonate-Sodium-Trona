import { useSyncExternalStore } from "react";
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
window.addEventListener("popstate", emit);
export function push(href: string) { history.pushState(null, "", href); emit(); window.scrollTo(0, 0); }
export const usePathname = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => location.pathname);
export const useRouter = () => ({ push, replace: push, back: () => history.back(), prefetch() {} });
export default function Link({ href, onClick, prefetch, ...p }: any) {
  return <a href={href} {...p} onClick={(e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || !href.startsWith("/") || href.startsWith("/api")) return;
    e.preventDefault(); push(href);
  }} />;
}
