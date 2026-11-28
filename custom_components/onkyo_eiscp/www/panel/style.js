// The look of the sidebar page (DESIGN.md "Sidebar page"): Home Assistant theme variables only,
// groups as bordered cards on the card background, underline sub-tabs, chips on a phone.
// `.narrow` on the root is the phone layout; `.navtop` puts the areas in a tab row on top.

export const PANEL_STYLE = `
:host{display:block;height:100%;overflow:auto;background:var(--primary-background-color);color:var(--primary-text-color);
  font:14px/1.4 var(--ha-font-family-body,Roboto,system-ui,sans-serif);-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}
button,input,select{font:inherit;color:inherit}
svg{display:block;flex:none}
.k{
  --r:var(--ha-card-border-radius,12px);--ir:calc(var(--r) - 3px);
  --ctl:color-mix(in srgb,var(--disabled-color,#6f6f6f) 22%,transparent);
  --hov:color-mix(in srgb,var(--primary-text-color) 10%,transparent);
  --sel:color-mix(in srgb,var(--primary-color) 20%,transparent);
  --inset:color-mix(in srgb,var(--primary-text-color) 4%,transparent);
  --bg:var(--ha-card-background,var(--card-background-color));
  --ok:var(--success-color,#43a047);--warn:var(--warning-color,#ffa600);
  min-height:100%;display:flex;flex-direction:column}

/* toolbar */
.tb{height:56px;flex:none;display:flex;align-items:center;gap:8px;padding:0 12px 0 4px;background:var(--app-header-background-color,var(--card-background-color));color:var(--app-header-text-color,var(--primary-text-color));border-bottom:1px solid var(--divider-color);position:sticky;top:0;z-index:10}
.tb .menu{width:48px;height:48px;display:none;place-items:center;color:var(--secondary-text-color);background:none;border:0;cursor:pointer;border-radius:50%}
.narrow.hasmenu .tb .menu{display:grid}
.tb h1{font-size:20px;font-weight:400;margin:0 8px 0 12px;white-space:nowrap}
.narrow.hasmenu .tb h1{margin-left:4px}
.tb .sp{flex:1}
.stat{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 12px;border-radius:16px;background:var(--ctl);font-size:13px;white-space:nowrap}
.stat .dot,.rx .dot{width:8px;height:8px;border-radius:50%;background:var(--ok)}
.stat .dot.sb,.rx .dot.sb{background:var(--disabled-color)}
.narrow .stat{display:none}
.rx{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 10px 0 12px;border-radius:20px;border:1px solid var(--divider-color);background:none;cursor:pointer;max-width:100%}
.rx small{color:var(--secondary-text-color)}
.narrow .rx small{display:none}
.rx span.nm{max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.navbtn,.rxwrap{position:relative}
.rxwrap{display:inline-block}
.narrow .navbtn{display:none}
.pmenu{position:absolute;right:0;top:44px;z-index:40;min-width:260px;background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:12px;padding:6px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.pmenu .h{font-size:12px;color:var(--secondary-text-color);padding:6px 10px 4px}
.pmenu button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;padding:10px;border-radius:8px;cursor:pointer;text-align:left}
.pmenu button:hover{background:var(--hov)}
.pmenu button[aria-checked="true"],.pmenu button[aria-current="true"]{background:var(--sel)}
.pmenu small{display:block;color:var(--secondary-text-color);font-size:12px}
.pmenu .m{display:flex;flex-direction:column}
.pmenu .dot{width:8px;height:8px;border-radius:50%;background:var(--ok);flex:none}
.pmenu .dot.sb{background:var(--disabled-color)}
.ico{width:36px;height:36px;border-radius:50%;border:0;background:none;display:grid;place-items:center;cursor:pointer;color:var(--secondary-text-color)}
.ico:hover{background:var(--hov)}

/* areas */
.atabs{display:flex;gap:2px;padding:0 16px;border-bottom:1px solid var(--divider-color);background:var(--app-header-background-color,var(--card-background-color));overflow-x:auto;scrollbar-width:none}
.atabs button{border:0;background:none;height:48px;padding:0 14px;display:flex;align-items:center;gap:8px;color:var(--secondary-text-color);font-weight:500;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}
.atabs button[aria-selected="true"]{color:var(--primary-text-color);border-bottom-color:var(--primary-color)}
.atabs button[aria-selected="true"] svg{color:var(--primary-color)}
.atabs .sep{width:1px;background:var(--divider-color);margin:12px 6px;flex:none}
.body{display:grid;grid-template-columns:248px minmax(0,1fr);flex:1;min-height:0}
.navtop .body{grid-template-columns:1fr}
.navtop .rail{display:none}
.navtop .content{max-width:1240px;width:100%;margin:0 auto}
.narrow .body{grid-template-columns:1fr;grid-template-rows:auto 1fr;align-content:start}
.rail{border-right:1px solid var(--divider-color);padding:10px 8px;display:flex;flex-direction:column;gap:2px;background:var(--bg)}
.rail button{display:grid;grid-template-columns:24px 1fr;column-gap:14px;align-items:center;text-align:left;border:0;background:none;padding:9px 12px;border-radius:10px;cursor:pointer}
.rail button:hover{background:var(--hov)}
.rail button[aria-current="true"]{background:var(--sel)}
.rail button[aria-current="true"] svg{color:var(--primary-color)}
.rail svg{color:var(--secondary-text-color);grid-row:span 2}
.rail .t{font-weight:500}
.rail .s{font-size:12px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rail hr{border:0;border-top:1px solid var(--divider-color);margin:6px 8px;width:auto}
.narrow .rail{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid var(--divider-color);padding:8px;scrollbar-width:none;gap:6px;background:none}
.narrow .rail button{grid-template-columns:auto auto;column-gap:6px;padding:0 12px;height:36px;border-radius:18px;border:1px solid var(--divider-color);white-space:nowrap;flex:none}
.narrow .rail button[aria-current="true"]{border-color:var(--primary-color)}
.narrow .rail svg{grid-row:auto;width:18px;height:18px}
.narrow .rail .s,.narrow .rail hr{display:none}
.content{min-width:0;padding:20px 28px 28px;container-type:inline-size}
.narrow .content{padding:12px}
.ah{display:flex;align-items:flex-end;gap:12px;margin-bottom:4px;flex-wrap:wrap}
.ah h2{font-size:24px;font-weight:400;margin:0}
.ah .d{color:var(--secondary-text-color);font-size:13px;flex-basis:100%}
.narrow .ah h2{font-size:20px}
.utabs{display:flex;gap:4px;border-bottom:1px solid var(--divider-color);margin:10px 0 16px;overflow-x:auto;scrollbar-width:none}
.utabs button{border:0;background:none;height:44px;padding:0 14px;color:var(--secondary-text-color);font-weight:500;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}
.utabs button[aria-selected="true"]{color:var(--primary-color);border-bottom-color:var(--primary-color)}
.gap12{height:12px}

/* layouts inside an area */
.g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr));gap:16px;align-items:start}
.g2>.grp{margin:0}
@container (max-width:420px){.g2{grid-template-columns:1fr}}
.roomwrap{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(260px,1fr);gap:16px;align-items:start}
@container (max-width:620px){.roomwrap{grid-template-columns:1fr}}
.roomwrap .grp{margin:0}
.showseg{display:flex;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap}
.md{display:grid;grid-template-columns:280px minmax(0,1fr);gap:16px;align-items:start}
@container (max-width:620px){.md{grid-template-columns:1fr}}
.ilist{background:var(--bg);border:1px solid var(--divider-color);border-radius:var(--r);padding:6px;display:flex;flex-direction:column;gap:2px}
.ilist button{display:flex;align-items:center;gap:10px;border:0;background:none;text-align:left;padding:8px 10px;border-radius:9px;cursor:pointer;min-height:52px}
.ilist button:hover{background:var(--hov)}
.ilist button[aria-current="true"]{background:var(--sel)}
.ilist .im{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.ilist .js{font-size:12px;color:var(--secondary-text-color)}
.ilist .it .in{font-size:14px}
.idet{display:flex;flex-direction:column;gap:16px}
.back{display:inline-flex;align-items:center;gap:4px;border:0;background:none;color:var(--primary-color);font-weight:500;cursor:pointer;padding:6px 0;margin-bottom:6px}
.dh{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.eqlay{display:grid;grid-template-columns:180px minmax(0,1fr);gap:16px;align-items:start}.eqlay>*{min-width:0}
@container (max-width:760px){.eqlay{grid-template-columns:1fr}}
.glist{display:flex;flex-direction:column;gap:2px}
.glist button{border:0;background:none;text-align:left;padding:10px 12px;border-radius:9px;cursor:pointer;display:flex;justify-content:space-between}
.glist button[aria-current="true"]{background:var(--sel)}
.glist small{color:var(--secondary-text-color)}
@container (max-width:760px){.glist{flex-direction:row;flex-wrap:wrap;gap:6px}.glist button{flex-direction:column;align-items:flex-start;gap:0;border:1px solid var(--divider-color);padding:6px 12px;border-radius:12px;white-space:nowrap}.glist button[aria-current="true"]{border-color:var(--primary-color)}}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:16px}
.rside{display:flex;flex-direction:column;gap:16px;min-width:0}
.remote{display:grid;grid-template-columns:minmax(0,400px) minmax(0,1fr);gap:20px;align-items:start}
@container (max-width:760px){.remote{grid-template-columns:1fr}}
.cardhost{min-width:0}

/* help "?" and its popover */
.hq{width:20px;height:20px;border-radius:50%;border:1px solid var(--divider-color);background:none;color:var(--secondary-text-color);font-size:12px;font-weight:600;line-height:18px;padding:0;cursor:pointer;flex:none;display:inline-grid;place-items:center;vertical-align:middle}
.hq:hover,.hq[aria-expanded="true"]{color:var(--primary-color);border-color:var(--primary-color)}
.pop{position:fixed;z-index:50;max-width:320px;background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.45;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.pop b{display:block;font-size:14px;margin-bottom:4px}
.pop .pv{margin-top:6px;color:var(--secondary-text-color);font-size:12px}
.pop[hidden]{display:none}
.pop.narrow{left:8px!important;right:8px;bottom:8px;top:auto!important;max-width:none;border-radius:16px;padding:16px}

/* rows */
.row{display:flex;align-items:center;gap:12px;min-height:48px;padding:6px 0}
.row+.row{border-top:1px solid var(--divider-color)}
.row .lb{flex:1;min-width:0;display:flex;flex-direction:column}
.row .lb .t{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.row .lb .s{font-size:12px;color:var(--secondary-text-color)}
.row .ct{flex:none;display:flex;align-items:center;gap:8px;max-width:62%;flex-wrap:wrap;justify-content:flex-end}
.row.wide{flex-wrap:wrap}
.row.wide .ct{flex-basis:100%;max-width:none}
.row.ro .ct{color:var(--secondary-text-color)}
.row.off{opacity:.55}
@container (max-width:420px){.row.wrap{flex-wrap:wrap}.row.wrap .ct{flex-basis:100%;max-width:none;justify-content:flex-start}}
.row.wide .ct,.row.under .ct{justify-content:flex-start}
.row.under{flex-wrap:wrap}.row.under .ct{flex-basis:100%;max-width:none}
.row.chg .lb .t::after{content:" \\2022";color:var(--warn)}
.seg{display:inline-flex;background:var(--ctl);border-radius:var(--ir);padding:3px;gap:2px;flex-wrap:wrap;flex-shrink:0;max-width:100%}
.seg button{border:0;background:none;border-radius:calc(var(--ir) - 2px);min-height:34px;padding:0 12px;cursor:pointer;font-size:13px;white-space:nowrap}
.seg button:hover{background:var(--hov)}
.seg button[aria-pressed="true"]{background:var(--sel);box-shadow:inset 0 0 0 2px var(--primary-color);font-weight:500}
.seg button:disabled{cursor:default;opacity:.6}
.sw{width:40px;height:22px;border-radius:11px;border:0;background:var(--switch-unchecked-track-color,var(--disabled-color));position:relative;cursor:pointer;flex:none;padding:0}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--switch-unchecked-button-color,#fafafa);transition:left .15s}
.sw[aria-checked="true"]{background:var(--primary-color)}
.sw[aria-checked="true"]::after{left:21px;background:#fafafa}
.sw:disabled{cursor:default;opacity:.5}
.stp{display:inline-flex;align-items:center;background:var(--ctl);border-radius:var(--ir);height:36px}
.stp button{width:36px;height:36px;border:0;background:none;border-radius:var(--ir);cursor:pointer;color:var(--primary-color);font-size:18px;display:grid;place-items:center;padding:0}
.stp button:hover{background:var(--hov)}
.stp button:disabled{cursor:default;opacity:.4}
.stp output{min-width:76px;text-align:center;font-variant-numeric:tabular-nums;font-size:14px;padding:0 2px;white-space:nowrap}
.sel{height:36px;border-radius:var(--ir);border:0;background:var(--ctl);padding:0 28px 0 10px;appearance:none;cursor:pointer;
  background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);
  background-position:calc(100% - 15px) 16px,calc(100% - 10px) 16px;background-size:5px 5px;background-repeat:no-repeat;max-width:100%;min-width:0}
.sel option{background:var(--card-background-color);color:var(--primary-text-color)}
.sel:disabled{cursor:default;opacity:.6}
.txt{height:36px;border-radius:var(--ir);border:0;background:var(--ctl);padding:0 10px;min-width:0;width:160px;max-width:100%}
.txt::placeholder{color:var(--secondary-text-color)}
.txt:disabled{opacity:.6}
.rng{display:flex;align-items:center;gap:10px;width:100%}
.rng input{flex:1;min-width:0;accent-color:var(--primary-color)}
.rng output{min-width:72px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.cb{display:inline-flex;align-items:center;gap:6px;font-size:13px;margin-right:10px;cursor:pointer}
.cb input{accent-color:var(--primary-color);width:18px;height:18px;margin:0}
.chip{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:11px;background:var(--ctl);font-size:12px;color:var(--secondary-text-color);white-space:nowrap}
.orig{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--secondary-text-color);border:1px solid var(--divider-color);border-radius:4px;padding:1px 5px;white-space:nowrap}
.note{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:var(--secondary-text-color);padding:8px 0}
.note.warn{color:var(--primary-text-color);background:color-mix(in srgb,var(--warn) 14%,transparent);border-radius:var(--ir);padding:10px 12px;margin-bottom:12px}
.note.warn svg{color:var(--warn)}
.note>span{min-width:0;flex:1}
.btn{height:36px;border-radius:18px;border:1px solid var(--divider-color);background:none;padding:0 14px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500}
.btn:hover{background:var(--hov)}
.btn.pri{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}

/* groups */
.grp{background:var(--bg);border:1px solid var(--divider-color);border-radius:var(--r);padding:12px 16px 8px;break-inside:avoid;margin:0 0 16px;min-width:0}
.grp .gh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-height:28px;margin-bottom:4px}
.grp .gt{font-size:16px;font-weight:500;display:flex;align-items:center;gap:6px}
.grp .gs{font-size:12px;color:var(--secondary-text-color);flex-basis:100%}
.grp .ga{margin-left:auto;display:flex;gap:6px}
.grp.dim .gb{opacity:.38;pointer-events:none}
.grp .gb{min-width:0}
.grp.two .gb{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));column-gap:40px}
.grp.two .gb>.row{border-top:1px solid var(--divider-color)}
.grp.two .gb>.note{grid-column:1/-1}
.grp.fold>.gh{cursor:pointer;margin:0}
.grp.fold>.gh .chev{margin-left:auto;color:var(--secondary-text-color);transition:transform .15s;display:flex}
.grp.fold.open>.gh .chev{transform:rotate(180deg)}
.grp.fold:not(.open)>.gb{display:none}
.grp.fold.open>.gh{margin-bottom:4px}
.grp.modes .txt{width:180px}
@container (max-width:420px){.grp.modes .row{flex-wrap:wrap}.grp.modes .ct{flex-basis:100%;max-width:none;justify-content:space-between}.grp.modes .txt{flex:1}}
.muted{color:var(--secondary-text-color)}
.sm{font-size:12px}
.mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;font-weight:500}
.vstack{display:flex;flex-direction:column;align-items:flex-start;gap:8px;width:100%}
.it{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.it .in{font-weight:500;font-size:15px;overflow-wrap:anywhere}
.it.big .in{font-size:18px}
.it .also{font-size:12px;color:var(--secondary-text-color)}
.spkd{display:flex;flex-direction:column}
.spkh{display:flex;align-items:center;gap:8px;font-size:16px;padding-bottom:6px}

/* graphic equalizer */
.eqwrap{display:flex;flex-direction:column;gap:8px;min-width:0}
.eqtop{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.eqtop .t{display:flex;align-items:center;gap:6px;font-weight:500;margin-right:auto}
.eqbox{display:grid;grid-template-columns:auto 1fr;gap:6px;overflow-x:auto;min-width:0}
.eqscale{display:flex;flex-direction:column;justify-content:space-between;font-size:10px;color:var(--secondary-text-color);text-align:right;padding:22px 0 22px}
.geq{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(36px,1fr);gap:2px;padding:4px 0 0;min-width:min-content}
.geq .band{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.geq .v{font-size:11px;font-variant-numeric:tabular-nums;color:var(--secondary-text-color);height:14px}
.geq .v.nz{color:var(--primary-color);font-weight:600}
.geq input[type=range]{writing-mode:vertical-lr;direction:rtl;height:var(--eqh,180px);width:28px;accent-color:var(--primary-color);margin:0;cursor:pointer;background:transparent}
.geq .f{font-size:11px;color:var(--secondary-text-color);white-space:nowrap}
.geq svg.curve{position:absolute;left:0;right:0;pointer-events:none}
.geq .zero{position:absolute;left:0;right:0;border-top:1px dashed var(--divider-color);pointer-events:none}
.narrow .geq{grid-auto-columns:minmax(19px,1fr);gap:1px}
.narrow .geq input[type=range]{width:19px}
.narrow .geq .v,.narrow .geq .f{font-size:9px;letter-spacing:-.02em}
.narrow .eqscale{display:none}
.narrow .eqbox{grid-template-columns:1fr}
.narrow .geq .v{writing-mode:vertical-rl;transform:rotate(180deg);height:32px;font-size:10px}

/* room (top view of the speakers) */
.room{width:100%;height:auto;max-height:420px;user-select:none}
.room .wall{fill:none;stroke:var(--divider-color);stroke-width:2}
.room .screen{fill:var(--ctl)}
.room .seat{fill:var(--ctl);stroke:var(--secondary-text-color)}
.room .spk circle{fill:var(--card-background-color);stroke:var(--secondary-text-color);stroke-width:1.5;cursor:pointer}
.room .spk.on circle{stroke:var(--primary-color);stroke-width:3;fill:var(--sel)}
.room .spk.chg circle{stroke:var(--warn)}
.room text{fill:var(--primary-text-color);font-size:12px;text-anchor:middle;dominant-baseline:middle;pointer-events:none}
.room text.val{fill:var(--secondary-text-color);font-size:11px}
.room .spk.on text.val{fill:var(--primary-color);font-weight:600}
.room .ray{stroke:var(--divider-color);stroke-dasharray:2 4}

/* status tiles */
.tile{background:var(--bg);border:1px solid var(--divider-color);border-radius:var(--r);padding:14px 16px;display:flex;flex-direction:column;gap:6px;min-width:0}
.tile .th{display:flex;align-items:center;gap:8px;color:var(--secondary-text-color);font-size:13px;font-weight:500}
.tile .big{font-size:32px;font-weight:400;display:flex;align-items:baseline;gap:10px}
.tile .big small{font-size:14px;color:var(--secondary-text-color)}
.kv{display:flex;justify-content:space-between;gap:12px;font-size:13px;padding:3px 0;align-items:center;flex-wrap:wrap}
.kv span{color:var(--secondary-text-color);display:flex;align-items:center;gap:6px;flex:none}
.kv b{font-weight:500;text-align:right;min-width:0;overflow-wrap:anywhere}
.kv b.mono{white-space:nowrap;margin-left:auto}
.spark{width:100%;height:48px}
.spark path{fill:none;stroke:var(--primary-color);stroke-width:2}
.spark .area{fill:color-mix(in srgb,var(--primary-color) 14%,transparent);stroke:none}

/* toast and states */
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#323232;color:#fff;padding:12px 18px;border-radius:8px;font-size:14px;z-index:60;box-shadow:0 4px 16px rgba(0,0,0,.4)}
.toast[hidden]{display:none}
.empty{padding:24px;text-align:center;color:var(--secondary-text-color)}
.busy{opacity:.6;pointer-events:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
dialog.sheet{max-width:min(560px,100vw)}
`;
