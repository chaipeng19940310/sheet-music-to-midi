import { cpSync, rmSync, existsSync, mkdirSync } from "node:fs";
rmSync("dist", { recursive: true, force: true });
if (!existsSync("out")) {
  console.error("next export output 'out' not found");
  process.exit(1);
}
cpSync("out", "dist", { recursive: true });
mkdirSync("dist/runtime", { recursive: true });
// The design truth ships with the deployable tree, at its source path.
mkdirSync("dist/lib", { recursive: true });
cpSync("lib/site-config.json", "dist/lib/site-config.json");
console.log("dist/ ready");
