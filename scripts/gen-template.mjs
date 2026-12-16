// Gera lib/app/template.ts a partir de lib/app/fluxo.html (o app em um arquivo só).
import { readFileSync, writeFileSync } from "node:fs";
const html = readFileSync(new URL("../lib/app/fluxo.html", import.meta.url), "utf8");
writeFileSync(new URL("../lib/app/template.ts", import.meta.url), `// Gerado por scripts/gen-template.mjs. Edite lib/app/fluxo.html.\nconst TEMPLATE = ${JSON.stringify(html)};\nexport default TEMPLATE;\n`);
console.log("template.ts gerado");
