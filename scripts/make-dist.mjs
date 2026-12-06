import { cpSync, rmSync, existsSync, mkdirSync } from "node:fs";
rmSync("dist", { recursive: true, force: true });
if (!existsSync("out")) {
  console.error("next export output 'out' not found");
  process.exit(1);
}
cpSync("out", "dist", { recursive: true });
mkdirSync("dist/runtime", { recursive: true });
console.log("dist/ ready");
