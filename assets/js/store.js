// Everything the player keeps on the device: settings, saves, postcards found,
// and which lines have been read. Works, without remembering, in private mode.

const KEY = "crosswinds-in-sapa/2";
export const SLOTS = 6;

export const DEFAULTS = {
  size: "m",
  speed: "normal",
  auto: "normal",
  effects: "after",
  motion: "system",
  sound: false,
  volume: 0.6,
};

const blank = () => ({ settings: { ...DEFAULTS }, auto: null, slots: Array(SLOTS).fill(null), endings: {}, read: {} });

function open() {
  const empty = blank();
  try {
    // Suhaila had another name for a day. Her scenes in older saves still do.
    const saved = JSON.parse((localStorage.getItem(KEY) || "null").replaceAll("Almahirah", "Suhaila").replaceAll("almah", "suhaila"));
    if (!saved) return empty;
    return {
      ...empty,
      ...saved,
      settings: { ...DEFAULTS, ...saved.settings },
      slots: empty.slots.map((_, i) => saved.slots?.[i] || null),
    };
  } catch {
    return empty;
  }
}

const data = open();
let timer = 0;

// The editor's preview plays without touching the reader's saves.
const preview = /[?&](scene|draft)\b/.test(location.search);

function write() {
  clearTimeout(timer);
  timer = 0;
  if (preview) return true;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

const later = () => {
  if (!timer) timer = setTimeout(write, 400);
};
addEventListener("pagehide", () => timer && write());

export const store = {
  get settings() { return data.settings; },
  set(name, value) { data.settings[name] = value; write(); },

  get autosave() { return data.auto; },
  setAutosave(save) { data.auto = save; later(); },

  get slots() { return data.slots; },
  setSlot(index, save) { data.slots[index] = save; return write(); },

  get endings() { return data.endings; },
  found(id) {
    const isNew = !data.endings[id];
    if (isNew) data.endings[id] = Date.now();
    write();
    return isNew;
  },

  // Lines are read in order, so the furthest one is all we need per passage.
  isRead(passage, i) { return (data.read[passage] ?? -1) >= i; },
  markRead(passage, i) {
    if (this.isRead(passage, i)) return;
    data.read[passage] = i;
    later();
  },

  reset() {
    Object.assign(data, blank());
    write();
  },
};
