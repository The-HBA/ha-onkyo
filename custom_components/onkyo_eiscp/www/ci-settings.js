// The receiver's configuration settings for the sidebar page: input assign, speaker levels,
// distances, crossovers, equalizer, per-input audio, power, zones and more. They come from the
// integration's websocket commands onkyo_eiscp/ci_info, ci_read, ci_set and ci_restore
// (ci_api.py). This file only holds the data and the writes; the page (www/panel/) draws it.
// A model that does not answer shows nothing of it (RULES.md 4). Calibration records (levels,
// distances, crossovers) can be put back; the speaker layout and the network are never written.

export const WS = {
  info: "onkyo_eiscp/ci_info",
  read: "onkyo_eiscp/ci_read",
  set: "onkyo_eiscp/ci_set",
  restore: "onkyo_eiscp/ci_restore",
};

/** A record key as one comparable text: {MM: "MM1", XM: "IND"} becomes "MM=MM1,XM=IND". */
export const keyId = (key = {}) =>
  Object.entries(key)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value}`)
    .join(",");

/** The reverse of `keyId`, for the `data-b` attribute of a control. */
export const parseKey = (text) =>
  Object.fromEntries(
    text
      ? text.split(",").map((part) => {
          const at = part.indexOf("=");
          return [part.slice(0, at), part.slice(at + 1)];
        })
      : [],
  );

const same = (record, key) => keyId(record.key) === keyId(key);

export class CiClient {
  /** `onChange` runs after any change of the data, so the page can draw again. */
  constructor({ hass, deviceId, toast, onChange }) {
    this.hass = hass;
    this.deviceId = deviceId;
    this.toast = toast;
    this.onChange = onChange;
    this.state = "idle"; // idle, loading, ready, none (the model has no CI settings), retry, error
    this.families = {};
    this.data = {}; // code -> records
    this.loaded = new Set(); // "code|filter" already read
    this.inflight = new Map();
    this.pending = new Map(); // "code|key|field" -> { code, key, changes } waiting for its turn
    this.sending = new Set();
    this.errors = {};
    this.reading = 0;
    this.closed = false;
  }

  close() {
    this.closed = true;
  }

  get ready() {
    return this.state === "ready";
  }

  /** Ask once which families the receiver answers; until then nothing of it shows. */
  async start() {
    if (this.state === "error" || this.state === "retry") this.state = "idle";
    if (this.state !== "idle") return;
    this.state = "loading";
    this.onChange();
    try {
      const result = await this.hass.callWS({ type: WS.info, device_id: this.deviceId });
      if (this.closed) return;
      this.families = Object.fromEntries(result.families.map((family) => [family.code, family]));
      this.state = result.supported ? "ready" : result.retry ? "retry" : "none";
    } catch (error) {
      console.debug("onkyo-panel: ci_info failed", error);
      this.state = "error";
    }
    this.onChange();
  }

  fam(code) {
    return this.families[code];
  }

  has(code) {
    return this.ready && !!this.families[code];
  }

  /** Can the page change this field at all (the library may refuse it)? */
  writable(code, field) {
    return !!this.families[code]?.fields?.[field]?.writable;
  }

  records(code) {
    return this.data[code] ?? [];
  }

  rec(code, key = {}) {
    return this.records(code).find((record) => same(record, key));
  }

  /** The first record of a family: where the shared (global) fields are read and written. */
  first(code) {
    return this.records(code)[0];
  }

  val(code, key, field) {
    return this.rec(code, key)?.fields?.[field];
  }

  /** A shared field is the same in every record, so any record answers. */
  shared(code, field) {
    return this.first(code)?.fields?.[field];
  }

  get busy() {
    return this.reading > 0;
  }

  // ------------------------------------------------------------------ reading

  /** Read the records of a family that are not here yet. `filter` limits keyed families. */
  load(code, filter = null) {
    if (!this.has(code)) return Promise.resolve();
    const id = `${code}|${filter ? keyId(filter) : ""}`;
    if (this.loaded.has(id)) return Promise.resolve();
    const family = this.families[code];
    // A family read as a whole covers every filter of it.
    if (this.loaded.has(`${code}|`)) return Promise.resolve();
    if (this.inflight.has(id)) return this.inflight.get(id);
    const task = (async () => {
      this.reading += 1;
      try {
        if (filter) {
          const keys = family.keys.filter((key) => Object.entries(filter).every(([name, value]) => key[name] === value));
          for (const key of keys) {
            if (this.rec(code, key)) continue;
            try {
              const result = await this.hass.callWS({ type: WS.read, device_id: this.deviceId, code, key });
              for (const record of result.records) this._put(code, record);
            } catch (error) {
              console.debug("onkyo-panel: read failed", code, key, error);
            }
          }
        } else {
          const result = await this.hass.callWS({ type: WS.read, device_id: this.deviceId, code });
          this.data[code] = result.records;
        }
        delete this.errors[code];
      } catch (error) {
        this.errors[code] = error?.message || String(error);
      } finally {
        this.loaded.add(id); // a family that failed is not asked again until the page reloads
        this.reading -= 1;
        this.inflight.delete(id);
        if (!this.closed) this.onChange();
      }
    })();
    this.inflight.set(id, task);
    return task;
  }

  _put(code, result) {
    const records = (this.data[code] ??= []);
    const family = this.families[code];
    const index = records.findIndex((record) => same(record, result.key ?? {}));
    const record = { key: result.key ?? {}, fields: { ...result.fields }, restorable: result.restorable ?? [] };
    if (index >= 0) records[index] = record;
    else records.push(record);
    // Shared fields repeat in every record of the family.
    for (const other of records) {
      for (const name of family?.shared ?? []) if (name in record.fields) other.fields[name] = record.fields[name];
    }
  }

  // ------------------------------------------------------------------ writing

  /**
   * Change fields of one record. The page shows the new value at once; writes to one record are
   * sent one after another, and while one is on its way the newest values replace each other.
   */
  set(code, key, changes) {
    const record = this.rec(code, key);
    if (record) {
      const family = this.families[code];
      for (const [name, value] of Object.entries(changes)) {
        record.fields[name] = value;
        if (family?.shared?.includes(name)) for (const other of this.records(code)) other.fields[name] = value;
      }
    }
    const slot = `${code}|${keyId(key)}`;
    const waiting = this.pending.get(slot);
    this.pending.set(slot, { code, key, changes: { ...(waiting?.changes ?? {}), ...changes } });
    this.onChange();
    return this._flush(slot);
  }

  async _flush(slot) {
    if (this.sending.has(slot)) return;
    this.sending.add(slot);
    try {
      while (this.pending.has(slot)) {
        const { code, key, changes } = this.pending.get(slot);
        this.pending.delete(slot);
        try {
          const result = await this.hass.callWS({ type: WS.set, device_id: this.deviceId, code, key, changes });
          // A newer value waiting for its turn is not overwritten by this answer.
          if (!this.pending.has(slot)) this._put(code, result);
          else this._updateRestorable(code, result);
        } catch (error) {
          this.toast(error?.message || String(error));
          this.pending.delete(slot);
          await this.refresh(code, key); // the write may have applied; show what the receiver holds
        }
        if (!this.closed) this.onChange();
      }
    } finally {
      this.sending.delete(slot);
    }
  }

  _updateRestorable(code, result) {
    const record = this.rec(code, result.key ?? {});
    if (record) record.restorable = result.restorable ?? [];
  }

  async refresh(code, key) {
    try {
      const result = await this.hass.callWS({ type: WS.read, device_id: this.deviceId, code, key });
      for (const record of result.records) this._put(code, record);
    } catch (error) {
      console.debug("onkyo-panel: refresh failed", error);
    }
    if (!this.closed) this.onChange();
  }

  /** Put a calibration record back (or, with `keep`, accept the new values). */
  async restore(code, key, keep = false) {
    try {
      const result = await this.hass.callWS({ type: WS.restore, device_id: this.deviceId, code, key, ...(keep ? { keep: true } : {}) });
      if (keep) {
        const record = this.rec(code, key);
        if (record) record.restorable = [];
      } else {
        this._put(code, result);
      }
    } catch (error) {
      this.toast(error?.message || String(error));
    }
    if (!this.closed) this.onChange();
  }

  /** How many saved values the calibration records of one Dirac preset hold. */
  restorable(mm) {
    let count = 0;
    for (const code of ["LCC", "SDC", "COC"]) {
      for (const record of this.records(code)) if (record.key.MM === mm) count += record.restorable?.length ?? 0;
    }
    return count;
  }

  /** Restore or keep every changed calibration record of one preset. */
  async restoreAll(mm, keep) {
    const jobs = [];
    for (const code of ["LCC", "SDC", "COC"]) {
      for (const record of this.records(code)) {
        if (record.key.MM === mm && record.restorable?.length) jobs.push(this.restore(code, record.key, keep));
      }
    }
    await Promise.all(jobs);
  }

  /** The changed records of one preset, by speaker or group, for the dots in the room view. */
  changedFields(code, mm) {
    const names = new Set();
    for (const record of this.records(code)) {
      if (record.key.MM === mm) for (const name of record.restorable ?? []) names.add(name);
    }
    return names;
  }
}
