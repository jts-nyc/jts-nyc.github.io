(() => {
  const pads = [...document.querySelectorAll('.pad')];
  const [sound, level] = document.querySelectorAll('.knob');
  const screen = document.querySelector('#note');
  const voice = document.querySelector('#voice');
  const demo = document.querySelector('#demo');
  const bars = [...document.querySelectorAll('.display path')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const voices = ['Keys', 'Bell', 'Bass'];
  const volumes = ['Mute', 'Low', 'Medium', 'High'];
  const gains = [0, .08, .17, .28];
  const pitches = [0, 2, 4, 7, 9, 12, 14, 16];
  let audio, master, tone = 0, volume = 2, timer, idle, frame;
  function prepare() {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.gain.value = gains[volume];
      master.connect(audio.destination);
    }
    if (audio.state === 'suspended') audio.resume().catch(unavailable);
  }
  function unavailable() {
    document.querySelector('#hint').textContent = 'Audio unavailable';
  }
  function play(index) {
    const pad = pads[index];
    pad.classList.add('hit');
    clearTimeout(pad.release);
    pad.release = setTimeout(() => pad.classList.remove('hit'), 175);
    clearTimeout(idle);
    screen.textContent = volume ? pad.lastElementChild.textContent : 'MUTED';
    idle = setTimeout(() => screen.textContent = volume ? 'READY' : 'MUTED', 900);
    if (!reduced.matches) {
      cancelAnimationFrame(frame);
      const start = performance.now();
      function wave(now) {
        const t = Math.min((now - start) / 520, 1);
        bars.forEach((bar, i) => {
          bar.style.transform = 'scaleY(' + (1 + .56 * (1-t) * Math.sin(i*.18 + 18*t + index)) + ')';
        });
        if (t < 1) frame = requestAnimationFrame(wave);
      }
      frame = requestAnimationFrame(wave);
    }
    if (!volume) return;
    try { prepare(); } catch { unavailable(); return; }
    const time = audio.currentTime;
    const hz = 261.6256 * 2 ** (pitches[index] / 12) * (tone === 2 ? .25 : 1);
    const partials = [[1, 2, 3], [1, 2.01, 4.12], [1, 2, 4]][tone];
    partials.forEach((ratio, i) => {
      const osc = audio.createOscillator();
      const env = audio.createGain();
      const duration = [1.1, 1.8, .7][tone] / (1 + i * .65);
      osc.frequency.value = hz * ratio;
      osc.type = tone === 2 && !i ? 'triangle' : 'sine';
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime([.54, .17, .07][i], time + .012);
      env.gain.exponentialRampToValueAtTime(.0001, time + duration);
      osc.connect(env).connect(master);
      osc.start(time);
      osc.stop(time + duration + .02);
      osc.onended = () => { osc.disconnect(); env.disconnect(); };
    });
  }
  pads.forEach((pad,i) => pad.onclick = () => play(i));
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || !/^[1-8]$/.test(event.key)) return;
    if (event.target.closest('input,textarea,select,[contenteditable]')) return;
    play(Number(event.key) - 1);
  });
  sound.onclick = () => {
    tone = (tone + 1) % voices.length;
    sound.style.setProperty('--angle', [-48, 25, 103][tone] + 'deg');
    sound.setAttribute('aria-label', 'Change sound, currently ' + voices[tone]);
    voice.textContent = '0' + (tone + 1) + ' / ' + voices[tone].toUpperCase();
  };
  level.onclick = () => {
    volume = (volume + 1) % gains.length;
    level.style.setProperty('--angle', [-130, -48, 30, 115][volume] + 'deg');
    level.setAttribute('aria-label', 'Change volume, currently ' + volumes[volume]);
    if (master) master.gain.setTargetAtTime(gains[volume], audio.currentTime, .01);
    clearTimeout(idle);
    screen.textContent = volumes[volume].toUpperCase();
  };
  function stop() {
    clearTimeout(timer);
    timer = undefined;
    demo.setAttribute('aria-pressed', 'false');
    demo.innerHTML = '<span aria-hidden="true">▶</span> Play riff';
  }
  demo.onclick = () => {
    if (timer !== undefined) return stop();
    demo.setAttribute('aria-pressed', 'true');
    demo.innerHTML = '<span aria-hidden="true">■</span> Stop riff';
    const riff = [0, 2, 3, null, 4, 3, 2, 1, 0, null, 2, 3, 5, null, 4, 3, 1, 2, 3, null, 6, 5, 4, 2, 3, null, 1, 2, 0];
    let step = 0;
    function tick() {
      if (step === riff.length) return stop();
      const note = riff[step++];
      if (note !== null) play(note);
      timer = setTimeout(tick, step % 2 ? 190 : 145);
    }
    tick();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
})();
