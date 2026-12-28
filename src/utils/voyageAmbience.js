// 100% browser Web Audio API ambient texture synthesizer (zero network calls, voice-safe low ceiling)

const MAX_MASTER_GAIN = 0.16;

function createNoiseBuffer(ctx, type = 'pink', seconds = 3) {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (type === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.2;
    }
  } else {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

export function createVoyageAmbience() {
  let ctx = null;
  let master = null;
  let activeNodes = [];
  let timers = [];
  let currentMode = 'off';
  let currentVol = 0.35;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function clearActiveNodes() {
    timers.forEach((id) => window.clearInterval(id));
    timers = [];
    activeNodes.forEach((node) => {
      try { node.stop?.(); } catch { /* ignore */ }
      try { node.disconnect?.(); } catch { /* ignore */ }
    });
    activeNodes = [];
  }

  function start(mode = 'off', volume = currentVol) {
    currentVol = Math.max(0, Math.min(1, Number(volume) || 0));
    clearActiveNodes();
    currentMode = mode;

    if (!mode || mode === 'off') {
      if (ctx && master) {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      }
      return;
    }

    const audio = ensureContext();
    if (!audio || !master) return;

    master.gain.setTargetAtTime(currentVol * MAX_MASTER_GAIN, audio.currentTime, 0.25);

    if (mode === 'ocean') {
      const src = audio.createBufferSource();
      src.buffer = createNoiseBuffer(audio, 'brown', 4);
      src.loop = true;

      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;

      const lfo = audio.createOscillator();
      const lfoGain = audio.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 175;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(master);
      src.start();
      lfo.start();
      activeNodes.push(src, filter, lfo, lfoGain);
      return;
    }

    if (mode === 'rain') {
      const src = audio.createBufferSource();
      src.buffer = createNoiseBuffer(audio, 'pink', 3);
      src.loop = true;

      const hp = audio.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 420;
      const lp = audio.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(master);
      src.start();
      activeNodes.push(src, hp, lp);
      return;
    }

    if (mode === 'train') {
      // Soft cabin rumble
      const rumble = audio.createBufferSource();
      rumble.buffer = createNoiseBuffer(audio, 'brown', 3);
      rumble.loop = true;
      const lp = audio.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 160;
      const rGain = audio.createGain();
      rGain.gain.value = 0.7;
      rumble.connect(lp);
      lp.connect(rGain);
      rGain.connect(master);
      rumble.start();
      activeNodes.push(rumble, lp, rGain);

      // Gentle rhythmic rail clack-clack
      const clack = () => {
        if (!ctx || !master || currentMode !== 'train') return;
        [0, 0.18].forEach((offset) => {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(92, ctx.currentTime + offset);
          osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + offset + 0.06);
          env.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
          env.gain.linearRampToValueAtTime(0.28, ctx.currentTime + offset + 0.01);
          env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.08);
          osc.connect(env);
          env.connect(master);
          osc.start(ctx.currentTime + offset);
          osc.stop(ctx.currentTime + offset + 0.09);
        });
      };
      clack();
      timers.push(window.setInterval(clack, 1350));
      return;
    }

    if (mode === 'fireplace') {
      const rumble = audio.createBufferSource();
      rumble.buffer = createNoiseBuffer(audio, 'brown', 3);
      rumble.loop = true;
      const lp = audio.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 210;
      const rGain = audio.createGain();
      rGain.gain.value = 0.65;
      rumble.connect(lp);
      lp.connect(rGain);
      rGain.connect(master);
      rumble.start();
      activeNodes.push(rumble, lp, rGain);

      const crackle = () => {
        if (!ctx || !master || currentMode !== 'fireplace') return;
        if (Math.random() > 0.62) return;
        const dur = 0.025 + Math.random() * 0.03;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.25));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1200 + Math.random() * 1400;
        const cGain = ctx.createGain();
        cGain.gain.value = 0.35 + Math.random() * 0.35;
        src.connect(bp);
        bp.connect(cGain);
        cGain.connect(master);
        src.start();
      };
      timers.push(window.setInterval(crackle, 220));
    }
  }

  function setVolume(volume) {
    currentVol = Math.max(0, Math.min(1, Number(volume) || 0));
    if (ctx && master && currentMode !== 'off') {
      master.gain.setTargetAtTime(currentVol * MAX_MASTER_GAIN, ctx.currentTime, 0.08);
    }
  }

  function fadeOut(seconds = 8) {
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.2, seconds / 4));
    }
  }

  function stop() {
    currentMode = 'off';
    clearActiveNodes();
    if (ctx && master) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    }
  }

  function dispose() {
    stop();
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
      master = null;
    }
  }

  return { start, setVolume, fadeOut, stop, dispose };
}
