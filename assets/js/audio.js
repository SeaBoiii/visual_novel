// Sound, made on the spot: wind, rain and room tone from filtered noise, and a
// slow, sparse tune whose key depends on the place. No audio files.

const MOODS = {
  // place prefix: [wind, rain, room, root note (Hz), scale]
  pass: [0.9, 0, 0, 146.8, "open"],
  terraces: [0.5, 0, 0, 146.8, "open"],
  guesthouse: [0.55, 0, 0.1, 130.8, "open"],
  bedroom: [0.06, 0, 0.35, 110, "low"],
  office_alert: [0, 0, 0.6, 98, "low"],
  office: [0, 0, 0.45, 110, "low"],
  preschool: [0.1, 0, 0.12, 164.8, "warm"],
  hawker: [0.05, 0, 0.5, 130.8, "warm"],
  kitchen: [0.04, 0, 0.3, 146.8, "warm"],
  hospital: [0, 0, 0.4, 123.5, "low"],
  haram: [0.25, 0, 0.1, 146.8, "open"],
  corridor: [0.4, 0, 0.12, 123.5, "open"],
  gala: [0, 0, 0.4, 130.8, "warm"],
  airport: [0.08, 0, 0.5, 116.5, "open"],
  waterfront: [0.5, 0, 0.1, 110, "open"],
  busstop: [0.1, 0.8, 0.1, 123.5, "low"],
  seoul: [0.45, 0, 0.15, 138.6, "open"],
  almaty: [0.35, 0, 0.1, 146.8, "warm"],
};
const SCALES = { open: [1, 9 / 8, 3 / 2, 5 / 3, 2, 9 / 4, 3], low: [1, 6 / 5, 4 / 3, 3 / 2, 9 / 5, 2], warm: [1, 5 / 4, 3 / 2, 5 / 3, 2, 5 / 2] };

const moodFor = (bg) => {
  const key = Object.keys(MOODS).sort((a, b) => b.length - a.length).find((name) => bg?.startsWith(name));
  return MOODS[key] || [0.15, 0, 0.2, 130.8, "open"];
};

let audio = null;
let mood = moodFor("");
let playing = false;
let timer = 0;

function build() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < samples.length; i += 1) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.12;
    samples[i] = last;
  }
  const noise = (type, frequency, q) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start(0, Math.random() * 3);
    return { filter, gain: gain.gain };
  };
  const wind = noise("bandpass", 380, 1.4);
  const rain = noise("highpass", 1800, 0.3);
  const room = noise("lowpass", 160, 0.4);

  // Gusts.
  const sway = context.createOscillator();
  const depth = context.createGain();
  sway.frequency.value = 0.09;
  depth.gain.value = 190;
  sway.connect(depth).connect(wind.filter.frequency);
  sway.start();

  // A soft echo for the notes.
  const notes = context.createGain();
  const delay = context.createDelay(2);
  const feedback = context.createGain();
  delay.delayTime.value = 0.62;
  feedback.gain.value = 0.42;
  notes.gain.value = 0.55;
  notes.connect(master);
  notes.connect(delay).connect(feedback).connect(delay);
  delay.connect(master);

  return { context, master, wind, rain, room, notes };
}

function note(frequency, when, length, level) {
  const { context, notes } = audio;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(level, when + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0008, when + length);
  gain.connect(notes);
  for (const [ratio, amount] of [[1, 1], [2.001, 0.22]]) {
    const tone = context.createOscillator();
    const share = context.createGain();
    tone.type = "sine";
    tone.frequency.value = frequency * ratio;
    share.gain.value = amount;
    tone.connect(share).connect(gain);
    tone.start(when);
    tone.stop(when + length);
  }
}

function tune() {
  if (!playing) return;
  const [, , , root, scale] = mood;
  const steps = SCALES[scale];
  const now = audio.context.currentTime + 0.05;
  if (Math.random() < 0.8) note(root * steps[Math.floor(Math.random() * steps.length)] * 2, now, 3.6, 0.075);
  if (Math.random() < 0.35) note(root * steps[Math.floor(Math.random() * 3)] * 2, now + 0.6, 3.2, 0.05);
  if (Math.random() < 0.3) note(root, now, 6, 0.09);
  timer = setTimeout(tune, 1900 + Math.random() * 2600);
}

function blend() {
  const [wind, rain, room] = mood;
  const now = audio.context.currentTime;
  audio.wind.gain.setTargetAtTime(wind * 0.55, now, 1.2);
  audio.rain.gain.setTargetAtTime(rain * 0.5, now, 0.8);
  audio.room.gain.setTargetAtTime(room * 0.5, now, 1);
}

export const sound = {
  /** Must first be called from a tap or a key press, or browsers will refuse. */
  start(volume) {
    try {
      audio ??= build();
    } catch {
      return false;
    }
    audio.context.resume();
    audio.master.gain.setTargetAtTime(volume, audio.context.currentTime, 0.5);
    blend();
    if (!playing) {
      playing = true;
      timer = setTimeout(tune, 700);
    }
    return true;
  },
  stop() {
    if (!audio) return;
    playing = false;
    clearTimeout(timer);
    audio.master.gain.setTargetAtTime(0, audio.context.currentTime, 0.25);
  },
  place(bg) {
    mood = moodFor(bg);
    if (audio && playing) blend();
  },
  /** The little double tap of a message arriving. */
  message() {
    if (!playing) return;
    const now = audio.context.currentTime;
    note(880, now, 0.25, 0.09);
    note(1174, now + 0.09, 0.35, 0.08);
  },
};

document.addEventListener("visibilitychange", () => {
  if (!audio || !playing) return;
  if (document.hidden) audio.context.suspend();
  else audio.context.resume();
});
