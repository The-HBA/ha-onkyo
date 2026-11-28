// Review sweep of the sidebar page: every area and sub-tab at 1280 and 390 px, in both layouts
// (tabs on top, side list), for three receivers (full, no THX and no Dirac, no setup settings),
// on and in standby. Writes a screenshot of each view and check.json, and fails when the page
// scrolls sideways or a control is cut off.
//
// Run from this folder: node review-panel.mjs <output folder> [quick]
// "quick" takes the full receiver only and dark theme at both widths.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { chromium } from "playwright";

import { startServer } from "./harness.mjs";

const out = path.resolve(process.argv[2] ?? "review-shots");
const quick = process.argv[3] === "quick";
await mkdir(out, { recursive: true });

const RECEIVERS = quick ? [["full", { model: "rz50" }]] : [["full", { model: "rz50" }], ["nothx", { model: "nr6100" }], ["noci", { model: "small" }]];
const POWERS = quick ? ["on"] : ["on", "standby"];
const PHONE_ONLY_ONE_NAV = true;
const WIDTHS = [[1280, 860, "desktop"], [1024, 800, "mid"], [390, 844, "phone"]];
const NAVS = ["tabs", "rail"];

const server = await startServer();
const browser = await chromium.launch();
const check = {};

async function open(width, height, nav, options) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: "dark", reducedMotion: "reduce" });
  await context.addInitScript((value) => localStorage.setItem("onkyo-nav", value), nav);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto(`${server.url}/panel.html?theme=dark`);
  await page.waitForFunction(() => window.panelReady);
  await page.evaluate((opts) => window.mountPanel(opts), { narrow: width < 870, ...options });
  await page.locator("onkyo-panel onkyo-remote-card .hname").waitFor();
  return { page, context, errors };
}

/** Sideways scrolling and cut-off controls, measured inside the panel's shadow root. */
const measure = (page, width) =>
  page.evaluate((w) => {
    const host = document.querySelector("onkyo-panel");
    const root = host.shadowRoot;
    const keep = ".atabs, .utabs, .rail, .eqbox, .glist, dialog";
    const clipped = [...root.querySelectorAll(".grp, .row .ct, .tile, .ilist, .md, .roomwrap, .eqlay, .remote, .stp, .seg, .sel, .txt, .rng, .room")]
      .filter((el) => el.getClientRects().length && !el.closest(keep))
      .filter((el) => el.getBoundingClientRect().right > w + 1 || el.getBoundingClientRect().left < -1)
      .map((el) => `${el.className || el.tagName}`);
    // A control wider than the row that holds it spills out of it.
    const spill = [...root.querySelectorAll(".row")]
      .filter((el) => el.getClientRects().length && !el.closest(keep))
      .filter((row) => [...row.children].some((child) => child.getBoundingClientRect().right > row.getBoundingClientRect().right + 1))
      .map((el) => el.innerText.split("\n")[0]);
    // A segmented control that wraps onto a second line makes its row taller than its neighbours.
    const wrapped = [...root.querySelectorAll(".seg")].filter((el) => el.getClientRects().length && el.getBoundingClientRect().height > 46).map((el) => el.innerText.replace(/\n/g, "/"));
    return { wrapped, hostScroll: host.scrollWidth, hostWidth: host.clientWidth, docScroll: document.documentElement.scrollWidth, clipped, spill };
  }, width);

let views = 0;
for (const [name, options] of RECEIVERS) {
  for (const power of POWERS) {
    for (const [width, height, size] of WIDTHS) {
      for (const nav of NAVS) {
        if (size === "phone" && nav === "rail" && !quick) continue; // a phone has the chips either way
        const { page, context, errors } = await open(width, height, nav, { ...options, power, otherReceiver: name === "full" && power === "on" });
        const areaKeys = await page.locator("onkyo-panel .rail [data-a=area]").evaluateAll((nodes) => nodes.map((n) => n.dataset.v));
        for (const area of areaKeys) {
          await page.locator(`onkyo-panel .rail [data-a=area][data-v="${area}"]`).evaluate((n) => n.click());
          await page.waitForTimeout(60);
          const tabs = await page.locator("onkyo-panel .utabs [data-a=tab]").evaluateAll((nodes) => nodes.map((n) => n.dataset.v));
          for (const tab of tabs.length ? tabs : [""]) {
            if (tab) await page.locator(`onkyo-panel .utabs [data-a=tab][data-v="${tab}"]`).evaluate((n) => n.click());
            // Wait for the settings of this view to arrive (no "Reading" placeholder left).
            await page.waitForFunction(() => !/Reading the (receiver|equalizer)/.test(document.querySelector("onkyo-panel").shadowRoot.textContent), null, { timeout: 4000 }).catch(() => {});
            await page.waitForTimeout(60);
            const file = `${name}-${power}-${size}-${nav}-${area}${tab ? `-${tab}` : ""}.png`;
            await page.screenshot({ path: path.join(out, file), fullPage: false });
            const m = await measure(page, width);
            const over = m.hostScroll > m.hostWidth + 1 || m.docScroll > width + 1 || m.clipped.length > 0 || m.spill.length > 0 || m.wrapped.length > 0;
            check[file] = { ...m, overflow: over, errors: errors.splice(0) };
            views += 1;
          }
        }
        await context.close();
      }
    }
  }
}
await browser.close();
await server.close();
await writeFile(path.join(out, "check.json"), JSON.stringify(check, null, 1));
const bad = Object.entries(check).filter(([, v]) => v.overflow || v.errors.length);
console.log(`${views} views;`, bad.length ? `problems: ${JSON.stringify(bad.slice(0, 12), null, 1)} (${bad.length} in all)` : "no overflow, no clipped control, no errors");
process.exitCode = bad.length ? 1 : 0;
