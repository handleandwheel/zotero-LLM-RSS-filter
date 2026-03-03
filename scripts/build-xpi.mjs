import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const pluginDir = resolve(root, "plugin");
const outDir = resolve(root, "dist");
const outFile = resolve(outDir, "rss-llm-filter-0.1.0.xpi");

if (!existsSync(pluginDir)) {
  console.error("plugin/ directory not found.");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
if (existsSync(outFile)) {
  rmSync(outFile);
}

const zipArgs = ["-r", outFile, ".", "-x", "*.DS_Store", "-x", "__MACOSX/*"];

try {
  execFileSync("zip", zipArgs, { cwd: pluginDir, stdio: "inherit" });
}
catch (err) {
  if (process.platform === "darwin") {
    execFileSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", "plugin", outFile], {
      cwd: root,
      stdio: "inherit"
    });
  }
  else {
    throw err;
  }
}

console.log(`Built: ${outFile}`);
