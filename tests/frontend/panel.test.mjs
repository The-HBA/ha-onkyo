// Browser tests of the sidebar page (onkyo-panel) with a fake hass that plays the receiver.

import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { DESKTOP, openPanel, PHONE, startServer } from "./harness.mjs";

let browser;
let server;

before(async () => {
  server = await startServer();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function using(options, body) {
  const { page, errors } = await openPanel(browser, server.url, options);
  try {
    await body(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

const P = "onkyo-panel";
const calls = (page) => page.evaluate(() => window.hass.calls);
const ciWrites = (page) => page.evaluate(() => window.hass.ciWrites);
const wsCalls = (page, type) => page.evaluate((t) => window.hass.wsCalls.filter((m) => m.type === t), type);
const areas = (page) => page.locator(`${P} .rail .t`).allInnerTexts();
const subTabs = (page) => page.locator(`${P} .utabs [role=tab]`).allInnerTexts();
const go = async (page, area, tab) => {
  await page.locator(`${P} .rail [data-a=area][data-v=${area}]`).evaluate((n) => n.click());
  if (tab) await page.locator(`${P} .utabs [data-a=tab][data-v=${tab}]`).click();
};
const row = (page, label) => page.locator(`${P} .row`).filter({ has: page.locator(".lb .t", { hasText: new RegExp(`^${label}\\??$`) }) });
const titlesOf = async (page) => (await page.locator(`${P} .grp .gt`).allInnerTexts()).map((text) => text.replace(/\s*\?$/, ""));
const spk = (page, id) => page.locator(`${P} .room .spk[data-v="${id}"]`);
const settled = (page) => page.waitForFunction(() => !/Reading the/.test(document.querySelector("onkyo-panel").shadowRoot.textContent));

describe("frame and areas", () => {
  test("the toolbar, the areas and the remote card of a full receiver", () =>
    using({}, async (page) => {
      assert.equal(await page.locator(`${P} h1`).innerText(), "Onkyo");
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.querySelectorAll(".rail .t").length >= 7);
      assert.deepEqual(await areas(page), ["Remote", "Sound", "Speakers", "Inputs", "Video and HDMI", "Zones", "System"]);
      assert.equal(await page.locator(`${P} onkyo-remote-card .hname`).innerText(), "Onkyo TX-RZ50");
      assert.match(await page.locator(`${P} .stat`).innerText(), /On .* Streaming .* 41 °C/);
      // One receiver: no selector.
      assert.equal(await page.locator(`${P} .rx`).count(), 0);
    }));

  test("every area has its sub-tabs, in order", () =>
    using({}, async (page) => {
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.querySelectorAll(".rail .t").length >= 7);
      const expected = {
        sound: ["Tone and options", "Equalizer", "Audio formats"],
        speakers: ["Room", "Crossover", "Layout"],
        inputs: ["Inputs", "Listening modes"],
        video: ["TV out", "HDMI control"],
        zones: ["Zones", "Options"],
        system: ["Volume", "Power", "Bluetooth", "Display and lock"],
      };
      for (const [area, tabs] of Object.entries(expected)) {
        await go(page, area);
        assert.deepEqual(await subTabs(page), tabs, area);
      }
    }));

  test("a model without Dirac, THX and a third zone shows only what it has (RULES.md 4)", () =>
    using({ model: "nr6100" }, async (page) => {
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.querySelectorAll(".rail .t").length >= 7);
      await go(page, "speakers", "room");
      await page.locator(`${P} .room`).waitFor();
      assert.equal(await page.locator(`${P} [data-a=mm]`).count(), 0, "no Dirac slot picker");
      await go(page, "inputs", "modes");
      assert.equal(await page.locator(`${P} .grp.modes .gt`, { hasText: "THX" }).count(), 0);
      await go(page, "zones", "zones");
      await settled(page);
      assert.deepEqual(await titlesOf(page), ["Zone 2"]);
      await go(page, "sound", "formats");
      await settled(page);
      assert.equal(await page.locator(`${P} .grp .gt`, { hasText: "THX" }).count(), 0);
    }));

  test("a receiver that does not answer setup commands shows sound, inputs and system only", () =>
    using({ model: "small" }, async (page) => {
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.textContent.includes("does not report its setup"), null, { timeout: 5000 }).catch(() => {});
      await go(page, "sound");
      assert.match(await page.locator(`${P} .note.warn`).innerText(), /does not report its setup settings/);
      assert.deepEqual(await areas(page), ["Remote", "Sound", "Inputs", "System"]);
      assert.deepEqual(await subTabs(page), ["Tone and options"]);
      await go(page, "system");
      assert.deepEqual(await subTabs(page), ["Volume", "Display and lock"]);
      assert.deepEqual(await titlesOf(page), ["Volume limits"]);
      await go(page, "system", "display");
      assert.deepEqual(await titlesOf(page), ["Display"]);
    }));

  test("two receivers: a selector shows; one receiver: none", () =>
    using({ otherReceiver: true }, async (page) => {
      await page.locator(`${P} .rx`).click();
      assert.equal(await page.locator(`${P} .pmenu [role=menuitem]`).count(), 2);
    }));

  test("areas as tabs on top by default; the side list is a per-browser choice", () =>
    using({}, async (page) => {
      assert.equal(await page.locator(`${P} .atabs`).count(), 1);
      await page.locator(`${P} [aria-label='Page layout']`).click();
      await page.locator(`${P} [role=menuitemradio]`, { hasText: "In a side list" }).click();
      assert.equal(await page.locator(`${P} .atabs`).count(), 0);
      assert.equal(await page.evaluate(() => localStorage.getItem("onkyo-nav")), "rail");
      assert.match(await page.locator(`${P} .rail .s`).first().innerText(), /Remote and status/);
    }));

  test("the phone shows chips and underline sub-tabs, and the menu button opens Home Assistant's sidebar", () =>
    using({ viewport: PHONE }, async (page) => {
      await page.locator(`${P} .tb .menu`).click();
      assert.equal(await page.evaluate(() => window.menuToggles), 1);
      assert.equal(await page.locator(`${P} .atabs`).count(), 0);
      await go(page, "sound");
      assert.equal(await page.locator(`${P} .utabs`).count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      // The layout choice is for desktops only.
      assert.equal(await page.locator(`${P} [aria-label='Page layout']`).isVisible(), false);
    }));

  test("a part that fails to load shows a message with Reload, not a blank page", async () => {
    const page = await browser.newPage({ viewport: DESKTOP });
    try {
      await page.route("**/panel/style.js*", (route) => route.abort());
      await page.goto(`${server.url}/panel.html`);
      await page.waitForFunction(() => window.panelReady);
      await page.evaluate(() => window.mountPanel({}));
      await page.waitForFunction(() => document.querySelector("onkyo-panel")?.shadowRoot?.textContent?.includes("could not load"), null, { timeout: 5000 });
      assert.equal(await page.locator(`${P} button`, { hasText: "Reload" }).count(), 1);
    } finally {
      await page.close();
    }
  });

  test("standby: a note on each area, sound groups dimmed, setup values still shown", () =>
    using({ power: "standby" }, async (page) => {
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.querySelectorAll(".rail .t").length >= 7);
      assert.match(await page.locator(`${P} .stat`).innerText(), /Standby/);
      await go(page, "sound", "tone");
      assert.match(await page.locator(`${P} .note.warn`).innerText(), /standby/);
      assert.ok((await page.locator(`${P} .grp.dim`).count()) >= 1);
      await go(page, "video", "tv");
      await page.locator(`${P} .seg`).first().waitFor();
      assert.equal(await page.locator(`${P} .grp.dim`).count(), 0);
    }));
});

describe("remote and status", () => {
  test("tone and levels beside the card; a stepper sets a number", () =>
    using({}, async (page) => {
      await page.locator(`${P} [aria-label='Bass up']`).click();
      assert.deepEqual((await calls(page))[0], { domain: "number", service: "set_value", data: { entity_id: "number.onkyo_tx_rz50_bass", value: -1 } });
      assert.equal(await page.locator(`${P} [data-value='number.bass']`).innerText(), "−1 dB");
    }));

  test("holding a stepper counts from the last value sent", () =>
    using({}, async (page) => {
      await page.evaluate(() => {
        window.hass.callService = async (d, s, data) => {
          window.hass.calls.push({ d, s, data });
          await new Promise((r) => setTimeout(r, 400));
        };
      });
      const up = page.locator(`${P} [aria-label='Bass up']`);
      const box = await up.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(900);
      await page.mouse.up();
      const values = (await calls(page)).map((c) => c.data.value);
      assert.ok(values.length >= 3, `${values}`);
      assert.deepEqual(values, [...values].sort((a, b) => a - b));
      assert.equal(new Set(values).size, values.length, `repeats: ${values}`);
    }));

  test("the status tiles: temperature in two units with a history, now, receiver and setup", () =>
    using({}, async (page) => {
      const tiles = page.locator(`${P} .tile`);
      await tiles.first().waitFor();
      const text = await page.locator(`${P} .tiles`).innerText();
      assert.match(text, /41 °C/);
      assert.match(text, /106 °F/);
      assert.match(text, /Last 24 hours/);
      assert.match(text, /Onkyo TX-RZ50/);
      assert.match(text, /192\.168\.1\.50/);
      await page.waitForFunction(() => /Slot 3 in use/.test(document.querySelector("onkyo-panel").shadowRoot.querySelector(".tiles").textContent));
      assert.match(await page.locator(`${P} .tiles`).innerText(), /6\.1 \(no center\)/);
      // 42 fields the manual does not explain are counted, not shown.
      assert.match(await page.locator(`${P} .tile`, { hasText: "Setup" }).innerText(), /Settings not shown\s*\?\s*42/);
    }));

  test("the address is for administrators only", () =>
    using({ admin: false }, async (page) => {
      await page.locator(`${P} .tiles`).waitFor();
      assert.doesNotMatch(await page.locator(`${P} .tiles`).innerText(), /192\.168\.1\.50/);
    }));

  test("the \"?\" next to a setting explains it in plain words", () =>
    using({}, async (page) => {
      await page.locator(`${P} .row`, { hasText: "Bass" }).locator(".hq").click();
      assert.match(await page.locator(`${P} .pop`).innerText(), /Raises or lowers the low frequencies/);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(`${P} .pop`).isVisible(), false);
    }));
});

describe("sound", () => {
  test("a select and a switch call their services", () =>
    using({}, async (page) => {
      await go(page, "sound", "tone");
      await row(page, "Late night").locator("button", { hasText: "Low" }).click();
      await row(page, "Cinema filter").locator("[role=switch]").click();
      const done = (await calls(page)).map((c) => `${c.domain}.${c.service}`);
      assert.deepEqual(done, ["select.select_option", "switch.turn_on"]);
    }));

  test("the equalizer: 15 bands, 0.5 dB, at most 9 away from zero", () =>
    using({}, async (page) => {
      await go(page, "sound", "eq");
      await page.locator(`${P} .geq input`).first().waitFor();
      assert.equal(await page.locator(`${P} .geq input`).count(), 15);
      assert.match(await page.locator(`${P} .eqtop .chip`).innerText(), /0 of 9 bands used/);
      for (let i = 0; i < 9; i++) {
        await page.locator(`${P} .geq input`).nth(i).fill("1.5");
        await page.waitForFunction((n) => window.hass.ciWrites.length === n, i + 1);
      }
      assert.deepEqual((await ciWrites(page))[0], { code: "EQC", key: { PS: "001", CH: "FRT" }, changes: { B1: "+03" } });
      await page.locator(`${P} .geq input`).nth(9).fill("1");
      await page.waitForFunction(() => window.toasts.length === 1);
      assert.equal((await ciWrites(page)).length, 9);
      assert.match(await page.locator(`${P} .eqtop .chip`).innerText(), /9 of 9 bands used/);
      await page.locator(`${P} .eqtop .btn`, { hasText: "Flat" }).click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 10);
      assert.match(await page.locator(`${P} .eqtop .chip`).innerText(), /0 of 9 bands used/);
    }));

  test("the subwoofer group has five bands", () =>
    using({}, async (page) => {
      await go(page, "sound", "eq");
      await page.locator(`${P} .glist button`, { hasText: "Subwoofer" }).click();
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.querySelectorAll(".geq input").length === 5);
    }));

  test("audio formats: THX only where the model has THX modes", () =>
    using({}, async (page) => {
      await go(page, "sound", "formats");
      await settled(page);
      const titles = await titlesOf(page);
      assert.deepEqual(titles, ["Stereo, mono and Dolby", "DTS and IMAX", "THX"]);
      await row(page, "DTS auto surround").locator("[role=switch]").click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.deepEqual((await ciWrites(page))[0], { code: "DTC", key: {}, changes: { AS: "000" } });
    }));
});

describe("speakers", () => {
  test("the room shows the speakers present; levels are 0.5 dB per unit", () =>
    using({}, async (page) => {
      await go(page, "speakers", "room");
      await page.locator(`${P} .room .spk`).first().waitFor();
      const spks = await page.locator(`${P} .room .spk text:not(.val)`).allTextContents();
      assert.deepEqual(spks.sort(), ["FL", "FR", "SBL", "SBR", "SL", "SR", "SW"]);
      // Slot 3 is in use; SW -10 units is -5.0 dB (not -1.0).
      const val = spk(page, "SW").locator(".val");
      assert.equal(await val.textContent(), "−5.0 dB");
      await page.locator(`${P} [data-a=mm][data-v=MM1]`).click();
      assert.equal(await val.textContent(), "−15.0 dB");
    }));

  test("a level change is kept for Restore; Keep forgets it", () =>
    using({}, async (page) => {
      await go(page, "speakers", "room");
      await page.locator(`${P} .room .spk`).first().waitFor();
      await spk(page, "SW").locator("circle").click();
      await page.locator(`${P} [aria-label='Subwoofer level up']`).click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.deepEqual((await ciWrites(page))[0], { code: "LCC", key: { MM: "MM3" }, changes: { SW: "-09" } });
      assert.match(await page.locator(`${P} .note.warn`).innerText(), /1 calibration value changed on Slot 3/);
      await page.locator(`${P} .note .btn`, { hasText: "Restore" }).click();
      await page.waitForFunction(() => !document.querySelector("onkyo-panel").shadowRoot.querySelector(".note.warn"));
      assert.equal(await page.locator(`${P} .room .spk`).filter({ hasText: "SW" }).locator(".val").textContent(), "−5.0 dB");
      await page.locator(`${P} [aria-label='Subwoofer level down']`).click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 2);
      await page.locator(`${P} .note .btn`, { hasText: "Keep" }).click();
      await page.waitForFunction(() => !document.querySelector("onkyo-panel").shadowRoot.querySelector(".note.warn"));
      assert.equal(await page.locator(`${P} .room .spk`).filter({ hasText: "SW" }).locator(".val").textContent(), "−5.5 dB");
    }));

  test("a distance is read only until its unit is confirmed", () =>
    using({}, async (page) => {
      await go(page, "speakers", "room");
      await page.locator(`${P} .room .spk`).first().waitFor();
      await page.locator(`${P} [data-a=show][data-v=sdc]`).click();
      await spk(page, "SL").locator("circle").click();
      const distance = row(page, "Distance");
      assert.match(await distance.innerText(), /To be confirmed on the receiver/);
      assert.equal(await distance.locator("button, input, select").count(), 1, "only the help button");
      assert.deepEqual(await ciWrites(page), []);
    }));

  test("crossover: a set, one select per group and the low pass of LFE", () =>
    using({}, async (page) => {
      await go(page, "speakers", "xover");
      await row(page, "Front").locator("select").waitFor();
      assert.equal(await row(page, "Front").locator("select").inputValue(), "070");
      await row(page, "Front").locator("select").selectOption("080");
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.deepEqual((await ciWrites(page))[0], { code: "COC", key: { MM: "MM3", XM: "IND" }, changes: { FR: "080" } });
      assert.equal(await row(page, "Center").count(), 0, "no center speaker, no center crossover");
    }));

  test("layout is read only; the speaker virtualizer is a switch", () =>
    using({}, async (page) => {
      await go(page, "speakers", "layout");
      await row(page, "Speaker channels").waitFor();
      assert.match(await row(page, "Speaker channels").innerText(), /6\.1/);
      assert.match(await row(page, "Impedance").innerText(), /6 ohms or more/);
      // Only the speaker virtualizer can be changed; the layout rows are plain text.
      assert.equal(await page.locator(`${P} .grp`, { hasText: "Speaker layout" }).locator("[role=switch], select, input").count(), 1);
    }));
});

describe("inputs and listening modes", () => {
  test("the list shows names, the back-panel name and the jacks; an input opens its own page", () =>
    using({}, async (page) => {
      await go(page, "inputs", "inputs");
      const list = page.locator(`${P} .ilist`);
      await list.waitFor();
      await page.waitForFunction(() => document.querySelector("onkyo-panel").shadowRoot.querySelector(".ilist .js")?.textContent.includes("HDMI"));
      const first = list.locator("button").first();
      assert.match(await first.innerText(), /Movie/);
      assert.match(await first.innerText(), /BD\/DVD/);
      assert.match(await first.innerText(), /HDMI 1 · Coaxial 1 · Analog 1/);
      await list.locator("button", { hasText: "AUX" }).click();
      assert.match(await page.locator(`${P} .idet .dh`).innerText(), /AUX/);
      assert.match(await page.locator(`${P} .ilist button[aria-current=true]`).innerText(), /AUX/);
      assert.match(await page.locator(`${P} .idet`).innerText(), /Front panel HDMI/);
    }));

  test("renaming in Home Assistant keeps the receiver's name visible", () =>
    using({}, async (page) => {
      await go(page, "inputs", "inputs");
      await page.locator(`${P} .ilist`).waitFor();
      await page.locator(`${P} .ilist button`, { hasText: "AUX" }).click();
      const field = row(page, "Name in Home Assistant").locator("input");
      await field.fill("Telly");
      await field.blur();
      await page.waitForFunction(() => window.hass.wsCalls.some((m) => m.type === "onkyo_eiscp/set_names"));
      const [call] = await wsCalls(page, "onkyo_eiscp/set_names");
      assert.equal(call.kind, "inputs");
      assert.deepEqual(call.names["03"], { name: "Telly", hidden: false });
      await page.waitForFunction(() => /On the receiver: AUX/.test(document.querySelector("onkyo-panel").shadowRoot.querySelector(".ilist").textContent));
      assert.match(await page.locator(`${P} .ilist button`, { hasText: "Telly" }).innerText(), /Telly/);
    }));

  test("per-input settings write the configuration; Dirac Live is read only", () =>
    using({}, async (page) => {
      await go(page, "inputs", "inputs");
      await page.locator(`${P} .ilist`).waitFor();
      await page.locator(`${P} .ilist button`, { hasText: "Streaming" }).click();
      await row(page, "Skip").locator("[role=switch]").waitFor();
      await row(page, "Skip").locator("[role=switch]").click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.deepEqual((await ciWrites(page))[0], { code: "ISC", key: {}, changes: { ST: "001" } });
      assert.match(await row(page, "Dirac Live").innerText(), /Slot 3/);
      assert.equal(await row(page, "Dirac Live").locator("select, [role=switch]").count(), 0);
      await row(page, "Digital filter").locator("button", { hasText: "Sharp" }).click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 2);
      assert.deepEqual((await ciWrites(page))[1], { code: "AKC", key: { SL: "STB" }, changes: { DF: "001" } });
    }));

  test("an input where Dirac Live is 000 reads Off, not Not set", () =>
    using({}, async (page) => {
      await go(page, "inputs", "inputs");
      await page.locator(`${P} .ilist`).waitFor();
      await page.locator(`${P} .ilist button`, { hasText: "PS5" }).click();
      await row(page, "Dirac Live").waitFor();
      const text = await row(page, "Dirac Live").innerText();
      assert.match(text, /Off/);
      assert.doesNotMatch(text, /Not set/);
    }));

  test("on a phone the input page replaces the list, with a way back", () =>
    using({ viewport: PHONE }, async (page) => {
      await go(page, "inputs", "inputs");
      await page.locator(`${P} .ilist`).waitFor();
      await page.locator(`${P} .ilist button`).first().click();
      assert.equal(await page.locator(`${P} .ilist`).count(), 0);
      await page.locator(`${P} .back`).click();
      assert.equal(await page.locator(`${P} .ilist`).count(), 1);
    }));

  test("listening mode groups are folded; renaming shows the receiver's name as a badge", () =>
    using({}, async (page) => {
      await go(page, "inputs", "modes");
      await page.locator(`${P} .grp.modes`).first().waitFor();
      assert.equal(await page.locator(`${P} .grp.modes.open`).count(), 0);
      assert.match(await page.locator(`${P} .grp.modes`, { hasText: "Stereo" }).first().locator(".gh").innerText(), /6 modes/);
      await page.locator(`${P} .grp.modes`, { hasText: "Surround" }).first().locator(".gh").click();
      const name = page.locator(`${P} input[data-a=modename][data-v="82"]`);
      await name.fill("Neural");
      await name.blur();
      await page.waitForFunction(() => window.hass.wsCalls.some((m) => m.type === "onkyo_eiscp/set_names"));
      const [call] = await wsCalls(page, "onkyo_eiscp/set_names");
      assert.equal(call.kind, "modes");
      assert.equal(call.names["82"].name, "Neural");
      await page.waitForFunction(() => /DTS Neural:X/.test(document.querySelector("onkyo-panel").shadowRoot.querySelector(".grp.modes.open .orig")?.textContent ?? ""));
    }));
});

describe("video, zones and system", () => {
  test("TV out and HDMI control write their fields", () =>
    using({}, async (page) => {
      await go(page, "video", "tv");
      await row(page, "HDMI out").getByRole("button", { name: "Sub", exact: true }).click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.equal((await ciWrites(page))[0].code, "TOC");
      assert.deepEqual((await ciWrites(page))[0].changes, { HO: "002" });
      await go(page, "video", "hdmi");
      await row(page, "ARC / eARC").locator("[role=switch]").click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 2);
      assert.deepEqual((await ciWrites(page))[1], { code: "HDC", key: {}, changes: { AR: "001" } });
    }));

  test("a zone's volume percent uses the zone's own limit", () =>
    using({}, async (page) => {
      await go(page, "zones", "zones");
      const max = page.locator(`${P} .grp`, { hasText: "Zone 2" }).locator(".row", { hasText: "Maximum volume" });
      await max.getByRole("button", { name: "Limit", exact: true }).click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.deepEqual((await ciWrites(page))[0], { code: "MZC", key: { ZN: "002" }, changes: { MV: "080" } });
      // This zone has no dB scale: its own units; 80 of its own 80 is 100 %.
      assert.match(await max.locator("output").innerText(), /80 \/ 80 . 100 %/);
    }));

  test("volume: the receiver's own maximum and power-on volume show dB and percent; display REL is dB", () =>
    using({}, async (page) => {
      await go(page, "system", "volume");
      await row(page, "Receiver maximum volume").waitFor();
      assert.match(await row(page, "Receiver maximum volume").innerText(), /−5\.0 dB · 94 %/);
      assert.match(await row(page, "Power-on volume").innerText(), /−20\.0 dB · 76 %/);
      assert.equal(await row(page, "Volume display").locator("button[aria-pressed=true]").innerText(), "dB");
      assert.deepEqual(await page.locator(`${P} .grp .hq`).count() > 0, true);
    }));

  test("the Home Assistant volume limit and the restore option are written as integration options", () =>
    using({}, async (page) => {
      await go(page, "system", "volume");
      const slider = row(page, "Home Assistant volume limit").locator("input[type=range]");
      await slider.waitFor();
      await slider.fill("100");
      await page.waitForFunction(() => window.hass.wsOptions.length === 1);
      assert.deepEqual(await page.evaluate(() => window.hass.wsOptions[0].max_volume), 100);
      await row(page, "Put volume back after power-on").locator("[role=switch]").click();
      await page.waitForFunction(() => window.hass.wsOptions.length === 2);
      assert.equal(await page.evaluate(() => window.hass.wsOptions[1].restore_volume), false);
      assert.match(await row(page, "Home Assistant volume limit").locator("output").innerText(), /100 %/);
    }));

  test("power, Bluetooth, display and lock", () =>
    using({}, async (page) => {
      await go(page, "system", "power");
      await row(page, "Auto standby").locator("[role=switch]").click();
      await page.waitForFunction(() => window.hass.ciWrites.length === 1);
      assert.deepEqual((await ciWrites(page))[0], { code: "APC", key: {}, changes: { AP: "001" } });
      assert.match(await row(page, "Network standby").innerText(), /On/);
      await go(page, "system", "bt");
      await row(page, "Bluetooth transmitter").waitFor();
      assert.equal(await row(page, "aptX HD").count(), 0, "only while the transmitter is on");
      await go(page, "system", "display");
      await row(page, "Dimmer").locator("button", { hasText: "Dim" }).first().click();
      assert.equal((await calls(page)).at(-1).service, "select_option");
      assert.match(await row(page, "Setup lock").innerText(), /Unlocked/);
    }));

  test("a non administrator reads the settings but cannot change them", () =>
    using({ admin: false }, async (page) => {
      await go(page, "video", "tv");
      await page.locator(`${P} .seg button`).first().waitFor();
      assert.match(await page.locator(`${P} .note`).first().innerText(), /Only an administrator/);
      assert.equal(await page.locator(`${P} .seg button:not([disabled])`).count(), 0);
    }));

  test("a refused value shows a message and the receiver's value", () =>
    using({}, async (page) => {
      await go(page, "video", "tv");
      await page.locator(`${P} .seg button`).first().waitFor();
      await page.evaluate(() => {
        const call = window.hass.callWS;
        window.hass.callWS = async (m) => {
          if (m.type === "onkyo_eiscp/ci_set") throw Object.assign(new Error("The receiver ignored the new value"), { code: "ci_not_applied" });
          return call(m);
        };
        window.panel.hass = { ...window.hass };
      });
      await row(page, "Upscaling").locator("button", { hasText: "Auto" }).click();
      await page.waitForFunction(() => window.toasts.length === 1);
      await page.waitForFunction(() => [...document.querySelector("onkyo-panel").shadowRoot.querySelectorAll(".row")].some((r) => r.textContent.startsWith("Upscaling") && r.querySelector("[aria-pressed=true]")?.textContent === "Off"));
    }));
});

describe("card grids", () => {
  test("TV out: rows line up in columns and no segmented control wraps", () =>
    using({}, async (page) => {
      await go(page, "video", "tv");
      await row(page, "Screen saver").waitFor();
      assert.equal(await row(page, "Screen saver").locator("select").count(), 1, "four long choices are a dropdown");
      const heights = await page.locator(`${P} .grp.two .gb > .row`).evaluateAll((rows) => rows.map((r) => Math.round(r.getBoundingClientRect().height)));
      assert.ok(Math.max(...heights) - Math.min(...heights) <= 6, `row heights ${heights}`);
    }));

  test("cards stack full width, so nothing leaves a hole, and separators stay inside the card", () =>
    using({}, async (page) => {
      await go(page, "sound", "formats");
      await settled(page);
      const result = await page.evaluate(() => {
        const root = document.querySelector("onkyo-panel").shadowRoot;
        const cards = [...root.querySelectorAll(".grp.two")].map((c) => c.getBoundingClientRect());
        const out = [...root.querySelectorAll(".grp.two")].flatMap((card) => {
          const box = card.getBoundingClientRect();
          return [...card.querySelectorAll(".gb > .row")].filter((r) => { const b = r.getBoundingClientRect(); return b.left < box.left || b.right > box.right + 0.5; }).length;
        });
        return { lefts: cards.map((c) => Math.round(c.left)), widths: cards.map((c) => Math.round(c.width)), outside: out.reduce((a, b) => a + b, 0) };
      });
      assert.equal(result.lefts.length, 3);
      assert.equal(new Set(result.lefts).size, 1, "one column of cards");
      assert.equal(new Set(result.widths).size, 1);
      assert.equal(result.outside, 0);
    }));
});

describe("typing is not interrupted", () => {
  test("a hass update while a name is typed does not drop the text", () =>
    using({}, async (page) => {
      await go(page, "inputs", "inputs");
      await page.locator(`${P} .ilist`).waitFor();
      await page.locator(`${P} .ilist button`, { hasText: "AUX" }).click();
      const field = row(page, "Name in Home Assistant").locator("input");
      await field.focus();
      await field.pressSequentially("Tel");
      await page.evaluate(() => window.hass.set({ signal: "dtsx" })); // an entity changes meanwhile
      assert.equal(await field.inputValue(), "Tel");
    }));

  test("the name on the receiver cannot be emptied", () =>
    using({}, async (page) => {
      await go(page, "inputs", "inputs");
      await page.locator(`${P} .ilist`).waitFor();
      await page.locator(`${P} .ilist button`, { hasText: "AUX" }).click();
      const field = row(page, "Name on the receiver").locator("input");
      await field.fill("");
      await field.blur();
      await page.waitForFunction(() => window.toasts.length === 1);
      assert.deepEqual(await ciWrites(page), []);
    }));
});
