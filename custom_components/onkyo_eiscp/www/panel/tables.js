// Names, option lists and value rules of the receiver's settings, as the owner's manual gives
// them (project-soul/design/sidebar-round-2026-11-28/FIELDS.md). The page never shows a raw
// code: everything it draws goes through a table here.

/** Input code (the SLI value) to the selector key the CI records use, and back. */
export const SELECTOR_BY_CODE = { "10": "BD", "02": "GAM", "01": "CBL", "11": "STB", "05": "PC", "03": "AUX", "23": "CD", "12": "TV", "22": "PHO", "24": "TUN", "2B": "NET", "2E": "BLT" };
/** The short key inside the HIC, DIC, AAC, VIC, ISC, TGC records. */
export const SHORT_BY_SELECTOR = { BD: "BD", CBL: "CB", GAM: "GM", STB: "ST", PC: "PC", AUX: "AX", CD: "CD", TV: "TV", PHO: "PH", TUN: "TN", NET: "NT", BLT: "BT" };
/** The input's fixed name, printed on the back panel. */
export const BACK_NAME = { BD: "BD/DVD", GAM: "GAME", CBL: "CBL/SAT", STB: "STRM BOX", PC: "PC", AUX: "AUX", CD: "CD", TV: "TV", PHO: "PHONO", TUN: "TUNER", NET: "NET", BLT: "BLUETOOTH" };

const list = (...pairs) => pairs;
export const OPTS = {
  hic: [["NON", "None"], ...Array.from({ length: 8 }, (_, i) => [`HI${i + 1}`, `HDMI ${i + 1}`])],
  dic: list(["NON", "None"], ["C1N", "Coaxial 1"], ["C2N", "Coaxial 2"], ["O1N", "Optical 1"], ["O2N", "Optical 2"]),
  aac: [["NON", "None"], ...Array.from({ length: 6 }, (_, i) => [`AI${i + 1}`, `Analog ${i + 1}`]), ["PHO", "Phono"]],
  as: list(["HDM", "HDMI"], ["DIG", "Digital"], ["ANA", "Analog"], ["ARC", "TV (ARC)"]),
  hs: list(["000", "4K Standard"], ["001", "4K Enhanced"], ["002", "8K Standard"], ["003", "8K Enhanced"]),
  df: list(["000", "Slow"], ["001", "Sharp"], ["003", "Auto"]),
  eq: list(["000", "Off"], ["001", "Preset 1"], ["002", "Preset 2"], ["003", "Preset 3"]),
  ae: list(["000", "Off"], ["001", "All channels"], ["002", "All but front L/R"]),
  xover: list(["NON", "Full band"], ...[40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200].map((hz) => [String(hz).padStart(3, "0"), `${hz} Hz`])),
  lpf: list(["OFF", "Off"], ["080", "80 Hz"], ["120", "120 Hz"]),
  lang: list(["ENG", "English"], ["GER", "German"], ["FRE", "French"], ["SPA", "Spanish"], ["ITA", "Italian"], ["DUT", "Dutch"], ["SWE", "Swedish"]),
  stereo: list(["FRT", "Front"], ["SUR", "Surround"], ["SBK", "Surround back"]),
  mono: list(["001", "Left"], ["010", "Right"], ["011", "Both"]),
  thxsp: list(["000", "Under 0.3 m"], ["001", "0.3 to 1.2 m"], ["002", "Over 1.2 m"]),
};
export const DIRAC_LIVE = { "000": "Not set", "001": "Off", "002": "Slot 1", "003": "Slot 2", "004": "Slot 3" };

/** Where a speaker stands in the room view, its short name and the crossover group it is in. */
export const SPEAKERS = [
  { id: "FL", short: "FL", name: "Front left", group: "FR" },
  { id: "CT", short: "C", name: "Center", group: "CT" },
  { id: "FR", short: "FR", name: "Front right", group: "FR" },
  { id: "SL", short: "SL", name: "Surround left", group: "SR" },
  { id: "SR", short: "SR", name: "Surround right", group: "SR" },
  { id: "BL", short: "SBL", name: "Surround back left", group: "SB" },
  { id: "BR", short: "SBR", name: "Surround back right", group: "SB" },
  { id: "HL", short: "TML", name: "Top middle left", group: "H1" },
  { id: "HR", short: "TMR", name: "Top middle right", group: "H1" },
  { id: "2L", short: "RHL", name: "Rear high left", group: "H2" },
  { id: "2R", short: "RHR", name: "Rear high right", group: "H2" },
  { id: "SW", short: "SW", name: "Subwoofer", group: "LF" },
  { id: "S2", short: "SW2", name: "Subwoofer 2", group: "LF" },
];
export const XOVER_GROUPS = [["FR", "Front"], ["CT", "Center"], ["H1", "Height 1"], ["H2", "Height 2"], ["SR", "Surround"], ["SB", "Surround back"]];

/** Equalizer groups: the record's channel key, its name and the speaker group it belongs to. */
export const EQ_GROUPS = [["FRT", "Front", "FR"], ["CTR", "Center", "CT"], ["HI1", "Height 1", "H1"], ["HI2", "Height 2", "H2"], ["SUR", "Surround", "SR"], ["SBK", "Surround back", "SB"], ["SWF", "Subwoofer", "LF"]];
export const EQ_BANDS = ["25", "40", "63", "100", "160", "250", "400", "630", "1k", "1.6k", "2.5k", "4k", "6.3k", "10k", "16k"];
/** The band fields of an equalizer record: B1 to B9, BA to BF. */
export const EQ_FIELDS = "123456789ABCDEF".split("").map((digit) => `B${digit}`);
export const EQ_MAX_ACTIVE = 9;

export const MODE_GROUPS = [["stereo", "Stereo"], ["surround", "Surround"], ["thx", "THX"], ["dsp", "Sound fields"], ["other", "Other"]];

/** Fields the receiver reports that the manual does not explain: counted, never shown. */
export const HIDDEN_FIELDS = {
  AKC: "BF VC TF S1 S2 S3 E1 IM RE RT".split(" "),
  HLC: "EA HD HP DV DC 3D DS VR FV AM AL FR SB".split(" "),
  HDC: ["PQ"],
  SCC: "BR FR CT H1 H2 SR SB SW".split(" "),
  COC: ["XT", "DL"],
  TGC: ["DL"],
  CFC: ["SB"],
  SWC: "F1 L1 F2 L2 F3 L3".split(" "),
};

// ---------------------------------------------------------------- values

/** "+07" is 7, "-30" is -30, "000" is 0. */
export const parseSigned = (raw) => (raw === undefined || raw === "000" ? 0 : Number(raw));
/** 7 becomes "+07", -30 "-30", 0 "000" (the two digit signed form the CI records use). */
export const encodeSigned = (n) => (n === 0 ? "000" : `${n > 0 ? "+" : "-"}${String(Math.abs(n)).padStart(2, "0")}`);
export const pad3 = (n) => String(Math.round(n)).padStart(3, "0");
export const isNumber = (raw) => /^\d+$/.test(raw ?? "");

export const optText = (options, value) => (options.find(([v]) => v === value) ?? [value, "Other"])[1];

/** A crossover value as text: Full band, Off or 80 Hz. */
export const xoverText = (raw) => (raw === "NON" ? "Full" : raw === "OFF" ? "Off" : isNumber(raw) ? `${Number(raw)} Hz` : "");

const HEIGHT_NAMES = { TMD: "Top middle", TFD: "Top front", TFW: "Top front and wide", FHI: "Front high", FWD: "Front wide", RHI: "Rear high", SHI: "Surround high", DLF: "Dolby enabled front", DLS: "Dolby enabled surround", NON: "None" };
export const heightName = (raw) => HEIGHT_NAMES[raw] ?? "Set on the receiver";
/** Impedance as the layout record says it (a number of ohms); empty when unknown. */
export const impedanceText = (raw) => (isNumber(raw) ? `${Number(raw)} ohms or more` : "");
