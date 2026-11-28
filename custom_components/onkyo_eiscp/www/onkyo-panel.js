// The sidebar page: the receiver's full configuration, laid out as in DESIGN.md "Sidebar page".
// Areas (Remote, Sound, Speakers, Inputs, Video and HDMI, Zones, System) are tabs on top or a
// side list (a choice kept per browser); a phone gets a row of chips. Sound settings come from
// the receiver's entities, everything else from its configuration records (ci-settings.js).
// A setting the model does not report does not show (RULES.md 4).

const VERSION = new URL(import.meta.url).search;
const load = (path) => import(new URL(`${path}${VERSION}`, import.meta.url).href);

// The element is defined at once and loads its parts when it is shown, so a file that fails to
// load (a stale cache right after an update, a dropped connection) shows a message, not a blank page.
let shared, PANEL_STYLE, ui, areas, CiClient, parseKey, HELP, tables;
let ready = null;
const loadParts = () => {
  ready ??= (async () => {
    shared = await load("./shared.js");
    ({ PANEL_STYLE } = await load("./panel/style.js"));
    ui = await load("./panel/ui.js");
    areas = await load("./panel/areas.js");
    tables = await load("./panel/tables.js");
    ({ HELP } = await load("./panel/help.js"));
    ({ CiClient, parseKey } = await load("./ci-settings.js"));
    await load("./onkyo-remote-card.js");
  })();
  return ready;
};

const HOLD_DELAY = 450;
const HOLD_REPEAT = 120;
const PENDING_MS = 1500;
const PHONE_WIDTH = 640;
const NAV_KEY = "onkyo-nav";
const HISTORY_MS = 24 * 3600 * 1000;

const decimals = (step) => (String(step).split(".")[1] ?? "").length;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

class OnkyoPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._haNarrow = false;
    this._phone = false;
    this._deviceId = null;
    this._info = null;
    this._ci = null;
    this._area = "remote";
    this._tabs = {};
    this._menu = null; // "nav" or "rx" while a menu is open
    this._nav = "tabs";
    try {
      this._nav = localStorage.getItem(NAV_KEY) === "rail" ? "rail" : "tabs";
    } catch {
      // No storage: the default stays.
    }
    this._ui = { mm: null, show: "lcc", spk: "FL", xm: "IND", eqEdit: null, eqGroup: "FRT", input: null, inDetail: false, modesOpen: new Set() };
    this._pending = {};
    this._pendingTimers = {};
    this._hist = new Map(); // device id -> { at, values }
    this._sig = "";
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  set narrow(value) {
    this._haNarrow = !!value;
    this._render(true);
  }

  set panel(value) {
    this._panel = value;
  }

  connectedCallback() {
    loadParts().then(
      () => {
        this._build();
        this._observer?.observe(this);
        if (this._hass) this._update();
      },
      (error) => {
        console.error("onkyo-panel: could not load", error);
        ready = null;
        this.shadowRoot.innerHTML = `<div style="padding:24px;font-family:var(--paper-font-body1_-_font-family,sans-serif);color:var(--primary-text-color)">
          <p>The Onkyo page could not load. Reload the page; if it stays blank, clear the browser cache.</p>
          <button type="button" style="font:inherit;padding:8px 16px;border-radius:8px;border:0;background:var(--primary-color);color:var(--text-primary-color,#fff);cursor:pointer">Reload</button></div>`;
        this.shadowRoot.querySelector("button").addEventListener("click", () => location.reload());
      },
    );
  }

  disconnectedCallback() {
    this._observer?.disconnect();
    this._ci?.close();
    this._ci = null;
    this._info = null;
    this._sig = "";
  }

  _build() {
    if (this._app) return;
    this.shadowRoot.innerHTML = `<style>${PANEL_STYLE}</style><div class="k" data-app></div><div class="pop" role="dialog" hidden></div><div class="toast" role="status" hidden></div>`;
    this._app = this.shadowRoot.querySelector("[data-app]");
    this._pop = this.shadowRoot.querySelector(".pop");
    this._toastEl = this.shadowRoot.querySelector(".toast");
    const root = this.shadowRoot;
    root.addEventListener("click", (event) => this._onClick(event));
    root.addEventListener("change", (event) => this._onChange(event));
    root.addEventListener("input", (event) => this._onInput(event));
    root.addEventListener("pointerdown", (event) => this._onPointerDown(event));
    root.addEventListener("keydown", (event) => this._onKey(event));
    root.addEventListener("focusout", () => {
      if (this._dirty) setTimeout(() => this._render(), 0);
    });
    this._observer = new ResizeObserver(() => {
      const phone = this.clientWidth > 0 && this.clientWidth < PHONE_WIDTH;
      if (phone !== this._phone) {
        this._phone = phone;
        this._render(true);
      }
    });
    this._observer.observe(this);
    this._phone = this.clientWidth > 0 && this.clientWidth < PHONE_WIDTH;
  }

  // ------------------------------------------------------------------ state from hass

  _update() {
    if (!this._app || !this._hass) return;
    const hass = this._hass;
    const list = shared.receivers(hass);
    if (!this._deviceId || !list.some((item) => item.id === this._deviceId)) {
      this._switchDevice(shared.pickDevice(hass, null));
    }
    if (this._card) this._card.hass = hass;
    if (this._ci) this._ci.hass = hass;
    if (!this._info && this._deviceId && !this._fetching) this._fetchInfo();
    const remote = new shared.Remote(hass, this._deviceId, this._info);
    const sig = [list.length, this._deviceId, hass.user?.is_admin, this._info, this._ci?.state, ...Object.values(remote.ids).map((id) => hass.states?.[id])];
    if (this._sig && sig.length === this._sig.length && sig.every((item, index) => item === this._sig[index])) return;
    this._sig = sig;
    this._render();
  }

  _switchDevice(id) {
    this._deviceId = id;
    this._info = null;
    this._sig = "";
    this._ci?.close();
    this._ci = null;
    this._ui.mm = null;
    this._ui.input = null;
    this._ui.inDetail = false;
    if (this._card) {
      this._card.setConfig({ type: "custom:onkyo-remote-card", device_id: id ?? undefined });
    }
  }

  async _fetchInfo(refresh = false) {
    this._fetching = true;
    const device = this._deviceId;
    try {
      const info = await this._hass.callWS({ type: shared.WS_CARD_INFO, device_id: device });
      if (device === this._deviceId) this._info = info;
    } catch (error) {
      console.debug("onkyo-panel: card_info failed", error);
      if (device === this._deviceId && !refresh) this._info = { error: true };
    } finally {
      this._fetching = false;
    }
    this._sig = "";
    if (this._info && !this._info.error && !this._ci) {
      this._ci = new CiClient({ hass: this._hass, deviceId: device, toast: (message) => this._toast(message), onChange: () => this._render() });
      void this._ci.start().then(() => this._ensureData());
    }
    this._update();
  }

  _context() {
    const hass = this._hass;
    const remote = new shared.Remote(hass, this._deviceId, this._info);
    const info = this._info ?? {};
    const ci = this._ci;
    const view = this._ui;
    if (!view.eqEdit) {
      const inUse = remote.state("select.equalizer")?.state ?? "";
      view.eqEdit = /^preset_\d$/.test(inUse) ? inUse.slice(7) : "1";
    }
    const c = {
      hass,
      info,
      remote,
      ci,
      deviceId: this._deviceId,
      admin: hass.user?.is_admin === true,
      on: remote.power === "on",
      narrow: this._phone,
      ui: view,
      hist: this._hist.get(this._deviceId)?.values ?? null,
      hasDirac: !!remote.state("select.dirac_slot"),
      slots: (info.dirac_slots ?? []).map((slot) => Number(String(slot).slice(5))).filter(Number.isFinite),
      zones: () => info.zones?.length ?? 1,
    };
    const dirac = remote.state("select.dirac_slot")?.state;
    c.activeSlot = dirac === "off" ? "OFF" : /^slot_\d$/.test(dirac ?? "") ? `MM${dirac.slice(5)}` : null;
    const temp = remote.state("sensor.temperature");
    c.tempText = temp && !["unavailable", "unknown"].includes(temp.state) ? `${temp.state} °C` : "";
    c.hasThx = () => (info.listening_modes ?? []).some((mode) => mode.group === "thx");
    c.mm = () => {
      const keys = ci ? ci.records("LCC").map((record) => record.key.MM) : [];
      if (c.hasDirac) {
        const options = ["OFF", ...c.slots.map((n) => `MM${n}`)];
        if (view.mm && options.includes(view.mm)) return view.mm;
        return c.activeSlot && options.includes(c.activeSlot) ? c.activeSlot : "OFF";
      }
      if (view.mm && keys.includes(view.mm)) return view.mm;
      return keys.includes("OFF") || !keys.length ? "OFF" : keys[0];
    };
    c.speakers = () => {
      if (!ci?.ready) return [];
      const nonzero = (code, ids) => {
        const found = new Set();
        for (const record of ci.records(code)) {
          for (const [name, value] of Object.entries(record.fields)) {
            if (ids.includes(name) && value !== "000" && /^[+-]?\d+$/.test(value)) found.add(name);
          }
        }
        return found;
      };
      const ids = tables.SPEAKERS.map((s) => s.id);
      const seen = new Set([...nonzero("LCC", ids), ...nonzero("SDC", ids)]);
      const subs = Number(ci.first("CFC")?.fields?.SW ?? 0);
      if (subs >= 1) seen.add("SW");
      if (subs >= 2) seen.add("S2");
      return tables.SPEAKERS.filter((s) => seen.has(s.id));
    };
    c.presentGroups = () => new Set(c.speakers().map((s) => s.group));
    c.hasCenter = () => c.speakers().some((s) => s.id === "CT");
    c.layoutText = () => {
      const list = c.speakers();
      if (!list.length) return "";
      const bed = list.filter((s) => !["HL", "HR", "2L", "2R", "SW", "S2"].includes(s.id)).length;
      const subs = list.filter((s) => s.group === "LF").length;
      const heights = list.filter((s) => ["H1", "H2"].includes(s.group)).length;
      return `${bed}.${subs}${heights ? `.${heights}` : ""}${bed >= 2 && !c.hasCenter() ? " (no center)" : ""}`;
    };
    c.frontHdmi = (item) => tables.SELECTOR_BY_CODE[item.code] === "AUX" && ci?.val("SLC", { SL: "AUX" }, "AS") === "HDM" && ci?.val("HIC", {}, "AX") === undefined;
    c.hiddenCount = () => (ci?.ready ? areas.hiddenCount(ci) : 0);
    return c;
  }

  /** Read the configuration records the area on screen needs (the page fills in as they arrive). */
  _ensureData() {
    const ci = this._ci;
    if (!ci?.ready) return;
    const area = this._area;
    const tab = this._tabs[area] ?? "";
    const wanted = areas.NEEDS[`${area}/${tab}`] ?? [];
    for (const [code, filter] of wanted) void ci.load(code, filter ?? null);
    if (area === "sound" && tab === "eq") void ci.load("EQC", { PS: `00${this._ui.eqEdit}` });
    if (["speakers", "remote"].includes(area) || (area === "sound" && ["eq", "formats"].includes(tab))) {
      for (const code of ["LCC", "SDC", "CFC"]) void ci.load(code);
    }
    if (area === "speakers" || (area === "sound" && tab === "eq")) void ci.load("COC");
    if (this._nav === "rail" && !this._phone) {
      // The side list sums up each area, so the few values those lines use are read as well.
      for (const code of ["VLC", "APC", "HDC"]) void ci.load(code);
      void ci.load("TOC", { SL: "BD" });
    }
    if (area === "remote") void this._loadHistory();
  }

  async _loadHistory() {
    const device = this._deviceId;
    const known = this._hist.get(device);
    if (known && Date.now() - known.at < 600000) return;
    const entity = new shared.Remote(this._hass, device).entityId("sensor.temperature");
    if (!entity) return;
    this._hist.set(device, { at: Date.now(), values: [] });
    try {
      const end = new Date();
      const result = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(end - HISTORY_MS).toISOString(),
        end_time: end.toISOString(),
        entity_ids: [entity],
        minimal_response: true,
        no_attributes: true,
      });
      const values = (result?.[entity] ?? []).map((item) => Number(item.s ?? item.state)).filter(Number.isFinite);
      const step = Math.max(1, Math.ceil(values.length / 96));
      this._hist.set(device, { at: Date.now(), values: values.filter((_, index) => index % step === 0) });
    } catch (error) {
      console.debug("onkyo-panel: history failed", error);
    }
    this._render();
  }

  // ------------------------------------------------------------------ render

  _render(force = false) {
    if (!this._app || !this._hass) return;
    if (force) this._sig = "";
    if (!force && this._editing()) {
      // Not while someone types or drags: a redraw would drop the text or the slider. It follows on blur.
      this._dirty = true;
      return;
    }
    this._dirty = false;
    const hass = this._hass;
    const list = shared.receivers(hass);
    const root = this._app;
    root.className = `k ${this._phone ? "narrow" : ""} ${this._haNarrow ? "hasmenu" : ""} ${this._nav === "tabs" && !this._phone ? "navtop" : ""}`;
    this._pop.classList.toggle("narrow", this._phone);
    if (!this._deviceId) {
      root.innerHTML = `${this._toolbar([], null)}<div class="empty">No Onkyo receiver found. Add one under Settings, Devices and services.</div>`;
      return;
    }
    if (!this._info) {
      root.innerHTML = `${this._toolbar(list, null)}<div class="empty">Reading the receiver...</div>`;
      return;
    }
    if (this._info.error) {
      root.innerHTML = `${this._toolbar(list, null)}<div class="empty">The receiver did not answer. Reload the page to try again.</div>`;
      return;
    }
    const c = this._context();
    const all = areas.areaList(c);
    if (!all.some((a) => a[0] === this._area)) this._area = "remote";
    const [key, title, , , tabs] = all.find((a) => a[0] === this._area);
    if (tabs.length && !tabs.some(([k]) => k === this._tabs[key])) this._tabs[key] = tabs[0][0];
    const tab = tabs.length ? this._tabs[key] : "";
    this._ensureData();

    const focus = this._focusInfo();
    const scroll = this.scrollTop;
    const chips = root.querySelector(".rail")?.scrollLeft ?? 0;
    const keepRemote = key === "remote" && this._card && root.querySelector("[data-cardhost] > onkyo-remote-card");
    const railButton = (a) => `<button data-a="area" data-v="${a[0]}" aria-current="${a[0] === key}">${ui.icon(a[2], 22)}<span class="t">${ui.esc(a[1])}</span><span class="s">${ui.esc(a[3])}</span></button>`;
    const top = this._nav === "tabs" && !this._phone;
    const tabsRow = top
      ? `<nav class="atabs" role="tablist" aria-label="Areas">${all.map((a, n) => `${n === 1 ? '<span class="sep"></span>' : ""}<button role="tab" data-a="area" data-v="${a[0]}" aria-selected="${a[0] === key}">${ui.icon(a[2], 20)}${ui.esc(a[1])}</button>`).join("")}</nav>`
      : "";
    const subTabs = tabs.length
      ? `<div class="utabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-a="tab" data-v="${k}" aria-selected="${k === tab}">${ui.esc(n)}</button>`).join("")}</div>`
      : '<div class="gap12"></div>';
    const notes = key === "remote" ? "" : this._notes(c);
    const content = areas.renderTab(c, key, tab);
    const body = `<div class="body"><nav class="rail" aria-label="Areas">${railButton(all[0])}<hr>${all.slice(1).map(railButton).join("")}</nav>
      <main class="content"><div class="ah"><h2>${ui.esc(title)}</h2><span class="d">${ui.esc(areas.AREA_DESC[key] ?? "")}</span></div>${subTabs}<div data-notes>${notes}</div><div data-tab>${content}</div></main></div>`;

    if (keepRemote && !force) {
      // The remote card stays mounted: only what is beside it and the toolbar are drawn again.
      const side = root.querySelector(".rside");
      if (side) side.innerHTML = areas.remoteSide(c);
      this._renderChrome(c, list, all, tabsRow, railButton);
      return;
    }
    root.innerHTML = `${this._toolbar(list, c)}${tabsRow}${body}`;
    if (key === "remote") this._mountCard();
    this.scrollTop = scroll;
    const rail = root.querySelector(".rail");
    if (rail) rail.scrollLeft = chips;
    if (this._chipNext) {
      // A phone keeps the current area's chip in view after the area changes.
      this._chipNext = false;
      root.querySelector('.rail [aria-current="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
    }
    // A phone keeps the chosen sub-tab in view, as it does the area chip.
    const subTabRow = root.querySelector(".utabs");
    const picked = subTabRow?.querySelector('[aria-selected="true"]');
    if (this._phone && subTabRow && picked) subTabRow.scrollLeft = Math.max(0, picked.offsetLeft + picked.offsetWidth - subTabRow.clientWidth);
    this._restoreFocus(focus);
  }

  _editing() {
    const el = this.shadowRoot.activeElement;
    if (!el || !this._app?.contains(el)) return false;
    return el.tagName === "SELECT" || (el.tagName === "INPUT" && el.type !== "checkbox");
  }

  /** The toolbar, area tabs and rail drawn again while the remote card stays where it is. */
  _renderChrome(c, list, all, tabsRow, railButton) {
    const root = this._app;
    const tb = root.querySelector(".tb");
    if (tb) tb.outerHTML = this._toolbar(list, c);
    const tabs = root.querySelector(".atabs");
    if (tabs && tabsRow) tabs.outerHTML = tabsRow;
    const rail = root.querySelector(".rail");
    if (rail) rail.innerHTML = `${railButton(all[0])}<hr>${all.slice(1).map(railButton).join("")}`;
  }

  _mountCard() {
    if (!this._card) {
      this._card = document.createElement("onkyo-remote-card");
      this._card.setConfig({ type: "custom:onkyo-remote-card", device_id: this._deviceId });
      this._card.hass = this._hass;
    }
    this._app.querySelector("[data-cardhost]")?.append(this._card);
  }

  _toolbar(list, c) {
    const remote = c?.remote;
    const on = c?.on;
    const statText = on ? `On · ${ui.esc(remote.source)}${c.tempText ? ` · ${ui.esc(c.tempText)}` : ""}` : "Standby";
    const stat = c ? `<span class="stat"><span class="dot ${on ? "" : "sb"}"></span>${statText}</span>` : "";
    const current = list.find((item) => item.id === this._deviceId);
    const models = (id) => this._hass.devices?.[id]?.model ?? "";
    const picker =
      list.length > 1 && current
        ? `<span class="rxwrap"><button class="rx" data-a="menu" data-v="rx" aria-haspopup="menu" aria-expanded="${this._menu === "rx"}"><span class="dot ${on ? "" : "sb"}"></span><span class="nm">${ui.esc(current.name)}</span><small>${ui.esc(models(current.id))}</small>${ui.icon("down", 18)}</button>${
            this._menu === "rx"
              ? `<div class="pmenu" role="menu">${list
                  .map((item) => {
                    const state = new shared.Remote(this._hass, item.id).power;
                    return `<button role="menuitem" data-a="rx" data-v="${ui.esc(item.id)}" aria-current="${item.id === this._deviceId}"><span class="dot ${state === "on" ? "" : "sb"}"></span><span class="m"><span>${ui.esc(item.name)}</span><small>${ui.esc(models(item.id))} · ${state === "on" ? "On" : "Standby"}</small></span></button>`;
                  })
                  .join("")}</div>`
              : ""
          }</span>`
        : "";
    const layout = `<span class="navbtn"><button class="ico" data-a="menu" data-v="nav" aria-label="Page layout" aria-expanded="${this._menu === "nav"}">${ui.icon("dash", 22)}</button>${
      this._menu === "nav"
        ? `<div class="pmenu" role="menu"><div class="h">Show the areas</div>
        <button role="menuitemradio" data-a="nav" data-v="rail" aria-checked="${this._nav === "rail"}">${ui.icon("menu", 20)}<span>In a side list<small>With a summary of each area</small></span></button>
        <button role="menuitemradio" data-a="nav" data-v="tabs" aria-checked="${this._nav === "tabs"}">${ui.icon("dash", 20)}<span>As tabs on top<small>One sidebar only, more room</small></span></button></div>`
        : ""
    }</span>`;
    return `<div class="tb"><button class="menu" data-a="hamenu" aria-label="Sidebar">${ui.icon("menu")}</button><h1>${ui.esc(this._panel?.title || "Onkyo")}</h1><span class="sp"></span>${stat}${picker}${layout}</div>`;
  }

  _notes(c) {
    const out = [];
    if (!c.ci) return "";
    if (c.ci.state === "none") {
      out.push(ui.note("This receiver does not report its setup settings over the network. Sound settings, names and Home Assistant's own options still work.", { warn: true, helpId: "noci" }));
    } else if (c.ci.state === "retry" || c.ci.state === "error") {
      const text = c.ci.state === "retry" ? "The receiver did not answer the setup settings. It may be in standby." : "The setup settings could not be loaded.";
      out.push(ui.note(text, { warn: true, action: '<button class="btn" data-a="again">Try again</button>' }));
    }
    if (!c.on) out.push(ui.note("The receiver is in standby. Sound settings return when it is on; setup values are shown as last read.", { warn: true }));
    if (!c.admin && c.ci.ready) out.push(ui.note("Only an administrator can change these settings."));
    return out.join("");
  }

  /** Remember which control has focus (and its text), so a redraw does not drop the user's place. */
  _focusInfo() {
    const active = this.shadowRoot.activeElement;
    if (!active || !this._app.contains(active)) return null;
    const attrs = ["data-a", "data-b", "data-v", "data-k", "data-i", "data-g", "data-n"];
    const selector = attrs.filter((name) => active.hasAttribute(name)).map((name) => `[${name}="${CSS.escape(active.getAttribute(name))}"]`).join("");
    if (!selector) return null;
    return { selector: `${active.tagName.toLowerCase()}${selector}`, value: active.value, start: active.selectionStart, end: active.selectionEnd };
  }

  _restoreFocus(info) {
    if (!info) return;
    const target = this._app.querySelector(info.selector);
    if (!target) return;
    target.focus({ preventScroll: true });
    if (target.tagName === "INPUT" && target.type === "text" && info.start !== null && target.value === info.value) target.setSelectionRange(info.start, info.end);
  }

  // ------------------------------------------------------------------ events

  _onKey(event) {
    if (event.key === "Escape") {
      this._hideHelp();
      if (this._menu) {
        this._menu = null;
        this._render(true);
      }
    }
    const target = event.target;
    if ((event.key === "Enter" || event.key === " ") && target.matches?.('[role="button"][data-a]')) {
      event.preventDefault();
      this._act(target, "click");
    }
  }

  _onClick(event) {
    const el = event.target.closest("[data-a]");
    if (!event.target.closest(".pop") && !event.target.closest("[data-a=help]")) this._hideHelp();
    if (this._menu && !event.target.closest(".pmenu") && !event.target.closest("[data-a=menu]")) {
      this._menu = null;
      this._render(true);
    }
    if (!el) return;
    if (["SELECT", "TEXTAREA"].includes(el.tagName) || (el.tagName === "INPUT" && el.type !== "button")) return;
    if (el.hasAttribute("data-rep") && event.detail !== 0) return; // a held press already acted
    this._act(el, "click");
  }

  _onChange(event) {
    const el = event.target.closest("[data-a]");
    if (el && (["SELECT", "TEXTAREA"].includes(el.tagName) || el.tagName === "INPUT")) this._act(el, "change");
  }

  _onInput(event) {
    const el = event.target;
    if (el.type !== "range") return;
    const out = el.parentElement?.querySelector("output");
    const value = Number(el.value);
    if (el.dataset.a === "eqband") {
      const label = el.parentElement.querySelector(".v");
      if (label) {
        label.textContent = value ? ui.signed(value, 1) : "0";
        label.classList.toggle("nz", value !== 0);
      }
      return;
    }
    if (!out) return;
    const c = this._context();
    const fmt = el.dataset.fmt;
    if (fmt === "vol") out.textContent = areas.volText(c, value);
    else if (fmt === "ha") out.textContent = areas.volText(c, value).split(" \u00b7 ")[0];
    else if (fmt?.startsWith("zone")) out.textContent = areas.volText(c, value, { zone: fmt });
  }

  _onPointerDown(event) {
    const button = event.target.closest("[data-rep]");
    if (!button || event.button > 0 || button.disabled) return;
    const fire = () => this._act(button, "click");
    const tick = () => {
      fire();
      this._holdTimer = setTimeout(tick, HOLD_REPEAT);
    };
    const stop = () => {
      clearTimeout(this._holdTimer);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    fire();
    this._holdTimer = setTimeout(tick, HOLD_DELAY);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  // ------------------------------------------------------------------ actions

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
    this._toastEl.textContent = message;
    this._toastEl.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => (this._toastEl.hidden = true), 2600);
  }

  _showHelp(button) {
    const id = button.dataset.id;
    if (this._helpFor === button) return this._hideHelp();
    this._hideHelp();
    const text = HELP[id];
    this._pop.innerHTML = text ? `<b>${ui.esc(text[0])}</b>${ui.esc(text[1])}${text[2] ? `<div class="pv">${ui.esc(text[2])}</div>` : ""}` : `<b>${ui.esc(id)}</b>No help text yet.`;
    this._pop.hidden = false;
    const at = button.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 16);
    this._pop.style.left = `${Math.max(8, Math.min(window.innerWidth - width - 8, at.left - 20))}px`;
    const below = at.bottom + 8;
    this._pop.style.top = `${below + this._pop.offsetHeight > window.innerHeight ? Math.max(8, at.top - this._pop.offsetHeight - 8) : below}px`;
    button.setAttribute("aria-expanded", "true");
    this._helpFor = button;
  }

  _hideHelp() {
    if (this._pop) this._pop.hidden = true;
    this._helpFor?.setAttribute("aria-expanded", "false");
    this._helpFor = null;
  }

  async _act(el, kind) {
    const action = el.dataset.a;
    const ui_ = this._ui;
    const c = () => this._context();
    switch (action) {
      case "hamenu":
        this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
        return;
      case "help":
        this._showHelp(el);
        return;
      case "menu":
        this._menu = this._menu === el.dataset.v ? null : el.dataset.v;
        this._render(true);
        return;
      case "nav":
        this._nav = el.dataset.v;
        this._menu = null;
        try {
          localStorage.setItem(NAV_KEY, this._nav);
        } catch {
          // No storage: the choice lasts until the page closes.
        }
        this._render(true);
        return;
      case "rx":
        this._menu = null;
        this._switchDevice(el.dataset.v);
        this._update();
        this._render(true);
        return;
      case "area":
        this._area = el.dataset.v;
        ui_.inDetail = false;
        this._chipNext = true;
        this._render(true);
        return;
      case "tab":
        this._tabs[this._area] = el.dataset.v;
        ui_.inDetail = false;
        this._render(true);
        return;
      case "again":
        void this._ci?.start().then(() => this._ensureData());
        return;
      case "ci":
        return this._ciSet(el, kind);
      case "cis":
        return this._ciStep(el);
      case "trig":
        return this._ciTrigger(el);
      case "mm":
        ui_.mm = el.dataset.v;
        this._render(true);
        return;
      case "show":
        ui_.show = el.dataset.v;
        this._render(true);
        return;
      case "spk":
        ui_.spk = el.dataset.v;
        this._render(true);
        return;
      case "xm":
        ui_.xm = el.dataset.v;
        this._render(true);
        return;
      case "calib":
        await this._ci.restoreAll(c().mm(), el.dataset.v === "keep");
        if (el.dataset.v === "restore") this._toast("Calibration values restored");
        return;
      case "eqedit":
        ui_.eqEdit = el.dataset.v;
        void this._ci.load("EQC", { PS: `00${ui_.eqEdit}` });
        this._render(true);
        return;
      case "eqgroup":
        ui_.eqGroup = el.dataset.v;
        this._render(true);
        return;
      case "eqband":
        return this._eqBand(el);
      case "eqflat":
        return this._eqFlat();
      case "pick":
        ui_.input = el.dataset.v;
        ui_.inDetail = true;
        this._render(true);
        return;
      case "back":
        ui_.inDetail = false;
        this._render(true);
        return;
      case "fold": {
        const group = el.dataset.v;
        if (ui_.modesOpen.has(group)) ui_.modesOpen.delete(group);
        else ui_.modesOpen.add(group);
        this._render(true);
        return;
      }
      case "haname":
        if (kind === "change") await this._saveNames("inputs", el.dataset.v, { custom: el.value.trim() });
        return;
      case "hashow":
        await this._saveNames("inputs", el.dataset.v, { hidden: el.getAttribute("aria-checked") === "true" });
        return;
      case "modename":
        if (kind === "change") await this._saveNames("modes", el.dataset.v, { custom: el.value.trim() });
        return;
      case "modeshow":
        await this._saveNames("modes", el.dataset.v, { hidden: el.getAttribute("aria-checked") === "true" });
        return;
      case "opt-max":
        if (kind === "change") await this._saveOptions({ max_volume: Number(el.value) });
        return;
      case "opt-restore":
        await this._saveOptions({ restore_volume: el.getAttribute("aria-checked") !== "true" });
        return;
      case "num":
        return this._entityNumber(el);
      case "sel":
        return this._entityCall("select", "select_option", el.dataset.k, { option: el.dataset.v });
      case "tgl": {
        const state = new shared.Remote(this._hass, this._deviceId).state(el.dataset.k);
        return this._entityCall("switch", state?.state === "on" ? "turn_off" : "turn_on", el.dataset.k, {});
      }
      default:
    }
  }

  // --- configuration records

  _ciSet(el, kind) {
    if (!this._ci || el.disabled) return;
    const { code, key, field } = areas.parseBind(el.dataset.b);
    let value;
    if (el.classList.contains("sw")) {
      if (kind !== "click") return;
      value = el.getAttribute("aria-checked") === "true" ? el.dataset.off : el.dataset.on;
    } else if (el.tagName === "SELECT") {
      value = el.value;
    } else if (el.tagName === "INPUT" && el.type === "range") {
      value = tables.pad3(Number(el.value));
    } else if (el.tagName === "INPUT") {
      value = el.value;
    } else {
      if (kind !== "click") return;
      value = el.dataset.v;
    }
    if (value === undefined) return;
    if (el.dataset.trim && !value.trim()) {
      this._toast("The name on the receiver cannot be empty");
      this._render(true);
      return;
    }
    void this._ci.set(code, key, { [field]: value });
  }

  _ciStep(el) {
    if (!this._ci || el.disabled) return;
    const { code, key, field } = areas.parseBind(el.dataset.b);
    const current = this._ci.val(code, key, field);
    const signed = el.dataset.enc === "signed";
    if (current === undefined || !/^[+-]?\d+$/.test(current)) return;
    const base = signed ? tables.parseSigned(current) : Number(current);
    const next = clamp(base + Number(el.dataset.d) * Number(el.dataset.s || 1), Number(el.dataset.min), Number(el.dataset.max));
    if (next === base) return;
    void this._ci.set(code, key, { [field]: signed ? tables.encodeSigned(next) : tables.pad3(next) });
  }

  _ciTrigger(el) {
    if (!this._ci || el.disabled) return;
    const { code, key, field } = areas.parseBind(el.dataset.b);
    const current = this._ci.val(code, key, field);
    if (current === undefined) return;
    const chars = current.split("");
    chars[Number(el.dataset.n)] = el.checked ? "1" : "0";
    void this._ci.set(code, key, { [field]: chars.join("") });
  }

  _eqBand(el) {
    if (!this._ci || el.disabled) return;
    const group = el.dataset.g;
    const key = { PS: `00${this._ui.eqEdit}`, CH: group };
    const record = this._ci.rec("EQC", key);
    if (!record) return;
    const field = tables.EQ_FIELDS[Number(el.dataset.i)];
    const units = Math.round(Number(el.value) * 2);
    const was = tables.parseSigned(record.fields[field]);
    const active = tables.EQ_FIELDS.filter((name) => tables.parseSigned(record.fields[name]) !== 0 && name !== field).length;
    if (was === 0 && units !== 0 && active >= tables.EQ_MAX_ACTIVE) {
      this._toast(`Up to ${tables.EQ_MAX_ACTIVE} bands per group can be away from 0`);
      this._render(true);
      return;
    }
    void this._ci.set("EQC", key, { [field]: tables.encodeSigned(units) });
  }

  _eqFlat() {
    const key = { PS: `00${this._ui.eqEdit}`, CH: this._ui.eqGroup };
    const record = this._ci?.rec("EQC", key);
    if (!record) return;
    const changes = {};
    for (const name of tables.EQ_FIELDS) if (name in record.fields && tables.parseSigned(record.fields[name]) !== 0) changes[name] = "000";
    if (Object.keys(changes).length) void this._ci.set("EQC", key, changes);
    this._toast("Curve set flat");
  }

  // --- names and options

  async _saveNames(kind, code, patch) {
    const items = kind === "inputs" ? this._info.inputs : this._info.listening_modes;
    const item = items.find((entry) => entry.code === code);
    if (!item) return;
    const next = { ...patch };
    if ("custom" in next && next.custom === item.name) next.custom = "";
    const names = Object.fromEntries(items.map((entry) => [entry.code, { name: entry.custom, hidden: entry.hidden }]));
    names[code] = { name: "custom" in next ? next.custom : item.custom, hidden: "hidden" in next ? next.hidden : item.hidden };
    if (names[code].name === item.custom && names[code].hidden === item.hidden) return;
    Object.assign(item, { custom: names[code].name, hidden: names[code].hidden });
    this._render(true);
    try {
      await this._hass.callWS({ type: shared.WS_SET_NAMES, device_id: this._deviceId, kind, names });
    } catch (error) {
      this._toast(error?.message || String(error));
    }
    await this._fetchInfo(true);
  }

  async _saveOptions(options) {
    try {
      await this._hass.callWS({ type: "onkyo_eiscp/set_options", device_id: this._deviceId, ...options });
    } catch (error) {
      this._toast(error?.message || String(error));
    }
    await this._fetchInfo(true);
  }

  // --- entities (sound settings)

  async _entityCall(domain, service, key, data) {
    const entityId = new shared.Remote(this._hass, this._deviceId).entityId(key);
    if (!entityId) return;
    try {
      await this._hass.callService(domain, service, { entity_id: entityId, ...data });
    } catch (error) {
      this._toast(error?.message || String(error));
    }
  }

  async _entityNumber(el) {
    const key = el.dataset.k;
    const state = new shared.Remote(this._hass, this._deviceId).state(key);
    if (!state || Number.isNaN(Number(state.state)) || el.disabled) return;
    const { min, max, step = 1 } = state.attributes;
    // While a button is held the entity has not answered yet: count from the last value sent.
    const base = this._pending[key] ?? Number(state.state);
    const next = clamp(base + Number(el.dataset.d) * step, min ?? -Infinity, max ?? Infinity);
    const rounded = Number(next.toFixed(decimals(step)));
    if (rounded === base) return;
    this._pending[key] = rounded;
    clearTimeout(this._pendingTimers[key]);
    this._pendingTimers[key] = setTimeout(() => delete this._pending[key], PENDING_MS);
    const shown = this._app.querySelector(`[data-value="${key}"]`);
    if (shown) shown.textContent = `${ui.signed(rounded, decimals(step))} ${state.attributes.unit_of_measurement ?? ""}`.trim();
    await this._entityCall("number", "set_value", key, { value: rounded });
  }
}

if (!customElements.get("onkyo-panel")) customElements.define("onkyo-panel", OnkyoPanel);
