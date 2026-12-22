import * as esbuild from "esbuild";
import { execSync } from "node:child_process";
import fs from "node:fs";
const s = (f) => new URL("./shims/" + f, import.meta.url).pathname;
await esbuild.build({
  entryPoints: ["main.tsx"], bundle: true, loader: { ".rst": "text" }, minify: true, outfile: "../static/app.js", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' }, banner: { js: 'window.process={cwd:()=>"",env:{}};' },
  alias: { "next/link": s("next.tsx"), "next/navigation": s("next.tsx"), "next/image": s("image.tsx"), "next/server": s("server.ts"),
    "node:fs": s("node.ts"), "node:path": s("node.ts"), "@/db/schema": s("db.ts"), "@/db": s("db.ts"), "drizzle-orm": s("db.ts") },
});
execSync("npx @tailwindcss/cli -i src/app/globals.css -o ../static/app.css --minify", { stdio: "inherit" });
fs.cpSync("node_modules/katex/dist/fonts", "../static/fonts", { recursive: true });
