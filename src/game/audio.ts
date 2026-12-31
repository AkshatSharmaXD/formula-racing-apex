import { phases } from "./strategy";
import type { Race } from "./race";
import type { Config } from "./data";

let ctx: AudioContext,
  out: GainNode,
  gear = 1,
  light = -10,
  impact = false,
  cut = 0;
type Voice = { pitch: AudioParam; volume: AudioParam };
let current: Race | undefined,
  wasFlat = -1,
  lap = 0,
  celebrate = 0,
  blip = 0,
  priorLoad = 0;
let grit: Voice,
  pads: Voice,
  road: Voice,
  turbo: Voice,
  spray: Voice,
  raw: AudioBuffer;
type Loop = {
  gain: GainNode;
  source: AudioBufferSourceNode;
  pan: StereoPannerNode;
};
const loops: Record<string, Loop> = {};
async function loadLoop(file: string, names = [file]) {
  try {
    const buffer = await ctx.decodeAudioData(
      await (await fetch("/sfx/" + file + ".ogg")).arrayBuffer(),
    );
    names.forEach((name, i) => {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        pan = ctx.createStereoPanner();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(pan).connect(out);
      source.start(0, i * 0.29);
      loops[name] = { source, gain, pan };
    });
  } catch {
    console.warn("Sound unavailable", file);
  }
}
function loop(name: string, volume: number, rate = 1, x = 0) {
  const m = loops[name];
  if (!m) return;
  smooth(m.source.playbackRate, rate, 0.025);
  smooth(m.pan.pan, x, 0.09);
  smooth(m.gain.gain, volume, 0.045);
}
function transient(freq: number, gain: number, seconds: number) {
  const source = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    amp = ctx.createGain(),
    t = ctx.currentTime;
  source.buffer = raw;
  f.type = "lowpass";
  f.frequency.value = freq;
  f.frequency.exponentialRampToValueAtTime(110, t + seconds);
  amp.gain.value = gain;
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  source.connect(f).connect(amp).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds);
}
let exhaust: Voice,
  bank: Voice,
  intake: Voice,
  wind: Voice,
  rubber: Voice,
  filter: BiquadFilterNode;
function smooth(p: AudioParam, v: number, t = 0.06) {
  p.setTargetAtTime(v, ctx.currentTime, t);
}
export function unlock() {
  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -19;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.004;
  out.connect(limiter).connect(ctx.destination);
  filter = ctx.createBiquadFilter();
  filter.frequency.value = 1250;
  filter.Q.value = 0.35;
  filter.connect(out);
  function voice(harmonics: number[]): Voice {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    g.gain.value = 0;
    o.setPeriodicWave(
      ctx.createPeriodicWave(
        new Float32Array(harmonics.length),
        Float32Array.from(harmonics),
      ),
    );
    o.connect(g).connect(filter);
    o.start();
    return { pitch: o.frequency, volume: g.gain };
  }
  // Fourier components of the crank, each bank and the complete firing sequence.
  exhaust = voice([0, 1, 0.43, 0.22, 0.18, 0.09, 0.05, 0.04]);
  bank = voice([0, 0.95, 0.15, 0.43, 0.02, 0.17, 0.15, 0.03]);
  intake = voice([0, 0.6, 1, 0.31, 0.08, 0.14, 0.07]);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
  function noise(): Voice {
    const source = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    f.type = "bandpass";
    f.Q.value = 0.72;
    g.gain.value = 0;
    source.buffer = buffer;
    source.loop = true;
    source.connect(f).connect(g).connect(out);
    source.start();
    return { pitch: f.frequency, volume: g.gain };
  }
  wind = noise();
  rubber = noise();
  grit = noise();
  road = noise();
  turbo = noise();
  pads = noise();
  spray = noise();
  raw = buffer;
  void loadLoop("motor", ["motor", "rival"]);
  void loadLoop("crowd");
  void loadLoop("rain");
  void loadLoop("brake");
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  });
}
export function beep(hz = 380, t = 0.05) {
  if (!ctx) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    now = ctx.currentTime;
  o.frequency.value = hz;
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime(0.058, now + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, now + t);
  o.connect(g).connect(out);
  o.start();
  o.stop(now + t);
}
export function sound(c: Config, r: Race | undefined, brake: boolean) {
  if (!ctx) return;
  smooth(out.gain, c.mute || document.hidden ? 0 : c.volume * 0.008);
  const p = r?.p,
    now = ctx.currentTime,
    env = c.environment / 100,
    fx = c.trackVolume / 100;
  if (r !== current) {
    current = r;
    gear = p?.gear ?? 1;
    wasFlat = p?.flat ?? -1;
    lap = p?.lap ?? 0;
    light = -10;
    impact = false;
    priorLoad = 0;
    celebrate = 0;
  }
  if (r && p) {
    if (p.lap > lap) {
      celebrate = now + 2.8;
      lap = p.lap;
    }
    // Main stands span 105 m before the line and 122 m after it.
    const stands =
      1 / (1 + (Math.max(0, -105 - r.relative, r.relative - 122) / 45) ** 2);
    loop(
      "crowd",
      env *
        stands *
        (now < celebrate || (r.time >= 0 && r.time < 2) ? 0.63 : 0.24),
      1,
      -0.19,
    );
    loop("rain", env * r.wetness * (c.cam === 1 ? 0.58 : 0.4));
  } else {
    loop("rain", 0);
    loop("crowd", 0);
  }
  if (!p || !r || p.job || (p.finish && !p.speed)) {
    for (const v of [
      exhaust,
      bank,
      intake,
      rubber,
      grit,
      road,
      turbo,
      pads,
      spray,
    ])
      smooth(v.volume, 0, 0.03);
    for (const name of ["motor", "rival", "brake"]) loop(name, 0);
    let level = 0,
      frequency = 550;
    if (p?.job) {
      const { stage, tire, elapsed } = phases(p);
      const wrench =
        stage === "Tires" &&
        ((tire > 0.44 && tire < 0.76) || (tire > 3.79 && tire < 4.08));
      const tool =
        (stage === "Engine" || stage === "Bodywork") &&
        Math.sin(elapsed * 15) > 0.74;
      level = wrench ? 0.16 : stage === "Fuel" ? 0.065 : tool ? 0.08 : 0;
      frequency = wrench ? 1050 + 200 * Math.sin(tire * 88) : tool ? 440 : 690;
    }
    smooth(wind.pitch, frequency);
    smooth(wind.volume, level, 0.022);
    return;
  }
  const speed = Math.min(1, Math.abs(p.speed) / 86),
    onboard = c.cam === 1 || c.cam === 5;
  const volume =
    c.engineLevel * 0.01 * (p.pit ? 0.62 : 1) * (onboard ? 0.85 : 1);
  if (gear !== p.gear) {
    if (p.gear < gear) blip = now + 0.115;
    else cut = now + 0.066;
    gear = p.gear;
    transient(720, volume * 0.28, 0.09);
  }
  if (priorLoad > 0.6 && p.load < 0.15 && p.speed > 12)
    transient(3200, volume * 0.105, 0.26);
  priorLoad = p.load;
  const load = now < cut ? 0.04 : now < blip ? 0.74 : p.load;
  const crank =
    (p.rpm / 60) * (1 + 0.002 * Math.sin(now * 37) + (now < blip ? 0.06 : 0));
  const firing = crank * [3, 4, 3, 5, 6][r.c.motor];
  const layer = (v: Voice, pitch: number, gain: number) => {
    smooth(v.pitch, pitch, 0.026);
    smooth(v.volume, gain, 0.034);
  };
  layer(exhaust, firing, (0.009 + 0.017 * load) * volume);
  layer(bank, firing * 0.5, (0.018 + 0.02 * load) * volume);
  layer(intake, crank, (0.037 + 0.034 * load) * volume);
  smooth(filter.frequency, 530 + crank * 2 + load * 620);
  loop(
    "motor",
    volume * (0.28 + 0.48 * load + 0.08 * speed),
    Math.max(0.43, ((crank * 3) / 380) * [1, 1.08, 0.96, 1.14, 1.2][r.c.motor]),
  );
  layer(
    turbo,
    730 + crank * 5,
    volume * speed * (0.01 + 0.045 * load) * (p.firing ? 2 : 1),
  );
  layer(wind, 320 + speed * 720, env * speed ** 1.8 * (onboard ? 0.062 : 0.14));
  layer(spray, 2350, env * r.wetness * speed * 0.13);
  const x = Math.abs(p.x),
    kerb = !p.pit && x > 6.45 && x < 7.55;
  layer(
    road,
    100 + p.speed * 2,
    fx * speed * (x > 7.55 && !p.pit ? 0.23 : 0.073),
  );
  loop(
    "brake",
    fx * speed * (kerb ? 0.54 : p.flat >= 0 ? 0.32 : 0),
    0.63 + speed * 1.22,
    p.x > 0 ? 0.34 : -0.34,
  );
  layer(
    pads,
    520 + speed * 950,
    fx * Math.min(1, p.speed / 8) * p.brakePressure * (0.036 + speed * 0.045),
  );
  layer(
    rubber,
    760 + speed * 580,
    fx *
      Math.min(1, p.speed / 10) *
      Math.min(
        0.19,
        0.17 * p.lock + 0.46 * Math.abs(p.slip) + (p.skid ? 0.036 : 0),
      ),
  );
  layer(grit, 2680, fx * p.scrape * 0.105);
  if (!impact && p.impact > 0 && p.impactEnergy > 0)
    transient(1550, Math.min(1, p.impactEnergy / 28000) * fx, 0.33);
  impact = p.impact > 0;
  if (p.flat !== wasFlat && p.flat >= 0) transient(5200, fx * 0.49, 0.4);
  wasFlat = p.flat;
  let distance = 65,
    pan = 0,
    rate = 1;
  for (const other of r.field) {
    if (other === p || other.finish) continue;
    const dx = other.x - p.x,
      L = r.route.length,
      dz = other.d - p.d - Math.round((other.d - p.d) / L) * L;
    const d = Math.hypot(dx, dz, 2);
    if (d >= distance) continue;
    distance = d;
    pan = Math.max(-0.9, Math.min(0.9, dx / d));
    const radial = ((other.speed - p.speed) * dz) / d;
    rate = ((0.53 + other.speed * 0.009) * 343) / (343 + radial);
  }
  loop("rival", volume * 0.34 * (1 - distance / 65) ** 2, rate, pan);
  const n = Math.floor(r.time);
  if (n !== light && n <= 0) {
    light = n;
    beep(n ? 380 : 625, n ? 0.1 : 0.22);
  }
}
