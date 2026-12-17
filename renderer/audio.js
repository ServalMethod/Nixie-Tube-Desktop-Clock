// Synthesized sound: no audio files. Everything is built with the Web Audio API.
(function () {
  'use strict';
  let ac = null, master = null, humGain = null, sizzleGain = null, noiseBuf = null;

  function makeNoise(seconds, crackle) {
    const n = Math.floor(ac.sampleRate * seconds), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) {
      let v = (Math.random() * 2 - 1) * (crackle ? 0.18 : 1);
      if (crackle && Math.random() < 0.0012) v = (Math.random() * 2 - 1) * 1.4; // sparse sparks
      d[i] = v;
    }
    return b;
  }

  function ensure() {
    if (ac) return true;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
      noiseBuf = makeNoise(0.2, false);

      // mains hum: 100 Hz and a couple of harmonics through a soft low-pass
      humGain = ac.createGain(); humGain.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      humGain.connect(lp); lp.connect(master);
      for (const [f, g] of [[100, 1], [200, 0.4], [300, 0.16]]) {
        const o = ac.createOscillator(), og = ac.createGain();
        o.type = 'sine'; o.frequency.value = f; og.gain.value = g; o.connect(og); og.connect(humGain); o.start();
      }

      // plasma sizzle: looping crackly noise, only audible while the tubes are ionized
      sizzleGain = ac.createGain(); sizzleGain.gain.value = 0;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.6;
      const src = ac.createBufferSource(); src.buffer = makeNoise(3, true); src.loop = true;
      src.connect(bp); bp.connect(sizzleGain); sizzleGain.connect(master); src.start();
      return true;
    } catch (e) { ac = null; return false; }
  }

  function tick() {
    if (!ensure()) return;
    const t = ac.currentTime;
    // relay click: a short band-passed noise burst plus a tiny low thump
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 1.1;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t, Math.random() * 0.1, 0.04);
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.05);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.5, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.08);
  }

  function chime() {
    if (!ensure()) return;
    const t = ac.currentTime;
    // soft bell: inharmonic partials with long exponential decays, struck twice
    for (const [delay, base] of [[0, 784], [0.42, 1046.5]]) {
      for (const [ratio, amp, dec] of [[1, 0.34, 3.2], [2.01, 0.14, 2.2], [2.76, 0.08, 1.6], [5.4, 0.03, 0.9]]) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = base * ratio;
        g.gain.setValueAtTime(0.0001, t + delay); g.gain.exponentialRampToValueAtTime(amp, t + delay + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dec);
        o.connect(g); g.connect(master); o.start(t + delay); o.stop(t + delay + dec + 0.05);
      }
    }
  }

  // Called a few times a second: keeps volume, hum and sizzle in step with the settings.
  function update(S, plasma) {
    const wanted = S.tick || S.hum || S.chime;
    if (!ac && !wanted) return;
    if (!ensure()) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t = ac.currentTime;
    const vol = Number.isFinite(S.volume) ? S.volume : 0.5, pl = Number.isFinite(plasma) ? plasma : 0;
    master.gain.setTargetAtTime(vol * vol, t, 0.05);
    humGain.gain.setTargetAtTime(S.hum ? 0.05 : 0, t, 0.4);
    sizzleGain.gain.setTargetAtTime(S.hum ? pl * 0.16 : 0, t, 0.25);
  }

  window.NixieAudio = { tick, chime, update };
})();
