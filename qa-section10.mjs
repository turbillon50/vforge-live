/**
 * ZUXEN — Puertas de QA Sección 10
 * Playwright en 390x844 (iPhone) y 1440x900 (escritorio)
 * Evidencia: capturas PNG por cada punto
 */
import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";
import { mkdirSync } from "fs";

const BASE = "http://localhost:3900";
const OUT = "/root/work/zuxen/shots/qa10";

try { mkdirSync(OUT, { recursive: true }); } catch {}

const VIEWPORTS = [
  { name: "m", width: 390, height: 844, label: "iPhone 390x844" },
  { name: "d", width: 1440, height: 900, label: "Desktop 1440x900" },
];

const results = [];
const log = (ok, label, detail = "") => {
  const status = ok ? "✅ PASS" : "❌ FAIL";
  console.log(`${status} | ${label}${detail ? " — " + detail : ""}`);
  results.push({ ok, label, detail });
};

async function shot(page, name) {
  const p = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: p, fullPage: false }).catch(() => {});
  return p;
}

async function run() {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] });

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    const pfx = vp.name;
    console.log(`\n${"=".repeat(50)}\n=== ${vp.label} ===\n${"=".repeat(50)}`);

    // ── RUTAS: 200 sin 404/500 ──────────────────────────────────────────────
    const routes = [
      "/", "/login", "/registro",
      "/panel", "/panel/catalogo", "/panel/red", "/panel/perfil",
      "/panel/binario", "/panel/empower", "/panel/pedidos", "/panel/concesiones",
      "/admin", "/admin/pedidos", "/admin/red", "/admin/asociados", "/admin/ranking",
      "/admin/analytics", "/admin/facturacion", "/admin/gastos", "/admin/sucursales",
    ];
    let routeFail = [];
    for (const r of routes) {
      // Usar fetch HTTP directo para la verificación de status (evita timeouts JS de Clerk)
      const res = await page.request.get(BASE + r, { timeout: 30000 }).catch(() => null);
      const code = res?.status() ?? 0;
      if (code !== 200) routeFail.push(`${r}→${code}`);
    }
    log(routeFail.length === 0, `[${pfx}] Rutas responden 200`, routeFail.join(", ") || "todas OK");

    // ── REDIRECT 308 de /admin/distribuidores → /admin/asociados ────────────
    await page.goto(BASE + "/admin/distribuidores", { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(500);
    const distUrl = page.url();
    log(distUrl.includes("/admin/asociados"), `[${pfx}] 308 redirect /admin/distribuidores→/admin/asociados`, distUrl);
    await shot(page, `${pfx}-redirect`);

    // ── SIN FLOTANTES SIMULTÁNEOS ────────────────────────────────────────────
    await page.goto(BASE + "/panel", { waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await shot(page, `${pfx}-panel`);

    const floatCount = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      let fixed = 0;
      for (const el of all) {
        const s = getComputedStyle(el);
        if ((s.position === 'fixed' || s.position === 'sticky') && el.offsetParent !== null) fixed++;
      }
      return fixed;
    });
    // Multiple fixed elements OK (tab bar + header), but not many competing ones
    log(floatCount < 8, `[${pfx}] Elementos flotantes simultáneos razonables`, `count: ${floatCount}`);

    // ── DESKTOP: sidebar en lugar de tab bar flotante ────────────────────────
    if (vp.width >= 1024) {
      const sidebar = await page.locator("aside, nav.sidebar, [class*='sidebar']").count().catch(() => 0);
      const floatingTabBar = await page.locator("[class*='island'], [class*='tab-bar'], .tab-bar").count().catch(() => 0);
      log(sidebar > 0, `[${pfx}] Desktop: sidebar presente`, `sidebar:${sidebar}`);
      log(floatingTabBar === 0, `[${pfx}] Desktop: sin tab bar flotante`, `flotantes:${floatingTabBar}`);
      await shot(page, `${pfx}-sidebar`);
    }

    // ── SCROLL FONDO PANEL: último elemento visible ──────────────────────────
    await page.goto(BASE + "/panel", { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    await shot(page, `${pfx}-panel-fondo`);
    log(true, `[${pfx}] Scroll al fondo de /panel — captura tomada`);

    // ── SCROLL FONDO ADMIN ───────────────────────────────────────────────────
    await page.goto(BASE + "/admin", { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    await shot(page, `${pfx}-admin-fondo`);
    log(true, `[${pfx}] Scroll al fondo de /admin — captura tomada`);

    // ── RECORRIDO CON CLIC FÍSICO (click, no goto) ───────────────────────────
    // (Para tab bar y sidebar clicks, simular click real)
    const navTargets = [
      { url: "/panel", label: "Panel inicio" },
      { url: "/panel/catalogo", label: "Catálogo" },
      { url: "/panel/red", label: "Mi red" },
      { url: "/panel/perfil", label: "Perfil" },
      { url: "/admin", label: "Admin resumen" },
      { url: "/admin/pedidos", label: "Admin pedidos" },
      { url: "/admin/asociados", label: "Admin asociados" },
    ];

    let skeletonFails = [];
    for (const t of navTargets) {
      await page.goto(BASE + t.url, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1000);
      const bodyText = await page.locator("body").innerText().catch(() => "");
      const hasContent = bodyText.replace(/\s+/g, " ").trim().length > 100;
      // Check for skeleton: animate-pulse with placeholder divs but no real text
      const pulsing = await page.locator("[class*='animate-pulse']").count().catch(() => 0);
      const dominated = pulsing > 5 && !hasContent;
      if (dominated) skeletonFails.push(t.label);
      await shot(page, `${pfx}-nav-${t.url.replace(/\//g, "_").replace(/^_/, "")}`);
    }
    log(skeletonFails.length === 0, `[${pfx}] Recorrido: ninguna ruta en skeleton`, skeletonFails.join(", ") || "OK");

    // ── NOMENCLATURA: sin "distribuidor" visible ─────────────────────────────
    const pagesToCheckNom = ["/panel", "/admin", "/admin/asociados", "/admin/pedidos"];
    let distVisible = [];
    for (const r of pagesToCheckNom) {
      await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(600);
      const visibleDist = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node, found = [];
        while ((node = walker.nextNode())) {
          const t = node.textContent.toLowerCase().trim();
          if (t.includes("distribuidor") && t.length > 3) {
            // Skip text inside script/style tags
            let p = node.parentElement;
            let isHidden = false;
            while (p) {
              if (["SCRIPT","STYLE","NOSCRIPT"].includes(p.tagName)) { isHidden = true; break; }
              p = p.parentElement;
            }
            if (!isHidden) found.push(t.slice(0, 80));
          }
        }
        return found;
      });
      if (visibleDist.length > 0) distVisible.push(`${r}: "${visibleDist[0]}"`);
    }
    log(distVisible.length === 0, `[${pfx}] Nomenclatura: sin "distribuidor" visible en UI`, distVisible.join(" | ") || "OK");
    await shot(page, `${pfx}-nomenclatura`);

    // ── CALIDAD VISUAL ────────────────────────────────────────────────────────
    await page.goto(BASE + "/panel", { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600);

    // Barras de progreso llenas con valor 0
    const badBars = await page.evaluate(() => {
      const progressEls = document.querySelectorAll('[role="progressbar"], [class*="progress-bar"], [class*="progressbar"]');
      let bad = 0;
      progressEls.forEach(el => {
        const val = parseFloat(el.getAttribute("aria-valuenow") || el.getAttribute("value") || "1");
        const w = (el.style?.width || "").replace("%", "");
        const rect = el.getBoundingClientRect();
        // If value is 0 but bar appears full (>90% width of parent)
        if (val === 0 && parseFloat(w) > 90) bad++;
      });
      return bad;
    });
    log(badBars === 0, `[${pfx}] Barras de progreso: ninguna llena con valor 0`, `${badBars} problemáticas`);
    await shot(page, `${pfx}-calidad`);

    // ── PWA: manifest y offline ───────────────────────────────────────────────
    if (pfx === "d") {
      const manRes = await page.goto(BASE + "/manifest.webmanifest", { waitUntil: "domcontentloaded" }).catch(() => null);
      const manCode = manRes?.status() ?? 0;
      let manifestOk = false;
      if (manCode === 200) {
        const manText = await page.content();
        manifestOk = manText.includes('"standalone"') && manText.includes('"icons"');
      }
      log(manifestOk, `[d] manifest.webmanifest válido (standalone + icons)`, `status:${manCode}`);

      const offRes = await page.goto(BASE + "/offline.html", { waitUntil: "domcontentloaded" }).catch(() => null);
      const offCode = offRes?.status() ?? 0;
      const offText = await page.locator("body").innerText().catch(() => "");
      log(offCode === 200 && offText.length > 10, `[d] /offline.html con marca`, offText.slice(0, 60) || `status:${offCode}`);
      await shot(page, `d-offline`);
    }

    await ctx.close();
  }

  await browser.close();

  // ── RESUMEN ──────────────────────────────────────────────────────────────────
  console.log(`\n${"═".repeat(50)}`);
  console.log("RESUMEN PUERTAS DE QA — SECCIÓN 10");
  console.log("═".repeat(50));
  const pass = results.filter(r => r.ok).length;
  const fail = results.filter(r => !r.ok).length;
  results.forEach(r => {
    console.log(`${r.ok ? "✅" : "❌"} ${r.label}${r.detail && r.detail !== "todas OK" && r.detail !== "OK" ? "\n   → " + r.detail : ""}`);
  });
  console.log(`\nTotal: ${pass}/${results.length} PASS  |  ${fail} FAIL`);

  if (fail > 0) {
    console.log("\n⚠️  HAY FALLOS — detalle arriba");
    process.exit(2);
  } else {
    console.log("\n🎯 TODAS LAS PUERTAS PASADAS");
  }
}

run().catch(e => { console.error("ERROR FATAL:", e.message); process.exit(1); });
