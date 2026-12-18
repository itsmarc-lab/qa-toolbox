// Runs during "npm version": copies the new version number into README title and Shields.io badges.
import { readFileSync, writeFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const readme = readFileSync("README.md", "utf8")
  .replace(/# QA Toolbox — v\S+/, `# QA Toolbox — v${version}`)
  .replace(/version-[0-9A-Za-z._+-]+-3346c9/, `version-${version}-3346c9`);
writeFileSync("README.md", readme);
