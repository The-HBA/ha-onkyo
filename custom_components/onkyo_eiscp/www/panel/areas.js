// What every area of the sidebar page shows (DESIGN.md "Sidebar page"). Each builder takes the
// page context `c` and returns HTML. A setting the model does not report is left out, with no
// note (RULES.md 4). Values come from the receiver's entities (sound settings) and from its
// configuration records (everything else, through `c.ci`).

const VERSION = new URL(import.meta.url).search;
const here = (path) => import(new URL(`${path}${VERSION}`, import.meta.url).href);
const { optionLabel } = await here("../shared.js");
const { BACK_NAME, DIRAC_LIVE, EQ_BANDS, EQ_FIELDS, EQ_GROUPS, EQ_MAX_ACTIVE, HIDDEN_FIELDS, heightName, impedanceText, isNumber, MODE_GROUPS, OPTS, optText, parseSigned, SELECTOR_BY_CODE, SHORT_BY_SELECTOR, SPEAKERS, XOVER_GROUPS, xoverText } = await here("./tables.js");
const { esc, geq, grp, help, icon, note, range, room, row, seg, select, signed, spark, stepper, sw, text } = await here("./ui.js");

// ---------------------------------------------------------------- bindings

/** The data attributes that tie a control to one field of one configuration record. */
const bstr = (code, key, field) => `${code}|${Object.entries(key).map(([n, v]) => `${n}=${v}`).join(",")}|${field}`;
export const bind = (code, key, field) => `data-a="ci" data-b="${bstr(code, key, field)}"`;
/** A stepper over a numeric record field: `enc` is how the value is written (pad3 or signed). */
const stepAt = (code, key, field, { enc = "pad3", min, max, step = 1 }) =>
  `data-a="cis" data-b="${bstr(code, key, field)}" data-enc="${enc}" data-min="${min}" data-max="${max}" data-s="${step}"`;
export const parseBind = (text) => {
  const [code, key, field] = text.split("|");
  return { code, key: Object.fromEntries(key ? key.split(",").map((p) => p.split("=")) : []), field };
};
const ent = (action, key) => `data-a="${action}" data-k="${key}"`;

// ---------------------------------------------------------------- shared small helpers

const wrapRows = (rows) => rows.filter(Boolean).join("");
/** A group that disappears when none of its rows has a value on this model. */
const G = (title, rows, opts) => {
  const body = Array.isArray(rows) ? wrapRows(rows) : rows;
  return body ? grp(title, body, opts) : "";
};
const two = (html) => html.replace('<section class="grp ', '<section class="grp two ');
const cols = (...groups) => {
  // Every card takes the whole width and flows its rows in columns, so no card leaves a hole beside it.
  return groups.filter(Boolean).map(two).join("");
};
const ro = (label, helpId, value, sub) => (value === undefined || value === "" ? "" : row(label, helpId, esc(value), { cls: "ro", sub }));

const dis = (c, code, field) => !c.admin || !c.ci.writable(code, field);

/** A switch row over a bit field (000 off, 001 on). */
function bitRow(c, label, helpId, code, key, field, extra = {}) {
  const value = c.ci.val(code, key, field);
  if (value === undefined) return "";
  const at = `${bind(code, key, field)} data-on="001" data-off="000"`;
  return row(label, helpId, sw(at, value === "001", { disabled: dis(c, code, field), name: label }), extra);
}
/** Choices that would not fit one line beside their label go in a dropdown. */
const tooWide = (options) => options.reduce((sum, [, text]) => sum + String(text).length + 3, 0) > 30;
function segRow(c, label, helpId, code, key, field, options, extra = {}) {
  const value = c.ci.val(code, key, field);
  if (value === undefined) return "";
  if (tooWide(options)) return selRow(c, label, helpId, code, key, field, options, extra);
  return row(label, helpId, seg(bind(code, key, field), options, value, { disabled: dis(c, code, field) }), { cls: "wrap", ...extra });
}
function selRow(c, label, helpId, code, key, field, options, extra = {}) {
  const value = c.ci.val(code, key, field);
  if (value === undefined) return "";
  return row(label, helpId, select(bind(code, key, field), options, value, { disabled: dis(c, code, field), name: label }), extra);
}

// ---------------------------------------------------------------- entities (sound settings)

const entityState = (c, key) => c.remote.state(key);
const usable = (c, state) => state && (state.state !== "unavailable" || c.remote.power !== "on");
const isOff = (state) => ["unavailable", "unknown"].includes(state.state);

function numRow(c, key, label, helpId, fmt) {
  const state = entityState(c, key);
  if (!usable(c, state)) return "";
  const off = isOff(state);
  const value = off ? "Not available" : fmt(Number(state.state));
  const at = `data-a="num" data-k="${key}"`;
  return row(label, helpId, stepper(at, value, { disabled: off, name: label }).replace("<output>", `<output data-value="${key}">`));
}
function entSegRow(c, key, label, helpId, { labels = {} } = {}) {
  const state = entityState(c, key);
  if (!usable(c, state)) return "";
  const options = (state.attributes.options ?? []).map((value) => [value, labels[value] ?? optionLabel(c.hass, state, value)]);
  if (!options.length) return "";
  return row(label, helpId, seg(ent("sel", key), options, isOff(state) ? "" : state.state), { cls: "wrap" });
}
function entSwitchRow(c, key, label, helpId, sub) {
  const state = entityState(c, key);
  if (!usable(c, state)) return "";
  return row(label, helpId, sw(ent("tgl", key), state.state === "on", { disabled: isOff(state), name: label }), { sub });
}

const dB0 = (v) => `${signed(v, 0)} dB`;
const dB1 = (v) => `${signed(v, 1)} dB`;

function toneGroup(c) {
  const rows = [
    numRow(c, "number.bass", "Bass", "bass", dB0),
    numRow(c, "number.treble", "Treble", "treble", dB0),
    numRow(c, "number.subwoofer_level", "Subwoofer level", "swl", dB1),
    numRow(c, "number.subwoofer2_level", "Subwoofer 2 level", "swl", dB1),
    numRow(c, "number.center_level", "Center level", "swl", dB1),
    numRow(c, "number.vocal_enhancer", "Vocal enhancer", "voc", (v) => (v ? String(v) : "Off")),
    numRow(c, "number.dialog_level", "Dialog level", "voc", String),
  ];
  return G("Tone and levels", rows, { cls: c.on ? "" : "dim" });
}
function soundOptions(c) {
  const rows = [
    entSegRow(c, "select.late_night", "Late night", "ltn"),
    entSwitchRow(c, "switch.music_optimizer", "Music Optimizer", "mot", "Stereo modes only"),
    entSwitchRow(c, "switch.cinema_filter", "Cinema filter", "ras"),
    entSegRow(c, "select.digital_filter", "Digital filter", "dgf"),
    numRow(c, "number.av_sync", "A/V sync", "avs", (v) => `${v} ms`),
  ];
  return G("Sound options", rows, { cls: c.on ? "" : "dim" });
}

// ---------------------------------------------------------------- volume

/** Raw volume (half dB steps on most models) as "−20.0 dB  19 %" with the card's percent. */
export function volText(c, raw, { zone = "main" } = {}) {
  const info = c.info ?? {};
  const z = info.zone_volume?.[zone];
  const step = (z ? z.db_step : info.volume_db_step) ?? null;
  const top = zone === "main" ? info.volume_max : z?.max;
  const own = zone === "main" ? (info.volume_top ?? top) : z?.max;
  // A model without a dB scale shows the receiver's own units, as the card does.
  const db = step ? `${signed(raw * step - 82, 1)} dB` : own ? `${raw} / ${own}` : `${raw}`;
  const percent = top ? ` · ${Math.round((raw / top) * 100)} %` : "";
  return `${db}${percent}`;
}

function volumeGroup(c) {
  const { ci, info } = c;
  const top = info.volume_top ?? info.volume_max ?? 100;
  const rows = [];
  // Receiver maximum volume (the receiver's own limit).
  const mv = ci.val("VLC", {}, "MV");
  if (mv !== undefined) {
    const limited = isNumber(mv);
    const min = Math.ceil(top * 0.3);
    const control = `<span class="vstack">${seg(bind("VLC", {}, "MV"), [["OFF", "No limit"], [limited ? mv : String(top).padStart(3, "0"), "Limit"]], limited ? mv : "OFF", { disabled: dis(c, "VLC", "MV") })}${
      limited ? range(`${bind("VLC", {}, "MV")} data-enc="pad3" data-fmt="vol"`, Number(mv), min, top, 1, volText(c, Number(mv)), { disabled: dis(c, "VLC", "MV"), name: "Receiver maximum volume" }) : ""
    }</span>`;
    rows.push(row("Receiver maximum volume", "vmax", control, { cls: "wide", sub: limited && c.info.volume_db_step ? `${(Number(mv) / 2).toFixed(1)} of 99.5 on the receiver's own scale` : "" }));
  }
  // Home Assistant volume limit (an integration option; 100 % on the card).
  const limit = info.volume_limit ?? top;
  const ceiling = isNumber(mv) ? Math.min(Number(mv), top) : top;
  rows.push(
    row("Home Assistant volume limit", "hamax", range(`data-a="opt-max" data-fmt="ha"`, Math.min(limit, ceiling), Math.max(1, Math.ceil(top * 0.2)), ceiling, 1, volText(c, Math.min(limit, ceiling)), { disabled: !c.admin, name: "Home Assistant volume limit" }), {
      cls: "wide",
      sub: "100 % on the remote card; also caps automations",
    }),
  );
  // Power-on volume.
  const pv = ci.val("VLC", {}, "PV");
  if (pv !== undefined) {
    const last = !isNumber(pv);
    const over = !last && Number(pv) > (info.volume_max ?? top);
    const startAt = last ? "000" : pv;
    rows.push(
      row(
        "Power-on volume",
        "pvol",
        `${seg(bind("VLC", {}, "PV"), [["LST", "Last used"], [isNumber(startAt) && !last ? startAt : String(Math.min(124, top)).padStart(3, "0"), "Fixed"]], last ? "LST" : pv, { disabled: dis(c, "VLC", "PV") })}${
          last ? "" : stepper(stepAt("VLC", {}, "PV", { min: 0, max: top }), volText(c, Number(pv)), { disabled: dis(c, "VLC", "PV"), name: "Power-on volume" })
        }`,
        { cls: last ? "wrap" : "wide", sub: over ? "Above the Home Assistant limit" : "" },
      ),
    );
  }
  rows.push(row("Put volume back after power-on", "restore", sw('data-a="opt-restore"', info.restore_volume !== false, { disabled: !c.admin, name: "Put volume back after power-on" }), { sub: "Home Assistant" }));
  const hp = ci.val("VLC", {}, "HP");
  if (hp !== undefined) rows.push(isNumber(hp) ? ro("Headphone level", "hp", dB1(Number(hp) / 2), "To be confirmed on the receiver") : ro("Headphone level", "hp", hp === "LST" ? "Last used" : "Off"));
  const ml = ci.val("VLC", {}, "ML");
  if (ml !== undefined) rows.push(ro("Mute level", "ml", ml === "-oo" ? "Silent" : /^-\d+$/.test(ml) ? `${signed(Number(ml), 0)} dB` : "Set on the receiver"));
  rows.push(segRow(c, "Volume display", "vd", "VLC", {}, "VD", [["REL", "dB"], ["ABS", "0 to 99.5"]]));
  return grp("Volume limits", wrapRows(rows), { sub: "Percent is the remote card's scale", helpId: "pct" });
}

// ---------------------------------------------------------------- equalizer

function eqGroups(c, ps) {
  const present = c.presentGroups();
  return EQ_GROUPS.filter(([, , group]) => present.has(group));
}
const eqValues = (c, ps, ch) => {
  const rec = c.ci.rec("EQC", { PS: ps, CH: ch });
  if (!rec) return null;
  const count = ch === "SWF" ? 5 : 15;
  return EQ_FIELDS.slice(0, count).map((field) => parseSigned(rec.fields[field]) / 2);
};

function equalizerTab(c) {
  const { ui } = c;
  const ps = `00${ui.eqEdit}`;
  const groups = eqGroups(c, ps);
  if (!groups.length) return "";
  if (!groups.some(([key]) => key === ui.eqGroup)) ui.eqGroup = groups[0][0];
  const stateKey = "select.equalizer";
  const state = entityState(c, stateKey);
  const head = wrapRows([
    state && usable(c, state) ? entSegRow(c, stateKey, "Equalizer in use", "eqs") : "",
    row("Preset to edit", "eqpreset", seg('data-a="eqedit"', [["1", "Preset 1"], ["2", "Preset 2"], ["3", "Preset 3"]], ui.eqEdit), { cls: "wrap" }),
  ]);
  const list = groups
    .map(([key, name]) => {
      const values = eqValues(c, ps, key);
      const used = values ? values.filter((v) => v).length : 0;
      return `<button data-a="eqgroup" data-v="${key}" aria-current="${key === ui.eqGroup}"><span>${esc(name)}</span><small>${values ? (used ? `${used} bands` : "Flat") : "..."}</small></button>`;
    })
    .join("");
  const values = eqValues(c, ps, ui.eqGroup);
  const name = groups.find(([key]) => key === ui.eqGroup)[1];
  let editor = `<div class="empty">Reading the equalizer...</div>`;
  if (values) {
    const used = values.filter((v) => v).length;
    const sub = ui.eqGroup === "SWF";
    const bands = sub ? EQ_BANDS.slice(0, 5) : EQ_BANDS;
    const inUse = state && !isOff(state) && state.state === `preset_${ui.eqEdit}`;
    editor = `<div class="eqwrap"><div class="eqtop"><span class="t">Bands (Hz)${help("eqbands")}</span><span class="chip">${used} of ${EQ_MAX_ACTIVE} bands used</span><button class="btn" data-a="eqflat" ${c.admin ? "" : "disabled"}>${icon("restore", 16)}Flat</button></div>
      <div class="eqbox"><div class="eqscale"><span>+6</span><span>0</span><span>−6</span></div>${geq(`data-a="eqband" data-g="${ui.eqGroup}"`, bands, values, { height: c.narrow ? 200 : 220, disabled: !c.admin })}</div>
      ${inUse || !state ? "" : note(`Preset ${ui.eqEdit} is not in use, so changes are not heard until you choose it above or on an input.`)}</div>`;
  }
  return `${grp("Equalizer", head)}<div class="eqlay"><div class="glist">${list}</div>${grp(`Preset ${ui.eqEdit}: ${name}`, editor, { helpId: "eqgroup" })}</div>`;
}

// ---------------------------------------------------------------- sound area

function audioFormats(c) {
  const { ci } = c;
  const groups = [
    G("Stereo, mono and Dolby", [
      selRow(c, "Stereo assign", "sa", "AKC", ci.first("AKC")?.key ?? {}, "SA", OPTS.stereo),
      segRow(c, "Mono input channel", "mono_in", "MMC", {}, "MI", OPTS.mono),
      bitRow(c, "Loudness management", "lm", "DLC", {}, "LM"),
      c.hasCenter() ? bitRow(c, "Center spread", "cs", "DLC", {}, "CS") : "",
    ]),
    G("DTS and IMAX", [
      bitRow(c, "DTS auto surround", "dtsas", "DTC", {}, "AS"),
      ci.val("DTC", {}, "DC") !== undefined ? ro("Dialog control", "dtsdc", `${signed(parseSigned(ci.val("DTC", {}, "DC")), 0)} dB`) : "",
      segRow(c, "IMAX mode", "imax", "DTC", {}, "IM", [["002", "Auto"], ["001", "On"], ["000", "Off"]]),
      segRow(c, "IMAX settings", "imaxu", "DTC", {}, "IU", [["001", "Auto"], ["000", "Manual"]]),
      ci.val("DTC", {}, "IU") === "000" ? bitRow(c, "IMAX bass feeding", "imaxbf", "DTC", {}, "IB") : "",
    ]),
    c.hasThx()
      ? G("THX", [
          selRow(c, "Back speaker spacing", "thxsp", "TXC", {}, "SS", OPTS.thxsp),
          bitRow(c, "THX subwoofer", "thxsw", "TXC", {}, "TS"),
          bitRow(c, "Boundary gain compensation", "bgc", "TXC", {}, "BG"),
          bitRow(c, "Loudness Plus", "lplus", "TXC", {}, "LP"),
        ])
      : "",
  ];
  return cols(...groups);
}

// ---------------------------------------------------------------- speakers area

const mmName = (mm) => (mm === "OFF" ? "Dirac off" : `Slot ${mm.slice(2)}`);

function mmPicker(c) {
  if (!c.hasDirac) return "";
  const active = c.activeSlot;
  const options = [["OFF", "Dirac off"], ...c.slots.map((n) => [`MM${n}`, `Slot ${n}${`MM${n}` === active ? " •" : ""}`])];
  return row("Settings for", "mm", seg('data-a="mm"', options, c.mm()), { cls: "under", sub: active && active !== "OFF" ? `Slot ${active.slice(2)} is in use now (•)` : "" });
}
function restoreBar(c) {
  const n = c.ci.restorable(c.mm());
  if (!n) return note("These values come from the Dirac Live calibration.", { helpId: "calib" });
  const actions = `<button class="btn" data-a="calib" data-v="keep" ${c.admin ? "" : "disabled"}>Keep</button><button class="btn pri" data-a="calib" data-v="restore" ${c.admin ? "" : "disabled"}>${icon("restore", 16)}Restore</button>`;
  return note(`${n} calibration value${n > 1 ? "s" : ""} changed on ${mmName(c.mm())}.`, { warn: true, action: actions });
}

const levelUnits = (c, id) => parseSigned(c.ci.val("LCC", { MM: c.mm() }, id));
const levelText = (c, id) => dB1(levelUnits(c, id) / 2);
const distText = (c, id) => String(Number(c.ci.val("SDC", { MM: c.mm() }, id) ?? 0));
const xoverSet = (c) => c.ui.xm;
const cocVal = (c, group) => c.ci.val("COC", { MM: c.mm(), XM: xoverSet(c) }, group);

function roomTab(c) {
  const { ui } = c;
  const speakers = c.speakers();
  if (!speakers.length) return "";
  if (!speakers.some((s) => s.id === ui.spk)) ui.spk = speakers[0].id;
  const valueOf = (s) => {
    if (ui.show === "lcc") return levelText(c, s.id);
    if (ui.show === "sdc") return distText(c, s.id);
    return s.id === "SW" || s.id === "S2" ? `LPF ${xoverText(cocVal(c, "LF"))}` : xoverText(cocVal(c, s.group));
  };
  const shows = [["lcc", "Levels"], ["sdc", "Distances"], ["coc", "Crossovers"]].filter(([k]) => ({ lcc: c.ci.has("LCC"), sdc: c.ci.has("SDC"), coc: c.ci.has("COC") })[k]);
  if (!shows.some(([k]) => k === ui.show)) ui.show = shows[0][0];
  const raw = c.ci.changedFields(ui.show.toUpperCase(), c.mm());
  const changed = ui.show === "coc" ? new Set(speakers.filter((s) => raw.has(s.id === "SW" || s.id === "S2" ? "LF" : s.group)).map((s) => s.id)) : raw;
  const roomHtml = room(speakers, { selected: ui.spk, valueOf, changed });
  const s = speakers.find((x) => x.id === ui.spk);
  const cg = s.id === "SW" || s.id === "S2" ? "LF" : s.group;
  const detail = `<div class="spkd"><div class="spkh"><b>${esc(s.name)}</b><span class="chip">${esc(s.short)}</span></div>${wrapRows([
    c.ci.has("LCC") ? levelRow(c, s) : "",
    c.ci.has("SDC") && s.id !== "SW" && s.id !== "S2" ? ro("Distance", "sdc", distText(c, s.id), "To be confirmed on the receiver") : "",
    c.ci.has("COC") ? crossoverRow(c, s, cg) : "",
  ])}</div>`;
  return `${mmPicker(c)}${restoreBar(c)}<div class="roomwrap">${grp("Your room", `<div class="showseg"><span class="muted sm">Show</span>${seg('data-a="show"', shows, ui.show)}</div>${roomHtml}`, { helpId: "calib" })}${grp("Speaker", detail)}</div>`;
}
function levelRow(c, s) {
  const lo = s.id === "SW" || s.id === "S2" ? -30 : -24;
  const changed = c.ci.changedFields("LCC", c.mm()).has(s.id);
  const at = stepAt("LCC", { MM: c.mm() }, s.id, { enc: "signed", min: lo, max: 24 });
  return row("Level", "lcc", stepper(at, levelText(c, s.id), { disabled: dis(c, "LCC", s.id), name: `${s.name} level` }), { cls: changed ? "chg" : "" });
}
function crossoverRow(c, s, cg) {
  const key = { MM: c.mm(), XM: xoverSet(c) };
  if (cg === "LF") {
    const options = OPTS.lpf;
    return segRow(c, "LPF of LFE", "lpf", "COC", key, "LF", options);
  }
  return selRow(c, "Crossover", "coc", "COC", key, cg, OPTS.xover, { sub: "Shared by the pair" });
}

function crossoverTab(c) {
  const have = c.presentGroups();
  const key = { MM: c.mm(), XM: xoverSet(c) };
  const rows = [
    row("Crossover set", "xm", seg('data-a="xm"', [["IND", "Normal"], ["DBC", "With Dirac Bass Control"]], xoverSet(c)), { cls: "under" }),
    ...XOVER_GROUPS.filter(([g]) => have.has(g)).map(([g, name]) => selRow(c, name, null, "COC", key, g, OPTS.xover)),
    segRow(c, "LPF of LFE", "lpf", "COC", key, "LF", OPTS.lpf),
  ];
  return `${mmPicker(c)}${restoreBar(c)}${two(grp("Crossover", wrapRows(rows), { helpId: "coc" }))}`;
}

function layoutTab(c) {
  const cfc = c.ci.first("CFC")?.fields;
  const rows = [];
  if (cfc) {
    const sc = cfc.SC ?? "";
    rows.push(ro("Speaker channels", null, sc.length >= 2 ? `${sc[0]}.${sc[1]}` : ""));
    const sub = Number(cfc.SW ?? 0);
    rows.push(ro("Subwoofer", null, sub >= 2 ? "Yes, two" : sub === 1 ? "Yes, one" : "No"));
    rows.push(ro("Height 1 speakers", null, cfc.H1 !== undefined ? `${heightName(cfc.H1)}${c.ci.has("COC") && !c.presentGroups().has("H1") ? " (not connected)" : ""}` : ""));
    rows.push(ro("Height 2 speakers", null, cfc.H2 !== undefined ? `${heightName(cfc.H2)}${c.ci.has("COC") && !c.presentGroups().has("H2") ? " (not connected)" : ""}` : ""));
    rows.push(ro("Bi-amp", null, cfc.BA === undefined ? "" : cfc.BA === "000" ? "No" : "Yes"));
    rows.push(ro("Impedance", "imp", impedanceText(cfc.IM)));
  }
  const virtualizer = bitRow(c, "Speaker virtualizer", "svc", "SVC", {}, "SV");
  return two(G("Speaker layout", [...rows, virtualizer], { helpId: "layout", sub: "The layout is set on the receiver" }));
}

// ---------------------------------------------------------------- inputs area

const selectorOf = (item) => SELECTOR_BY_CODE[item.code];
const inputKey = (item) => ({ SL: selectorOf(item) });
const shortOf = (item) => SHORT_BY_SELECTOR[selectorOf(item)];

function jackNames(c, item) {
  const sel = selectorOf(item);
  const short = shortOf(item);
  if (!sel) return [];
  const out = [];
  const hic = c.ci.val("HIC", {}, short);
  const dic = c.ci.val("DIC", {}, short);
  const aac = c.ci.val("AAC", {}, short);
  if (c.frontHdmi(item)) out.push("Front HDMI");
  if (hic && hic !== "NON") out.push(optText(OPTS.hic, hic));
  if (dic && dic !== "NON") out.push(optText(OPTS.dic, dic));
  if (aac && aac !== "NON") out.push(optText(OPTS.aac, aac));
  return out;
}

/** The title block of an input: the Home Assistant name, its back-panel name and the receiver's own. */
function inputTitle(item, { big = false } = {}) {
  const sel = selectorOf(item);
  const ha = item.custom || item.name;
  const orig = BACK_NAME[sel];
  return `<span class="it ${big ? "big" : ""}"><span class="in">${esc(ha)}</span>${orig ? `<span class="orig" title="Receiver input">${esc(orig)}</span>` : ""}${item.custom && item.custom !== item.name ? `<span class="also">On the receiver: ${esc(item.name)}</span>` : ""}${item.hidden ? '<span class="chip">Hidden</span>' : ""}</span>`;
}

function inputDetail(c, item) {
  const { ci } = c;
  const sel = selectorOf(item);
  const key = { SL: sel };
  const short = shortOf(item);
  const current = c.remote.sourceCode === item.code;
  const nmc = sel && ci.has("NMC") ? ci.val("NMC", key, "NM") : undefined;
  const orig = BACK_NAME[sel];
  const names = wrapRows([
    orig ? row("Receiver input", "orig", `<span class="orig">${esc(orig)}</span>`, { cls: "ro" }) : "",
    nmc !== undefined ? row("Name on the receiver", "nmc", text(`${bind("NMC", key, "NM")} data-trim="1"`, nmc.trimEnd(), BACK_NAME[sel] ?? "", { disabled: dis(c, "NMC", "NM"), name: "Name on the receiver" })) : "",
    row("Name in Home Assistant", "haname", text(`data-a="haname" data-v="${item.code}"`, item.custom, nmc?.trimEnd() || item.name, { max: 32, disabled: !c.admin, name: "Name in Home Assistant" })),
    row("Shown", "shown", sw(`data-a="hashow" data-v="${item.code}"`, !item.hidden, { disabled: !c.admin || current, name: "Shown" }), { sub: current ? "The current input always shows" : "" }),
  ]);
  if (!sel || !ci.ready) return `<div class="idet"><div class="dh">${inputTitle(item, { big: true })}</div>${cols(grp("Names", names))}</div>`;
  const hasJack = (code) => ci.val(code, {}, short) !== undefined;
  const asOptions = OPTS.as.filter(([k]) => {
    if (k === "HDM") return (hasJack("HIC") && ci.val("HIC", {}, short) !== "NON") || c.frontHdmi(item);
    if (k === "DIG") return hasJack("DIC") && ci.val("DIC", {}, short) !== "NON";
    if (k === "ANA") return hasJack("AAC") && ci.val("AAC", {}, short) !== "NON";
    return sel === "TV";
  });
  const jacks = wrapRows([
    c.frontHdmi(item) ? ro("HDMI input", "hic", "Front panel HDMI") : "",
    hasJack("HIC") ? selRow(c, "HDMI input", "hic", "HIC", {}, short, OPTS.hic) : "",
    hasJack("DIC") ? selRow(c, "Digital audio input", "dic", "DIC", {}, short, OPTS.dic) : "",
    hasJack("AAC") ? selRow(c, "Analog audio input", "aac", "AAC", {}, short, OPTS.aac) : "",
    ci.val("SLC", key, "AS") !== undefined && asOptions.length > 1 ? segRow(c, "Audio select", "as", "SLC", key, "AS", asOptions) : "",
    ci.val("SLC", key, "FX") !== undefined ? ro("PCM fixed mode", "fx", ci.val("SLC", key, "FX") === "OFF" ? "Off" : "On") : "",
  ]);
  const iv = ci.val("IVC", key, "IV");
  const ivRow =
    iv === undefined
      ? ""
      : row(
          "Volume when selected",
          "ivc",
          `${seg(bind("IVC", key, "IV"), [["LST", "Last used"], [isNumber(iv) ? iv : "100", "Fixed"]], isNumber(iv) ? iv : "LST", { disabled: dis(c, "IVC", "IV") })}${
            isNumber(iv) ? stepper(stepAt("IVC", key, "IV", { min: 0, max: c.info.volume_top ?? 200 }), volText(c, Number(iv)), { disabled: dis(c, "IVC", "IV"), name: "Volume when selected" }) : ""
          }`,
          { cls: "wrap" },
        );
  const trig = ci.val("TGC", {}, short);
  const zoneNames = ["Main", "Zone 2", "Zone 3"].slice(0, Math.max(1, c.info.zones?.length ?? 1));
  const trigRow =
    trig === undefined
      ? ""
      : row(
          "12 V trigger",
          "tgc",
          zoneNames.map((z, n) => `<label class="cb"><input type="checkbox" data-a="trig" data-b="TGC||${short}" data-n="${n}" ${trig[n] === "1" ? "checked" : ""} ${dis(c, "TGC", short) ? "disabled" : ""}>${z}</label>`).join(""),
          { cls: "wrap" },
        );
  const behaviour = wrapRows([bitRow(c, "Skip", "isc", "ISC", {}, short), ivRow, selRow(c, "HDMI 4K/8K signal format", "hs", "TOC", key, "HS", OPTS.hs), trigRow]);
  const dirac = c.hasDirac;
  const dl = ci.val("AKC", key, "DL");
  const defaults = wrapRows([
    bitRow(c, "Music Optimizer", "mot", "AKC", key, "MO"),
    segRow(c, "Digital filter", "dgf", "AKC", key, "DF", OPTS.df),
    selRow(c, "Equalizer", "eqi", "AKC", key, "EQ", OPTS.eq),
    bitRow(c, "Standing wave", "stw", "AKC", key, "AS"),
    dirac ? (dl !== undefined ? ro("Dirac Live", "dl", DIRAC_LIVE[dl] ?? "Unknown", "To be confirmed on the receiver") : "") : selRow(c, "AccuEQ", "ae", "AKC", key, "AE", OPTS.ae),
  ]);
  const toneGroups = [grp("Names", names), G("Jacks", jacks), G("Behaviour", behaviour), G("Sound defaults", defaults, { helpId: "akc" })];
  return `<div class="idet"><div class="dh">${inputTitle(item, { big: true })}</div>${cols(...toneGroups)}</div>`;
}

function inputsTab(c) {
  const items = c.info.inputs ?? [];
  if (!items.length) return "";
  const { ui } = c;
  const item = items.find((i) => i.code === ui.input) ?? items[0];
  const list = `<div class="ilist">${items
    .map(
      (i) => `<button data-a="pick" data-v="${i.code}" aria-current="${!c.narrow && i.code === item.code}">
      <span class="im">${inputTitle(i)}<span class="js">${esc(jackNames(c, i).join(" · ") || (c.ci.ready && SELECTOR_BY_CODE[i.code] ? "No jacks to assign" : ""))}</span></span>${icon("right", 20)}</button>`,
    )
    .join("")}</div>`;
  const detail = inputDetail(c, item);
  if (c.narrow) return ui.inDetail ? `<div class="idet"><button class="back" data-a="back">${icon("left", 20)}All inputs</button>${detail}</div>` : list;
  return `<div class="md">${list}${detail}</div>`;
}

function modesTab(c) {
  const modes = c.info.listening_modes ?? [];
  if (!modes.length) return "";
  const intro = note("Empty name: the receiver's own name. Once a mode is renamed, the badge keeps the receiver's name visible. The remote card lists only the modes the current signal allows.", { helpId: "modes" });
  const groups = MODE_GROUPS.map(([key, title]) => {
    const list = modes.filter((m) => (m.group || "other") === key);
    if (!list.length) return "";
    const open = c.ui.modesOpen.has(key);
    const renamed = list.filter((m) => m.custom).length;
    const hidden = list.filter((m) => m.hidden).length;
    const summary = [`${list.length} mode${list.length === 1 ? "" : "s"}`, renamed ? `${renamed} renamed` : "", hidden ? `${hidden} hidden` : ""].filter(Boolean).join(", ");
    const body = open
      ? list
          .map(
            (m) => `<div class="row"><span class="lb"><span class="t it"><span class="in">${esc(m.custom || m.name)}</span>${m.custom ? `<span class="orig">${esc(m.name)}</span>` : ""}${m.hidden ? '<span class="chip">Hidden</span>' : ""}</span></span>
      <span class="ct"><input class="txt" data-a="modename" data-v="${m.code}" value="${esc(m.custom)}" placeholder="${esc(m.name)}" maxlength="32" aria-label="Name for ${esc(m.name)}" ${c.admin ? "" : "disabled"}>${sw(`data-a="modeshow" data-v="${m.code}"`, !m.hidden, { disabled: !c.admin, name: `Show ${m.name}` })}</span></div>`,
          )
          .join("")
      : "";
    return `<section class="grp modes fold ${open ? "open" : ""}"><header class="gh" data-a="fold" data-v="${key}" role="button" tabindex="0" aria-expanded="${open}"><span class="gt">${title}</span><span class="muted sm">${esc(summary)}</span><span class="chev">${icon("down")}</span></header><div class="gb">${body}</div></section>`;
  }).join("");
  return `${intro}${cols(groups)}`;
}

// ---------------------------------------------------------------- video and HDMI

function tvTab(c) {
  const k = c.ci.first("TOC")?.key ?? {};
  const rows = [
    segRow(c, "HDMI out", "ho", "TOC", k, "HO", [["001", "Main"], ["002", "Sub"], ["003", "Main + Sub"]]),
    segRow(c, "Dolby Vision", "dv", "TOC", k, "DV", [["001", "Main"], ["002", "Sub"], ["000", "Off"]]),
    segRow(c, "Upscaling", "us", "TOC", k, "US", [["000", "Off"], ["001", "Auto"]]),
    segRow(c, "Super resolution", "sr", "TOC", k, "SR", [["000", "Off"], ["001", "1"], ["002", "2"], ["003", "3"]]),
    c.zones() > 1 ? segRow(c, "Zone 2 HDMI", "zh", "TOC", k, "ZH", [["000", "Not used"], ["001", "Used"]]) : "",
    selRow(c, "Menu language", "lg", "TOC", k, "LG", OPTS.lang),
    bitRow(c, "Show changes on TV", "od", "TOC", k, "OD"),
    segRow(c, "Mini player on TV", "mo", "TOC", k, "MO", [["001", "Always on"], ["000", "Auto off"]]),
    segRow(c, "Screen saver", "ss", "TOC", k, "SS", [["000", "Off"], ["003", "3 min"], ["005", "5 min"], ["010", "10 min"]]),
  ];
  return two(G("TV out and on-screen menu", rows));
}
function hdmiTab(c) {
  const rows = [
    bitRow(c, "HDMI CEC", "cec", "HDC", {}, "CE"),
    bitRow(c, "ARC / eARC", "arc", "HDC", {}, "AR"),
    segRow(c, "Audio to TV", "ao", "HDC", {}, "AO", [["000", "Off"], ["001", "On"], ["002", "Auto"]]),
    selRow(c, "Standby through", "ht", "HDC", {}, "HT", [["000", "Off"], ["AUT", "Auto"]]),
    bitRow(c, "Auto lip sync", "ls", "HDC", {}, "LS"),
  ];
  return two(G("HDMI control", rows));
}

// ---------------------------------------------------------------- zones

function zoneGroup(c, n) {
  const key = { ZN: `00${n}` };
  const zone = `zone${n}`;
  const rec = c.ci.rec("MZC", key);
  if (!rec) return "";
  const top = c.info.zone_volume?.[zone]?.max ?? 80;
  const mv = rec.fields.MV;
  const pv = rec.fields.PV;
  const limited = isNumber(mv);
  const fixed = isNumber(pv);
  const rows = [
    segRow(c, "Output level", "zo", "MZC", key, "ZO", [["000", "Fixed"], ["001", "Variable"]]),
    mv === undefined
      ? ""
      : row(
          "Maximum volume",
          "zmv",
          `<span class="vstack">${seg(bind("MZC", key, "MV"), [["OFF", "No limit"], [limited ? mv : String(top).padStart(3, "0"), "Limit"]], limited ? mv : "OFF", { disabled: dis(c, "MZC", "MV") })}${
            limited ? range(`${bind("MZC", key, "MV")} data-enc="pad3" data-fmt="zone${n}"`, Number(mv), 1, top, 1, volText(c, Number(mv), { zone }), { disabled: dis(c, "MZC", "MV"), name: "Maximum volume" }) : ""
          }</span>`,
          { cls: limited ? "wide" : "wrap" },
        ),
    pv === undefined
      ? ""
      : row(
          "Power-on volume",
          "zpv",
          `${seg(bind("MZC", key, "PV"), [["LST", "Last used"], [fixed ? pv : "030", "Fixed"]], fixed ? pv : "LST", { disabled: dis(c, "MZC", "PV") })}${
            fixed ? stepper(stepAt("MZC", key, "PV", { min: 0, max: top }), volText(c, Number(pv), { zone }), { disabled: dis(c, "MZC", "PV"), name: "Power-on volume" }) : ""
          }`,
          { cls: fixed ? "wide" : "wrap" },
        ),
  ];
  return G(`Zone ${n}`, rows, { sub: rec.fields.ZO === "000" ? "Fixed output: volume set on the zone amplifier" : "" });
}
function zonesTab(c) {
  return cols(zoneGroup(c, 2), c.zones() > 2 ? zoneGroup(c, 3) : "");
}
function zoneOptions(c) {
  const zoneNames = ["Main", "Zone 2", "Zone 3"].slice(0, c.zones());
  const tgc = c.ci.val("TGC", {}, "ZN");
  const follow =
    tgc === undefined
      ? ""
      : row("12 V trigger follows", "trig", zoneNames.map((z, n) => `<label class="cb"><input type="checkbox" data-a="trig" data-b="TGC||ZN" data-n="${n}" ${tgc[n] === "1" ? "checked" : ""} ${dis(c, "TGC", "ZN") ? "disabled" : ""}>${z}</label>`).join(""), { cls: "wrap" });
  const pz = segRow(c, "Remote play zone", "pz", "PZC", {}, "PZ", [["000", "Auto"], ["001", "Main"], ["002", "Zone 2"], ["003", "Zone 3"]].slice(0, c.zones() + 1));
  return two(G("Zone options", [pz, follow]));
}

// ---------------------------------------------------------------- system

function powerTab(c) {
  const sonos = c.ci.has("WSC") && c.ci.records("WSC").length ? ro("Works with Sonos", "sonos", "Not linked") : "";
  return two(
    G("Power", [
      bitRow(c, "Auto standby", "ap", "APC", {}, "AP"),
      bitRow(c, "Auto standby with standby through", "aph", "APC", {}, "HT"),
      bitRow(c, "USB power in standby", "usb", "APC", {}, "PO"),
      bitRow(c, "Bluetooth wake-up", "wu", "APC", {}, "WU"),
      c.ci.val("APC", {}, "NS") !== undefined ? ro("Network standby", "ns", c.ci.val("APC", {}, "NS") === "001" ? "On" : "Off", "Needed by Home Assistant") : "",
      sonos,
    ]),
  );
}
function bluetoothTab(c) {
  const tx = c.ci.val("BTC", {}, "BT");
  const rows = [
    bitRow(c, "Bluetooth receiver", "btr", "BTC", {}, "BR"),
    c.ci.val("BTC", {}, "BR") === "001" ? bitRow(c, "Auto input change", "btai", "BTC", {}, "DC") : "",
    c.ci.val("BTC", {}, "BR") === "001" ? bitRow(c, "Auto reconnect", "btrc", "BTC", {}, "AR") : "",
    segRow(c, "Bluetooth transmitter", "btt", "BTC", {}, "BT", [["000", "Off"], ["001", "On"], ["002", "Main and transmitter"]]),
    tx !== undefined && tx !== "000" ? bitRow(c, "aptX HD", "aptx", "BTC", {}, "UA") : "",
    tx !== undefined && tx !== "000" ? bitRow(c, "Low latency", "btll", "BTC", {}, "LL") : "",
    tx !== undefined && tx !== "000" ? segRow(c, "Bluetooth output level", "btol", "BTC", {}, "OL", [["001", "Variable"], ["000", "Fixed"]]) : "",
  ];
  return two(G("Bluetooth", rows));
}
function displayTab(c) {
  const dimmer = entSegRow(c, "select.dimmer", "Dimmer", "dim");
  const lk = c.ci.val("LKC", {}, "LK");
  const rows = [
    dimmer,
    ro("Front panel lock", "kyl", c.ci.val("LKC", {}, "KY") === undefined ? "" : c.ci.val("LKC", {}, "KY") === "000" ? "Off" : "On", "Set on the receiver"),
    ro("Remote control lock", "irl", c.ci.val("LKC", {}, "IR") === undefined ? "" : c.ci.val("LKC", {}, "IR") === "000" ? "Off" : "On", "Set on the receiver"),
    lk !== undefined ? ro("Setup lock", "lk", lk === "000" ? "Unlocked" : "Locked") : "",
    segRow(c, "Remote ID", "rid", "RMC", {}, "ID", [["001", "1"], ["002", "2"], ["003", "3"]]),
    bitRow(c, "Update notice", "un", "UDC", {}, "UN"),
  ];
  return two(G(c.ci.ready ? "Display, remote and lock" : "Display", rows, { cls: c.on ? "" : "dim" }));
}

// ---------------------------------------------------------------- remote area and status

const kv = (k, v, helpId) => (v === undefined || v === "" ? "" : `<div class="kv"><span>${esc(k)}${helpId ? help(helpId) : ""}</span><b>${esc(v)}</b></div>`);
const kvMono = (k, v, helpId) => (v === undefined || v === "" ? "" : `<div class="kv"><span>${esc(k)}${helpId ? help(helpId) : ""}</span><b class="mono">${esc(v)}</b></div>`);

function statusTiles(c) {
  const { remote, info, hass } = c;
  const tiles = [];
  const temp = entityState(c, "sensor.temperature");
  if (temp) {
    const value = Number(temp.state);
    const known = !isOff(temp) && Number.isFinite(value);
    const hist = (c.hist ?? []).filter((n) => Number.isFinite(n));
    const f = Math.round((value * 9) / 5 + 32);
    tiles.push(`<div class="tile"><div class="th">${icon("temp", 18)}<span>Temperature</span>${help("temp")}</div>
      <div class="big">${known ? `${value} °C` : "Off"}<small>${known ? `${f} °F` : "Read while on"}</small></div>
      ${spark(hist)}${hist.length > 1 ? `<div class="muted sm">Last 24 hours · lowest ${Math.min(...hist)} °C, highest ${Math.max(...hist)} °C</div>` : ""}</div>`);
  }
  const on = c.on;
  const audio = entityState(c, "sensor.audio_input");
  const video = entityState(c, "sensor.video_input");
  const display = entityState(c, "sensor.front_display");
  const shown = (s) => (s && !isOff(s) ? s.state : "");
  tiles.push(`<div class="tile"><div class="th">${icon("power", 18)}<span>Now</span></div>
    ${kv("State", on ? "On" : "Standby")}${on ? `${kv("Input", remote.source)}${kv("Listening mode", remote.mode)}${kv("Audio", shown(audio) || "No signal")}${video ? kv("Video", shown(video) || "No video") : ""}${display && !isOff(display) ? kvMono("Front display", display.state, "display") : ""}` : ""}</div>`);
  const device = hass.devices?.[c.deviceId];
  const model = [device?.manufacturer, info.model].filter(Boolean).join(" ");
  tiles.push(`<div class="tile"><div class="th">${icon("receiver", 18)}<span>Receiver</span></div>
    ${kv("Model", model)}${kvMono("Firmware", info.firmware ?? device?.sw_version, "firmware")}${kvMono("Address", info.host)}${kv("Integration", info.version)}</div>`);
  const sp = c.ci.ready ? c.layoutText() : "";
  const zonesOn = ["zone2", "zone3"].filter((z) => info.zones?.includes(z));
  const zoneText = zonesOn.length ? zonesOn.map((z) => `Zone ${z.slice(4)} ${remote.state(`media_player.${z}`)?.state === "on" ? "on" : "off"}`).join(", ") : "Main only";
  const hidden = c.hiddenCount();
  tiles.push(`<div class="tile"><div class="th">${icon("speaker", 18)}<span>Setup</span></div>
    ${kv("Speakers", sp)}${c.hasDirac ? kv("Dirac Live", `${c.activeSlot && c.activeSlot !== "OFF" ? `Slot ${c.activeSlot.slice(2)} in use` : "Off"} · ${c.slots.length} filled`) : ""}${kv("Zones", zoneText)}${hidden ? kv("Settings not shown", String(hidden), "hidden") : ""}</div>`);
  return tiles;
}

/** What stands beside the remote card: tone and levels, and the status tiles. */
export const remoteSide = (c) => `${toneGroup(c)}<div class="tiles">${statusTiles(c).join("")}</div>`;
function remoteArea(c) {
  return `<div class="remote"><div class="cardhost" data-cardhost></div><div class="rside">${remoteSide(c)}</div></div>`;
}

// ---------------------------------------------------------------- the area list

const DESC = {
  remote: "The same remote card as on your dashboards, and what the receiver reports about itself.",
  sound: "How the receiver sounds right now, the equalizer and the options for Dolby, DTS, IMAX and THX tracks.",
  speakers: "Levels, distances and crossovers from the Dirac Live calibration. Tap a speaker.",
  inputs: "Names, jacks and the defaults each input uses.",
  video: "Picture output, the on-screen menu and HDMI control.",
  zones: "Other rooms connected to the receiver.",
  system: "Volume limits, power, Bluetooth, the front display and locks.",
};

/** The areas this receiver has: [key, title, icon, summary, [[tab, title]]]. */
export function areaList(c) {
  const { ci } = c;
  const full = ci.ready;
  const any = (...codes) => codes.some((code) => ci.has(code));
  const areas = [["remote", "Remote", "remote", c.on ? `Remote and status${c.tempText ? ` · ${c.tempText}` : ""}` : "Remote and status", []]];
  const soundTabs = [["tone", "Tone and options"]];
  if (full && any("EQC") && c.presentGroups().size) soundTabs.push(["eq", "Equalizer"]);
  if (full && any("AKC", "MMC", "DLC", "DTC", "TXC")) soundTabs.push(["formats", "Audio formats"]);
  const eqState = entityState(c, "select.equalizer");
  areas.push(["sound", "Sound", "eq", `${eqState && !isOff(eqState) ? `Equalizer ${eqState.state === "off" ? "off" : eqState.state.replace("_", " ")}` : "Tone and options"}`, soundTabs]);
  if (full && any("LCC", "SDC", "COC", "CFC")) {
    const tabs = [];
    if (any("LCC", "SDC", "COC")) tabs.push(["room", "Room"]);
    if (any("COC")) tabs.push(["xover", "Crossover"]);
    if (any("CFC", "SVC")) tabs.push(["layout", "Layout"]);
    areas.push(["speakers", "Speakers", "speaker", `${c.layoutText()}${c.hasDirac && c.activeSlot && c.activeSlot !== "OFF" ? ` · Dirac slot ${c.activeSlot.slice(2)}` : ""}`, tabs]);
  }
  const hiddenInputs = (c.info.inputs ?? []).filter((i) => i.hidden).length;
  const inputTabs = [];
  if ((c.info.inputs ?? []).length) inputTabs.push(["inputs", "Inputs"]);
  if ((c.info.listening_modes ?? []).length) inputTabs.push(["modes", "Listening modes"]);
  areas.push(["inputs", "Inputs", "input", `${(c.info.inputs ?? []).length} inputs, ${hiddenInputs} hidden`, inputTabs]);
  if (full && any("TOC", "HDC")) {
    const tabs = [];
    if (any("TOC")) tabs.push(["tv", "TV out"]);
    if (any("HDC")) tabs.push(["hdmi", "HDMI control"]);
    const ho = ci.shared("TOC", "HO");
    areas.push(["video", "Video and HDMI", "tv", `${ho ? `HDMI out ${{ "001": "Main", "002": "Sub", "003": "Main + Sub" }[ho] ?? ""}` : "TV out"}${ci.val("HDC", {}, "CE") ? ` · CEC ${ci.val("HDC", {}, "CE") === "001" ? "on" : "off"}` : ""}`, tabs]);
  }
  if (full && c.zones() > 1 && any("MZC", "PZC", "TGC")) {
    const tabs = [];
    if (any("MZC")) tabs.push(["zones", "Zones"]);
    if (any("PZC", "TGC")) tabs.push(["zopt", "Options"]);
    areas.push(["zones", "Zones", "zones", `Zone 2${c.zones() > 2 ? " and 3" : ""}`, tabs]);
  }
  const sysTabs = [["volume", "Volume"]];
  if (full && any("APC", "WSC")) sysTabs.push(["power", "Power"]);
  if (full && any("BTC")) sysTabs.push(["bt", "Bluetooth"]);
  if (full || entityState(c, "select.dimmer")) sysTabs.push(["display", "Display and lock"]);
  const mv = ci.val("VLC", {}, "MV");
  areas.push(["system", "System", "cog", `Max ${isNumber(mv) ? volText(c, Number(mv)).split(" \u00b7 ")[0] : "no limit"}${ci.val("APC", {}, "AP") ? ` · Auto standby ${ci.val("APC", {}, "AP") === "001" ? "on" : "off"}` : ""}`, sysTabs]);
  return areas.filter((a) => a[0] === "remote" || a[4].length);
}

export const AREA_DESC = DESC;

/** Which configuration families an area tab needs, so the page reads them when it opens. */
export const NEEDS = {
  "sound/formats": [["AKC"], ["MMC"], ["DLC"], ["DTC"], ["TXC"]],
  "speakers/room": [["LCC"], ["SDC"], ["COC"], ["CFC"]],
  "speakers/xover": [["LCC"], ["SDC"], ["COC"], ["CFC"]],
  "speakers/layout": [["CFC"], ["SVC"], ["LCC"], ["SDC"], ["COC"]],
  "inputs/inputs": [["NMC"], ["SLC"], ["HIC"], ["DIC"], ["AAC"], ["ISC"], ["IVC"], ["TOC"], ["AKC"], ["TGC"]],
  "video/tv": [["TOC"]],
  "video/hdmi": [["HDC"]],
  "zones/zones": [["MZC"]],
  "zones/zopt": [["PZC"], ["TGC"]],
  "system/volume": [["VLC"]],
  "system/power": [["APC"], ["WSC"]],
  "system/bt": [["BTC"]],
  "system/display": [["LKC"], ["RMC"], ["UDC"]],
  "remote/": [["CFC"], ["LCC"], ["SDC"]],
};

/** The content of one area tab. */
export function renderTab(c, area, tab) {
  switch (`${area}/${tab}`) {
    case "remote/":
      return remoteArea(c);
    case "sound/tone":
      return cols(toneGroup(c), soundOptions(c));
    case "sound/eq":
      return equalizerTab(c);
    case "sound/formats":
      return audioFormats(c);
    case "speakers/room":
      return roomTab(c);
    case "speakers/xover":
      return crossoverTab(c);
    case "speakers/layout":
      return layoutTab(c);
    case "inputs/inputs":
      return inputsTab(c);
    case "inputs/modes":
      return modesTab(c);
    case "video/tv":
      return tvTab(c);
    case "video/hdmi":
      return hdmiTab(c);
    case "zones/zones":
      return zonesTab(c);
    case "zones/zopt":
      return zoneOptions(c);
    case "system/volume":
      return two(volumeGroup(c));
    case "system/power":
      return powerTab(c);
    case "system/bt":
      return bluetoothTab(c);
    case "system/display":
      return displayTab(c);
    default:
      return "";
  }
}

/** How many of the receiver's undocumented fields the page leaves out (shown with a "?"). */
export function hiddenCount(ci) {
  let count = 0;
  for (const [code, names] of Object.entries(HIDDEN_FIELDS)) {
    const family = ci.fam(code);
    if (!family) continue;
    count += names.filter((name) => name in (family.fields ?? {})).length;
  }
  return count;
}
