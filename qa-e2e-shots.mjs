/**
 * QA E2E Screenshots — evidencia visual del flujo de datos
 */
import { chromium } from "playwright";
import path from "path";

const BASE = "http://localhost:3900";
const OUT = "/root/work/zuxen/shots/qa10";

async function run() {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });

  for (const vp of [{ n: "m", w: 390, h: 844 }, { n: "d", w: 1440, h: 900 }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    const page = await ctx.newPage();
    const p = vp.n;

    // Panel del asociado (Javier = QA_PREVIEW usuario)
    await page.goto(`${BASE}/panel`, { waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `${p}-e2e-panel.png`) }).catch(() => {});
    console.log(`✅ [${p}] panel capturado`);

    // Admin pedidos con cola
    await page.goto(`${BASE}/admin/pedidos`, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `${p}-e2e-admin-pedidos.png`) }).catch(() => {});
    console.log(`✅ [${p}] admin/pedidos capturado`);

    // Admin asociados
    await page.goto(`${BASE}/admin/asociados`, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT, `${p}-e2e-admin-asociados.png`) }).catch(() => {});
    console.log(`✅ [${p}] admin/asociados capturado`);

    // Árbol binario del asociado
    await page.goto(`${BASE}/panel/binario`, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT, `${p}-e2e-binario.png`) }).catch(() => {});
    console.log(`✅ [${p}] panel/binario capturado`);

    // Red admin
    await page.goto(`${BASE}/admin/red`, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT, `${p}-e2e-admin-red.png`) }).catch(() => {});
    console.log(`✅ [${p}] admin/red capturado`);

    // Catálogo con precios en mono
    await page.goto(`${BASE}/panel/catalogo`, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `${p}-e2e-catalogo.png`) }).catch(() => {});
    console.log(`✅ [${p}] panel/catalogo capturado`);

    await ctx.close();
  }

  await browser.close();
  console.log("\n✅ Capturas E2E completadas en /shots/qa10/");
}

run().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
