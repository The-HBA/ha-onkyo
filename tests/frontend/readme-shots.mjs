// The README and docs screenshots, from the fake hass, straight into docs/images/.
// Run from this folder: node readme-shots.mjs
// Phone shots of the card at 2x. Sidebar page shots are cropped to the page itself: no
// Home Assistant sidebar strip on the left, no empty space under the content.

import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

import { DESKTOP, openCard, openPanel, PHONE, startServer } from "./harness.mjs";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/images");
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const server = await startServer();
const browser = await chromium.launch();
const SCALE = 2;
const tab = (page, label) => page.locator("onkyo-remote-card [role=tab]", { hasText: label }).click();
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

/** Screenshot the sidebar page without the sidebar strip, down to the end of its content. */
async function panelShot(page, name, maxHeight = Infinity) {
  const box = await page.evaluate((limit) => {
    const main = document.getElementById("main").getBoundingClientRect();
    let bottom = 0;
    const walk = (root) => {
      for (const el of root.querySelectorAll("*")) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.childElementCount) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.height && getComputedStyle(el).visibility !== "hidden") bottom = Math.max(bottom, r.bottom);
      }
    };
    walk(document.querySelector("onkyo-panel").shadowRoot);
    return { x: main.left, y: 0, width: main.width, height: Math.min(window.innerHeight, limit, Math.ceil(bottom) + 28) };
  }, maxHeight);
  await page.screenshot({ path: path.join(OUT, `${name}.png`), clip: box });
}

/** Open an area and sub-tab of the sidebar page and wait for its settings. */
async function area(page, key, sub) {
  await page.locator(`onkyo-panel .rail [data-a=area][data-v=${key}]`).evaluate((node) => node.click());
  if (sub) await page.locator(`onkyo-panel .utabs [data-a=tab][data-v=${sub}]`).click();
  await page.waitForFunction(() => !/Reading the/.test(document.querySelector("onkyo-panel").shadowRoot.textContent));
  await page.waitForTimeout(200);
}

// ----- The card on a phone ---------------------------------------------------------------

for (const theme of ["dark", "light"]) {
  const { page } = await openCard(browser, server.url, { theme, signal: "atmos", deviceScaleFactor: SCALE });
  await shot(page, `card-main-${theme}`);
  if (theme === "dark") {
    for (const [label, name] of [["Modes", "modes"], ["Remote", "remote"], ["Playing", "playing"]]) {
      await tab(page, label);
      await shot(page, `card-${name}-dark`);
    }
    await page.evaluate(() => {
      window.hass.rx.zones.zone2.power = "on";
      window.hass.rx.zones.zone2.volume = true;
      window.hass.set({});
    });
    await tab(page, "Zones");
    await page.waitForTimeout(150);
    await shot(page, "card-zones-dark");
  }
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "dark", deviceScaleFactor: SCALE });
  await page.locator("onkyo-remote-card .tbtn").click();
  await page.locator("onkyo-remote-card dialog.sheet").waitFor();
  await page.waitForTimeout(150);
  await shot(page, "card-rename-inputs");
  await page.close();
}

// ----- The sidebar page on a desktop -----------------------------------------------------

{
  const { page } = await openPanel(browser, server.url, { theme: "dark", viewport: { ...DESKTOP, height: 1400 }, deviceScaleFactor: SCALE });
  await page.waitForTimeout(400);
  await panelShot(page, "panel-remote");

  await area(page, "speakers", "room");
  await panelShot(page, "panel-room-levels");
  await page.locator("onkyo-panel [data-a=show][data-v=sdc]").click();
  await page.waitForTimeout(150);
  await panelShot(page, "panel-room-distances");
  await area(page, "speakers", "xover");
  await panelShot(page, "panel-crossover");

  // A gentle cinema curve on preset 1 (values in half dB), and preset 1 in use.
  await page.evaluate(async () => {
    const curves = {
      FRT: { B1: "+06", B2: "+04", B3: "+02", B6: "-02", B7: "-03", B8: "-02", BD: "+02", BE: "+04", BF: "+03" },
      SUR: { B2: "+02", B5: "-02", B6: "-03", B7: "-02", BC: "+02", BD: "+03" },
      SWF: { B1: "+04", B2: "+02", B4: "-03" },
    };
    for (const [CH, changes] of Object.entries(curves)) {
      await window.hass.callWS({ type: "onkyo_eiscp/ci_set", code: "EQC", key: { PS: "001", CH }, changes });
    }
    window.hass.rx.selects.equalizer = "preset_1";
    window.hass.set({});
  });
  await area(page, "sound", "eq");
  await panelShot(page, "panel-eq");
  await area(page, "sound", "tone");
  await panelShot(page, "panel-sound");

  await area(page, "inputs", "inputs");
  await page.locator("onkyo-panel .ilist button").nth(3).click();
  await page.waitForTimeout(150);
  await panelShot(page, "panel-inputs", 935); // ends after the Jacks group
  await area(page, "inputs", "modes");
  await page.locator("onkyo-panel .grp.modes .gh").nth(1).click();
  await page.waitForTimeout(150);
  await panelShot(page, "panel-modes");
  await area(page, "zones");
  await panelShot(page, "panel-zones");
  await area(page, "system", "volume");
  await panelShot(page, "panel-volume");
  await page.close();
}

{
  const { page } = await openPanel(browser, server.url, { theme: "light", viewport: { ...DESKTOP, height: 1400 }, deviceScaleFactor: SCALE });
  await area(page, "video", "tv");
  await panelShot(page, "panel-video-light");
  await page.close();
}

{
  const { page } = await openPanel(browser, server.url, { theme: "dark", viewport: { ...PHONE, height: 1500 }, deviceScaleFactor: SCALE });
  await area(page, "speakers", "room");
  await panelShot(page, "panel-phone-room");
  await page.close();
}

await browser.close();
await server.close();
console.log(`Screenshots in ${OUT}`);
