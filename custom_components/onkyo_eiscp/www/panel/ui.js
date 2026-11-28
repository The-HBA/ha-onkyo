// Building blocks of the sidebar page: icons, rows and controls as HTML strings, the graphic
// equalizer, the room view and the temperature sparkline. Every control carries its action in
// `data-*` attributes (`at`), which the page's one event handler reads.

// Imports carry the page's version query, so every file comes from one release (a stale cached
// copy of one file cannot meet the new copy of another).
const VERSION = new URL(import.meta.url).search;
const { esc, ICONS } = await import(new URL(`../shared.js${VERSION}`, import.meta.url).href);

export { esc };

const EXTRA_ICONS = {
  eq: "M10,20H14V4H10V20M4,20H8V12H4V20M16,9V20H20V9H16Z",
  input: "M18,7V10H17V11H16V12H8V11H7V10H6V7H18M20,5H4V11H5V12H6V13H7V14H17V13H18V12H19V11H20V5Z",
  tv: "M21,17H3V5H21M21,3H3A2,2 0 0,0 1,5V17A2,2 0 0,0 3,19H8V21H16V19H21A2,2 0 0,0 23,17V5A2,2 0 0,0 21,3Z",
  zones: "M12,5.69L17,10.19V18H15V12H9V18H7V10.19L12,5.69M12,3L2,12H5V20H11V14H13V20H19V12H22",
  temp: "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z",
  restore: "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z",
  alert: "M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z",
  dash: "M13,3V9H21V3M13,21H21V11H13M3,21H11V15H3M3,13H11V3H3V13Z",
  receiver: "M2,7H22V17H2V7M4,9V15H13V9H4M17.5,10A2,2 0 0,0 15.5,12A2,2 0 0,0 17.5,14A2,2 0 0,0 19.5,12A2,2 0 0,0 17.5,10Z",
};
export const icon = (name, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${EXTRA_ICONS[name] ?? ICONS[name] ?? ""}"/></svg>`;

const MINUS = "−";
/** A signed number with a real minus sign: +1.5, 0.0, −2.0. */
export const signed = (n, d = 1) => (n > 0 ? "+" : n < 0 ? MINUS : "") + Math.abs(n).toFixed(d);

// ---------------------------------------------------------------- rows and groups

export const help = (id) => `<button class="hq" data-a="help" data-id="${id}" aria-label="What is this?" aria-expanded="false">?</button>`;
const label = (text, helpId, sub) =>
  `<span class="lb"><span class="t">${typeof text === "string" && text.startsWith("<") ? text : esc(text)}${helpId ? help(helpId) : ""}</span>${sub ? `<span class="s">${esc(sub)}</span>` : ""}</span>`;
/** One setting: label, "?", control on the right. */
export const row = (text, helpId, control, { sub = "", cls = "" } = {}) =>
  `<div class="row ${cls}">${label(text, helpId, sub)}<span class="ct">${control}</span></div>`;

export const grp = (title, body, { helpId, sub, actions = "", cls = "" } = {}) =>
  `<section class="grp ${cls}"><header class="gh"><span class="gt">${esc(title)}${helpId ? help(helpId) : ""}</span>${sub ? `<span class="gs">${esc(sub)}</span>` : ""}<span class="ga">${actions}</span></header><div class="gb">${body}</div></section>`;

export const note = (text, { warn = false, helpId = "", action = "" } = {}) =>
  `<div class="note ${warn ? "warn" : ""}">${icon(warn ? "alert" : "info", 18)}<span>${esc(text)}${helpId ? help(helpId) : ""}</span>${action}</div>`;

// ---------------------------------------------------------------- controls

/** Segmented choice. `options`: [[value, text]]. `at`: data attributes shared by the buttons. */
export const seg = (at, options, value, { cls = "", disabled = false } = {}) =>
  `<span class="seg ${cls}" role="group">${options
    .map(([v, t]) => `<button ${at} data-v="${esc(v)}" aria-pressed="${String(v) === String(value)}" ${disabled ? "disabled" : ""}>${esc(t)}</button>`)
    .join("")}</span>`;

export const sw = (at, on, { disabled = false, name = "" } = {}) =>
  `<button class="sw" role="switch" ${at} aria-checked="${!!on}" ${name ? `aria-label="${esc(name)}"` : ""} ${disabled ? "disabled" : ""}></button>`;

export const stepper = (at, text, { disabled = false, name = "", hold = true } = {}) =>
  `<span class="stp"><button ${at} data-d="-1" ${hold ? "data-rep" : ""} aria-label="${esc(name)} down" ${disabled ? "disabled" : ""}>${icon("minus", 18)}</button><output>${esc(text)}</output><button ${at} data-d="1" ${hold ? "data-rep" : ""} aria-label="${esc(name)} up" ${disabled ? "disabled" : ""}>${icon("plus", 18)}</button></span>`;

export const select = (at, options, value, { disabled = false, name = "" } = {}) => {
  const list = options.some(([v]) => String(v) === String(value)) || value === undefined ? options : [...options, [value, "Other (set on the receiver)"]];
  return `<select class="sel" ${at} ${name ? `aria-label="${esc(name)}"` : ""} ${disabled ? "disabled" : ""}>${list
    .map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(t)}</option>`)
    .join("")}</select>`;
};

export const range = (at, value, min, max, step, text, { disabled = false, name = "" } = {}) =>
  `<span class="rng"><input type="range" ${at} min="${min}" max="${max}" step="${step}" value="${value}" ${name ? `aria-label="${esc(name)}"` : ""} ${disabled ? "disabled" : ""}><output>${esc(text)}</output></span>`;

export const text = (at, value, placeholder, { max = 13, disabled = false, name = "" } = {}) =>
  `<input class="txt" ${at} value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${max}" ${name ? `aria-label="${esc(name)}"` : ""} ${disabled ? "disabled" : ""}>`;

/** Graphic equalizer: one vertical slider per band, the curve drawn through the knobs. */
export function geq(at, bands, values, { min = -6, max = 6, step = 0.5, height = 180, disabled = false } = {}) {
  const n = bands.length;
  const pts = values.map((v, i) => [((i + 0.5) / n) * 100, (1 - (v - min) / (max - min)) * 100]);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ");
  return `<div class="geq" style="--eqh:${height}px">
    <div class="zero" style="top:${22 + height / 2}px"></div>
    <svg class="curve" style="top:22px;height:${height}px;width:100%" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="var(--primary-color)" stroke-width="2" vector-effect="non-scaling-stroke" opacity=".55"/></svg>
    ${bands
      .map(
        (b, i) => `<div class="band"><span class="v ${values[i] ? "nz" : ""}">${values[i] ? signed(values[i], 1) : "0"}</span>
      <input type="range" ${at} data-i="${i}" min="${min}" max="${max}" step="${step}" value="${values[i]}" aria-label="${esc(b)} Hz" ${disabled ? "disabled" : ""}>
      <span class="f">${esc(b)}</span></div>`,
      )
      .join("")}</div>`;
}

const SPOT = {
  FL: [95, 48], CT: [180, 36], FR: [265, 48], SL: [34, 160], SR: [326, 160], BL: [120, 262], BR: [240, 262],
  HL: [125, 105], HR: [235, 105], "2L": [125, 210], "2R": [235, 210], SW: [318, 98], S2: [42, 98],
};

/** Top view of the room: screen at the top, you in the middle, the speakers you can tap. */
export function room(speakers, { selected, valueOf, changed = new Set() }) {
  const W = 360;
  const H = 300;
  const parts = speakers.map((s) => {
    const [x, y] = SPOT[s.id];
    const r = s.id === "SW" || s.id === "S2" ? 17 : 19;
    return `<g class="spk ${s.id === selected ? "on" : ""} ${changed.has(s.id) ? "chg" : ""}" data-a="spk" data-v="${s.id}" role="button" tabindex="0" aria-label="${esc(s.name)}">
      <line class="ray" x1="180" y1="170" x2="${x}" y2="${y}"/>
      <circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}">${esc(s.short)}</text>
      <text class="val" x="${x}" y="${y + r + 11}">${esc(valueOf(s))}</text></g>`;
  });
  return `<svg class="room" viewBox="0 0 ${W} ${H + 10}" role="group" aria-label="Speakers, seen from above">
    <rect class="wall" x="4" y="4" width="${W - 8}" height="${H}" rx="10"/>
    <rect class="screen" x="120" y="8" width="120" height="8" rx="3"/>
    ${parts.join("")}
    <rect class="seat" x="160" y="158" width="40" height="26" rx="8"/><text x="180" y="200" class="val">You</text>
  </svg>`;
}

export function spark(values, { w = 300, h = 48 } = {}) {
  if (values.length < 2) return "";
  const lo = Math.min(...values) - 1;
  const hi = Math.max(...values) + 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - lo) / (hi - lo)) * h]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${d} L${w},${h} L0,${h} Z"/><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}
