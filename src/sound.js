// Ambient pad + random bells + the "nova" boom, all synthesized with Web Audio.
export function createSound(isOn) {
  let actx = null, master = null, bus = null, bellT = 0;

  const start = () => {
    const ctx = actx || (actx = new (window.AudioContext || window.webkitAudioContext)());
    ctx.resume();
    if (!master) {
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      bus = ctx.createGain(); bus.connect(master);
      const delay = ctx.createDelay(); delay.delayTime.value = .42;
      const fb = ctx.createGain(); fb.gain.value = .38;
      const wet = ctx.createGain(); wet.gain.value = .35;
      bus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(master);
      const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
      lfo.frequency.value = .07; lfoG.gain.value = 300; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      [130.81, 196, 261.63, 329.63, 392].forEach((fq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = fq; o.detune.value = (Math.random() - .5) * 8;
        g.gain.value = .035; o.connect(g); g.connect(lp); o.start();
      });
    }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(.55, ctx.currentTime, 1.2);
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const bell = () => {
      if (!isOn()) return;
      const t = ctx.currentTime, fq = notes[Math.floor(Math.random() * notes.length)];
      [[1, .07], [2.76, .018], [5.4, .006]].forEach(([m, v]) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = fq * m;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01);
        g.gain.exponentialRampToValueAtTime(.0001, t + 2.8 / m + .4);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + 3.5);
      });
      bellT = setTimeout(bell, 900 + Math.random() * 2200);
    };
    clearTimeout(bellT); bellT = setTimeout(bell, 600);
  };

  const stop = () => { clearTimeout(bellT); if (master) master.gain.setTargetAtTime(0, actx.currentTime, .4); };

  const nova = (power) => {
    const ctx = actx; if (!ctx || !isOn() || !master) return; const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(32, t + 1.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35 * power, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.4);
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.frequency.value = f; const s = t + .15 + i * .09;
      g2.gain.setValueAtTime(0, s); g2.gain.linearRampToValueAtTime(.05, s + .01); g2.gain.exponentialRampToValueAtTime(.0001, s + 3);
      o2.connect(g2); g2.connect(bus); o2.start(s); o2.stop(s + 3.2);
    });
  };

  const dispose = () => { clearTimeout(bellT); if (actx) actx.close(); actx = master = bus = null; };

  return { start, stop, nova, dispose };
}
