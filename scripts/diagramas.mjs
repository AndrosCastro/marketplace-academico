// Convierte los diagramas de docs/diagramas/*.mmd (mermaid) en imágenes PNG con los colores de studia.
// Uso: npm run diagramas   (necesita internet la primera vez para cargar mermaid desde jsDelivr)
import { chromium } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";

const DIR = "docs/diagramas";
const tema = {
  theme: "base",
  // Tamaño natural (sin encoger al ancho de la página) para que el texto se lea bien.
  flowchart: { useMaxWidth: false },
  er: { useMaxWidth: false, fontSize: 22 }, // más grande: el E-R se imprime en una sola página
  sequence: { useMaxWidth: false },
  state: { useMaxWidth: false },
  themeVariables: {
    fontFamily: "Segoe UI, sans-serif",
    primaryColor: "#FDF1F1",
    primaryBorderColor: "#C8202F",
    primaryTextColor: "#1B2236",
    lineColor: "#5B6273",
    secondaryColor: "#FCEBC6",
    tertiaryColor: "#E3EBFA",
    actorBkg: "#FDF1F1",
    actorBorder: "#C8202F",
  },
};

const navegador = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge" });
const pagina = await navegador.newPage({ deviceScaleFactor: 2, viewport: { width: 3200, height: 2400 } });
await pagina.setContent(`<html><body style="margin:0;background:#fff"><div id="d"></div>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js"></script></body></html>`);
await pagina.waitForFunction(() => window.mermaid);
await pagina.evaluate((t) => window.mermaid.initialize({ startOnLoad: false, ...t }), tema);

for (const archivo of readdirSync(DIR).filter((f) => f.endsWith(".mmd"))) {
  const codigo = readFileSync(`${DIR}/${archivo}`, "utf8");
  await pagina.evaluate(async (c) => {
    const { svg } = await window.mermaid.render("g" + Math.random().toString(36).slice(2), c);
    document.getElementById("d").innerHTML = `<div style="padding:24px;display:inline-block">${svg}</div>`;
  }, codigo);
  await pagina.locator("#d > div").screenshot({ path: `${DIR}/${archivo.replace(".mmd", ".png")}` });
  console.log("✔", archivo);
}
await navegador.close();
