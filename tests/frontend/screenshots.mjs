// Screenshots of the card and the sidebar page from the fake hass, into ./shots/.
// Run from this folder: npm run screenshots.

import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

import { DESKTOP, openCard, openPanel, PHONE, SMALL_PHONE, startServer, TABLET } from "./harness.mjs";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "shots");
await mkdir(OUT, { recursive: true });
const server = await startServer();
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const tab = (page, label) => page.locator("onkyo-remote-card [role=tab]", { hasText: label }).click();

for (const theme of ["dark", "light"]) {
  let { page } = await openCard(browser, server.url, { theme, signal: theme === "dark" ? "atmos" : "pcm" });
  await shot(page, `card-main-${theme}`);
  await tab(page, "Modes");
  await shot(page, `card-modes-${theme}`);
  await page.close();
}

for (const [theme, signal] of [["dark", "atmos"], ["light", "pcm"]]) {
  const { page } = await openCard(browser, server.url, { theme, signal });
  await tab(page, "Remote");
  await shot(page, `card-remote-${theme}`);
  await tab(page, "Playing");
  await shot(page, `card-playing-${theme}`);
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "dark", power: "standby" });
  await tab(page, "Playing");
  await shot(page, "card-playing-standby");
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "dark", viewport: SMALL_PHONE, signal: "dtsx" });
  await tab(page, "Playing");
  await shot(page, "card-playing-360");
  await tab(page, "Remote");
  await shot(page, "card-remote-360");
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "dark", model: "small", signal: "pcm" });
  await tab(page, "Playing");
  await shot(page, "card-playing-small-model");
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "light", viewport: TABLET, wide: true });
  await tab(page, "Remote");
  await shot(page, "card-remote-tablet");
  await tab(page, "Playing");
  await shot(page, "card-playing-tablet");
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "dark" });
  await tab(page, "Zones");
  await shot(page, "card-zones-off");
  await page.locator("onkyo-remote-card .zhead").nth(1).click();
  await page.waitForTimeout(150);
  await shot(page, "card-zones-zone3-refused");
  await page.evaluate(() => {
    window.hass.rx.zones.zone2.power = "on";
    window.hass.rx.zones.zone2.volume = true;
    window.hass.set({});
  });
  await shot(page, "card-zones-zone2-on");
  await page.close();
}

{
  const { page } = await openCard(browser, server.url, { theme: "light", viewport: SMALL_PHONE });
  await page.evaluate(() => {
    window.hass.rx.zones.zone2.power = "on";
    window.hass.rx.zones.zone2.volume = true;
    window.hass.rx.zones.zone3.power = "on";
    window.hass.set({});
  });
  await tab(page, "Zones");
  await shot(page, "card-zones-360-both-on");
  await page.close();
}

let { page } = await openCard(browser, server.url, { theme: "dark", power: "standby" });
await shot(page, "card-main-standby");
await page.close();

({ page } = await openCard(browser, server.url, { theme: "dark", model: "small", signal: "pcm" }));
await shot(page, "card-main-small-model");
await page.locator("onkyo-remote-card .vread").click();
await shot(page, "card-main-small-model-percent");
await page.close();

({ page } = await openCard(browser, server.url, { theme: "dark" }));
await page.locator("onkyo-remote-card .tbtn").click();
await page.locator("onkyo-remote-card dialog.sheet").waitFor();
await shot(page, "card-rename-inputs");
await page.close();

({ page } = await openCard(browser, server.url, { theme: "dark", signal: "pcm" }));
await tab(page, "Modes");
await page.locator("onkyo-remote-card .tbtn").click();
await page.locator("onkyo-remote-card dialog.sheet").waitFor();
await shot(page, "card-rename-modes");
await page.close();

({ page } = await openCard(browser, server.url, { theme: "light", viewport: TABLET, wide: true }));
await shot(page, "card-main-tablet");
await page.close();

// The sidebar page: each area on a desktop in dark, the light theme, and a phone.
const area = async (page, key, tab) => {
  await page.locator(`onkyo-panel .rail [data-a=area][data-v=${key}]`).evaluate((node) => node.click());
  if (tab) await page.locator(`onkyo-panel .utabs [data-a=tab][data-v=${tab}]`).click();
  await page.waitForFunction(() => !/Reading the/.test(document.querySelector("onkyo-panel").shadowRoot.textContent));
  await page.waitForTimeout(150);
};
({ page } = await openPanel(browser, server.url, { theme: "dark", viewport: { ...DESKTOP, height: 1000 } }));
await page.waitForTimeout(400);
await shot(page, "panel-desktop");
await area(page, "speakers", "room");
await shot(page, "panel-room");
await area(page, "sound", "eq");
await shot(page, "panel-eq");
await area(page, "inputs", "inputs");
await page.locator("onkyo-panel .ilist button").nth(3).click();
await shot(page, "panel-inputs");
await area(page, "inputs", "modes");
await page.locator("onkyo-panel .grp.modes .gh").nth(1).click();
await shot(page, "panel-modes");
await area(page, "system", "volume");
await shot(page, "panel-volume");
await page.close();

({ page } = await openPanel(browser, server.url, { theme: "light", viewport: { ...DESKTOP, height: 1000 } }));
await area(page, "video", "tv");
await shot(page, "panel-video-light");
await page.close();

({ page } = await openPanel(browser, server.url, { theme: "dark", viewport: { ...PHONE, height: 1500 } }));
await page.waitForTimeout(400);
await shot(page, "panel-phone");
await area(page, "speakers", "room");
await shot(page, "panel-phone-room");
await page.close();

await browser.close();
await server.close();
console.log(`Screenshots in ${OUT}`);
