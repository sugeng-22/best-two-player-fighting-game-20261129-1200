// All sound is synthesized with WebAudio oscillators and filtered noise —
// there are no audio files. A tiny sequencer loops a moody bass line under
// the fight; hits, blocks and announcements are short shaped blips.

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let musicTimer = null;
  let step = 0;

  /** Browsers only allow audio after a gesture; call this on the first key. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    noise = noiseBuffer(ctx);
  }

  function tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function burst(seconds, filterFreq, volume, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  // A slow minor-key bass loop: two bars of eighth notes, very quiet, so the
  // rooftop feels alive without fighting the sound effects.
  const BASS = [55, 0, 55, 65.4, 0, 55, 0, 49, 55, 0, 55, 65.4, 0, 82.4, 0, 73.4];
  function playStep() {
    const note = BASS[step % BASS.length];
    step += 1;
    if (note) tone(note, note, 0.22, 'triangle', 0.16);
    if (step % 4 === 2) burst(0.03, 6000, 0.03);
  }

  return {
    unlock,
    startMusic() {
      if (!ctx || musicTimer !== null) return;
      step = 0;
      playStep();
      musicTimer = window.setInterval(playStep, 214);
    },
    stopMusic() {
      if (musicTimer !== null) window.clearInterval(musicTimer);
      musicTimer = null;
    },
    swing() {
      burst(0.08, 1400, 0.10);
    },
    whiff() {
      burst(0.05, 900, 0.05);
    },
    hit(heavy) {
      burst(0.12, heavy ? 500 : 800, heavy ? 0.5 : 0.35);
      tone(heavy ? 160 : 220, 60, 0.14, 'square', 0.25);
    },
    block() {
      tone(1200, 900, 0.06, 'square', 0.12);
      burst(0.05, 2600, 0.12);
    },
    jump() {
      tone(300, 620, 0.12, 'sine', 0.08);
    },
    ko() {
      tone(420, 40, 0.7, 'sawtooth', 0.3);
      burst(0.5, 300, 0.4);
    },
    announce(final) {
      tone(final ? 660 : 520, final ? 660 : 520, 0.1, 'square', 0.14);
      tone(final ? 880 : 660, final ? 880 : 660, 0.16, 'square', 0.14, 0.11);
    },
    select() {
      tone(740, 740, 0.06, 'square', 0.1);
    },
  };
}
