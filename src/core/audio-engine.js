export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let ambientGain = null;
  let activeNodes = [];

  let currentTrack = 'none';
  let currentVolume = 0.45;
  let muted = false;

  const bufferCache = {
    brown: null,
    rain: null,
  };

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(ctx.destination);

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0;
      ambientGain.connect(masterGain);
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function crossfadeBufferLoop(buffer, fadeSeconds = 0.25) {
    const fadeSamples = Math.min(
      Math.floor(buffer.length / 4),
      Math.floor(buffer.sampleRate * fadeSeconds)
    );
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const idxEnd = data.length - fadeSamples + i;
        const mixed = data[i] * t + data[idxEnd] * (1 - t);
        data[i] = mixed;
      }
    }
  }

  function buildBrownBuffer(audioCtx) {
    if (bufferCache.brown) return bufferCache.brown;
    const seconds = 5;
    const length = audioCtx.sampleRate * seconds;
    const buffer = audioCtx.createBuffer(2, length, audioCtx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lastOut = 0;
      let mean = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut;
        mean += lastOut;
      }
      mean /= length;
      let peak = 0;
      for (let i = 0; i < length; i++) {
        data[i] -= mean;
        const abs = Math.abs(data[i]);
        if (abs > peak) peak = abs;
      }
      const norm = peak > 0 ? 0.55 / peak : 1;
      for (let i = 0; i < length; i++) {
        data[i] *= norm;
      }
    }
    crossfadeBufferLoop(buffer, 0.3);
    bufferCache.brown = buffer;
    return buffer;
  }

  function buildPinkBuffer(audioCtx) {
    if (bufferCache.rain) return bufferCache.rain;
    const seconds = 5;
    const length = audioCtx.sampleRate * seconds;
    const buffer = audioCtx.createBuffer(2, length, audioCtx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        data[i] = pink * 0.075;
      }
    }
    crossfadeBufferLoop(buffer, 0.3);
    bufferCache.rain = buffer;
    return buffer;
  }

  function stopAmbientNodes() {
    for (const node of activeNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    activeNodes = [];
  }

  function effectiveGain() {
    if (muted || currentTrack === 'none') return 0;
    return Math.max(0, Math.min(1, currentVolume)) * 0.65;
  }

  function applyGainSmooth() {
    if (!ctx || !ambientGain) return;
    const now = ctx.currentTime;
    ambientGain.gain.cancelScheduledValues(now);
    ambientGain.gain.setTargetAtTime(effectiveGain(), now, 0.08);
  }

  function startTrack(track) {
    currentTrack = track === 'brown' || track === 'rain' ? track : 'none';
    if (currentTrack === 'none') {
      if (ctx && ambientGain) {
        const now = ctx.currentTime;
        ambientGain.gain.setTargetAtTime(0, now, 0.06);
        setTimeout(() => {
          if (currentTrack === 'none') stopAmbientNodes();
        }, 250);
      } else {
        stopAmbientNodes();
      }
      return;
    }

    const audioCtx = ensureContext();
    if (!audioCtx) return;

    stopAmbientNodes();

    if (currentTrack === 'brown') {
      const source = audioCtx.createBufferSource();
      source.buffer = buildBrownBuffer(audioCtx);
      source.loop = true;

      const lowpass = audioCtx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 420;
      lowpass.Q.value = 0.7;

      source.connect(lowpass);
      lowpass.connect(ambientGain);
      source.start();
      activeNodes = [source, lowpass];
    } else if (currentTrack === 'rain') {
      const source = audioCtx.createBufferSource();
      source.buffer = buildPinkBuffer(audioCtx);
      source.loop = true;

      const bodyFilter = audioCtx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.value = 1150;
      bodyFilter.Q.value = 0.5;

      const shimmerFilter = audioCtx.createBiquadFilter();
      shimmerFilter.type = 'bandpass';
      shimmerFilter.frequency.value = 2600;
      shimmerFilter.Q.value = 0.8;

      const shimmerGain = audioCtx.createGain();
      shimmerGain.gain.value = 0.16;

      // Subtle organic rain swell LFO
      const lfo = audioCtx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(bodyFilter.frequency);

      source.connect(bodyFilter);
      bodyFilter.connect(ambientGain);

      source.connect(shimmerFilter);
      shimmerFilter.connect(shimmerGain);
      shimmerGain.connect(ambientGain);

      source.start();
      lfo.start();
      activeNodes = [source, bodyFilter, shimmerFilter, shimmerGain, lfo, lfoGain];
    }

    applyGainSmooth();
  }

  function setVolume(vol) {
    currentVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    applyGainSmooth();
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    applyGainSmooth();
  }

  function playChime(kind = 'focus') {
    const audioCtx = ensureContext();
    if (!audioCtx || muted) return;

    const now = audioCtx.currentTime;
    const notes = kind === 'break'
      ? [
          { freq: 440, delay: 0, dur: 1.4, amp: 0.16 },
          { freq: 554.37, delay: 0.18, dur: 1.6, amp: 0.14 },
        ]
      : [
          { freq: 528, delay: 0, dur: 1.8, amp: 0.18 },
          { freq: 1056, delay: 0, dur: 1.1, amp: 0.05 },
          { freq: 659.25, delay: 0.24, dur: 2.0, amp: 0.14 },
        ];

    const chimeGain = audioCtx.createGain();
    chimeGain.gain.value = Math.max(0.25, currentVolume);
    chimeGain.connect(masterGain);

    for (const note of notes) {
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      env.gain.setValueAtTime(0.0001, now + note.delay);
      env.gain.exponentialRampToValueAtTime(note.amp, now + note.delay + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);

      osc.connect(env);
      env.connect(chimeGain);

      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.dur + 0.05);
    }
  }

  function playFlipClick() {
    if (muted) return;
    let audioCtx;
    try {
      audioCtx = ensureContext();
    } catch {
      return;
    }
    if (!audioCtx || audioCtx.state === 'suspended') return;

    const now = audioCtx.currentTime;
    const clickVol = Math.max(0.2, currentVolume);

    // 1. Short crisp mechanical paper/plastic leaf snap (~18ms filtered noise)
    const snapLength = Math.max(1, Math.floor(audioCtx.sampleRate * 0.018));
    const snapBuf = audioCtx.createBuffer(1, snapLength, audioCtx.sampleRate);
    const snapData = snapBuf.getChannelData(0);
    for (let i = 0; i < snapLength; i++) {
      const env = Math.pow(1 - i / snapLength, 2.2);
      snapData[i] = (Math.random() * 2 - 1) * env;
    }

    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = snapBuf;

    const bandpass = audioCtx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1750, now);
    bandpass.Q.value = 1.4;

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.14 * clickVol, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    noiseSrc.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSrc.start(now);

    // 2. Subtle damped mechanical body thump (210 Hz -> 90 Hz over 28ms)
    const thumpOsc = audioCtx.createOscillator();
    const thumpGain = audioCtx.createGain();
    thumpOsc.type = 'triangle';
    thumpOsc.frequency.setValueAtTime(210, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(90, now + 0.028);

    thumpGain.gain.setValueAtTime(0.08 * clickVol, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(masterGain);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.035);
  }

  function syncSettings({ track, volume, isMuted }) {
    currentVolume = Math.max(0, Math.min(1, Number(volume) ?? currentVolume));
    muted = Boolean(isMuted);
    if (track !== currentTrack) {
      startTrack(track);
    } else {
      applyGainSmooth();
    }
  }

  function destroy() {
    stopAmbientNodes();
    if (ctx && typeof ctx.close === 'function') {
      ctx.close().catch(() => {});
    }
    ctx = null;
  }

  return {
    startTrack,
    setVolume,
    setMuted,
    playChime,
    playFlipClick,
    syncSettings,
    destroy,
    getState: () => ({ track: currentTrack, volume: currentVolume, muted }),
  };
}
