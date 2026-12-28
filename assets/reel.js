// The track: playhead, timecode, J/K/L, opt-in sound, cut direction and the home arrangement scrub.
(() => {
  'use strict';
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 760px)');
  const clips = [...document.querySelectorAll('.track a')];
  const cur = clips.findIndex(a => a.hasAttribute('aria-current'));
  const head = document.querySelector('.track .head');
  const stamps = [...document.querySelectorAll('[data-tc],[data-tc-local]')];
  const two = n => String(n).padStart(2, '0');
  const tc = (hour, sec) => [hour, Math.floor(sec / 60), Math.floor(sec % 60), Math.floor((sec % 1) * 25)].map(two).join(':');

  // Scrolling a page moves the playhead through its clip. One page is one minute of tape.
  let queued = false;
  function scrub() {
    queued = false;
    const max = doc.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    if (head) head.style.setProperty('--p', p.toFixed(4));
    const t = tc(cur + 1, p * 60);
    for (const s of stamps) if (s.textContent !== t) s.textContent = t;
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(scrub); } }, {passive: true});
  addEventListener('resize', scrub);
  scrub();

  // On a phone the track scrolls sideways. Keep the current clip in view without moving the page.
  const strip = document.querySelector('.track ol');
  if (strip && clips[cur]) {
    const a = clips[cur].parentElement;
    strip.scrollLeft = a.offsetLeft - (strip.clientWidth - a.offsetWidth) / 2;
  }

  // ---------- Sound: off until asked, remembered on this device ----------
  const KEY = 'js-portfolio-sound';
  let on = false, ac = null;
  try { on = localStorage.getItem(KEY) === 'on'; } catch { /* private mode */ }
  const button = document.querySelector('[data-sound]');
  function render() {
    if (!button) return;
    button.hidden = false;
    button.setAttribute('aria-pressed', String(on));
    button.lastElementChild.textContent = on ? 'on' : 'off';
    button.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on');
  }
  function context() {
    try {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
      if (ac.state !== 'running') ac.resume().catch(() => {});
      return ac;
    } catch { return null; }
  }
  let noise = null;
  function noiseBuffer(a) {
    if (noise) return noise;
    noise = a.createBuffer(1, a.sampleRate * .4, a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  // 0 rim, 1 kick, 2 snare, 3 hat, 4 tom
  function hit(kind = 0, delay = 0) {
    if (!on) return;
    const a = context();
    if (!a) return;
    const t = a.currentTime + .005 + delay;
    const out = a.createGain();
    out.gain.value = .5;
    out.connect(a.destination);
    const burst = (dur, type, freq, q, level) => {
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = noiseBuffer(a); f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      src.connect(f).connect(g).connect(out); src.start(t); src.stop(t + dur + .02);
    };
    const tone = (from, to, dur, level, type = 'sine') => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
    };
    if (kind === 0) { burst(.05, 'bandpass', 2400, 3, .7); tone(1700, 1100, .04, .25, 'triangle'); }
    if (kind === 1) tone(140, 45, .32, .9);
    if (kind === 2) { burst(.18, 'highpass', 1500, .7, .5); tone(220, 160, .1, .35, 'triangle'); }
    if (kind === 3) burst(.05, 'highpass', 7500, .7, .45);
    if (kind === 4) tone(190, 120, .28, .7);
    setTimeout(() => out.disconnect(), (delay + .6) * 1000);
  }
  document.addEventListener('reel-hit', e => hit(e.detail?.kind ?? 0, e.detail?.delay ?? 0));
  if (button) button.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not stored */ }
    render();
    hit(1); hit(3, .176); hit(2, .313);
  });
  render();

  // ---------- Cuts: remember the direction for the next page's transition ----------
  const index = url => clips.findIndex(a => a.pathname.replace(/index\.html$/, '') === url.pathname.replace(/index\.html$/, ''));
  function leaving(url) {
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname) return;
    const n = index(url);
    try { sessionStorage.setItem('reel-dir', n >= 0 && n < cur ? 'back' : 'forward'); } catch { /* no storage */ }
    hit(0);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    leaving(new URL(a.href, location.href));
  });

  // ---------- J / K / L like an editor ----------
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat || e.isComposing) return;
    // Only while focus is in the track, so a stray key elsewhere never leaves the page (WCAG 2.1.4).
    if (!e.target.closest?.('.track')) return;
    const k = e.key.toLowerCase();
    if (k === 'j' || k === 'l') {
      const a = clips[cur + (k === 'l' ? 1 : -1)];
      if (!a) return;
      e.preventDefault();
      leaving(new URL(a.href));
      location.href = a.href;
    } else if (k === 'k') {
      document.dispatchEvent(new Event('pads-stop'));
      const tape = document.getElementById('drum');
      if (tape && !tape.paused) document.getElementById('stop')?.click();
    }
  });

  // ---------- Home: scrub the arrangement ----------
  const arr = document.querySelector('[data-arr]');
  if (!arr) return;
  const bar = arr.querySelector('.scrub');
  const all = [...arr.querySelectorAll('.clip')];
  const screen = document.querySelector('.m-screen');
  const mon = screen && {lane: screen.querySelector('.m-lane'), title: screen.querySelector('.m-title'), line: screen.querySelector('.m-line'), tc: document.querySelector('[data-mtc]')};
  let x = 0, v = 0, target = 0, raf = 0, last = 0, live = null, down = null, dragged = false, touched = false;

  function show(clip) {
    if (clip === live) return;
    live?.classList.remove('live');
    live = clip;
    if (!clip) return;
    clip.classList.add('live');
    const lane = clip.closest('.lane');
    if (mon) {
      document.querySelector('.monitor').style.setProperty('--mc', getComputedStyle(clip).getPropertyValue('--c'));
      mon.lane.textContent = lane.querySelector('.lane-name span').textContent;
      mon.title.textContent = clip.querySelector('b').textContent;
      mon.line.textContent = clip.dataset.line || clip.querySelector('span').textContent;
      screen.classList.toggle('pic', !!clip.dataset.img);
      screen.style.backgroundImage = clip.dataset.img ? `linear-gradient(#0f111233 0%,#0f1112f2 62%), url("${clip.dataset.img}")` : '';
      if (!reduced.matches) { screen.classList.remove('cut'); void screen.offsetWidth; screen.classList.add('cut'); }
    }
    if (touched) hit(Number(lane.dataset.drum) + 1);
  }
  // Which clip is under the playhead? Prefer the lane the pointer is in.
  function pick(px, py) {
    const r = arr.getBoundingClientRect();
    const hits = all.filter(c => { const b = c.getBoundingClientRect(); return b.left - r.left <= px && px <= b.right - r.left; });
    if (!hits.length) return null;
    if (py != null) {
      const inLane = hits.find(c => { const b = c.closest('.lane').getBoundingClientRect(); return b.top - r.top <= py && py <= b.bottom - r.top; });
      if (inLane) return inLane;
    }
    return hits.find(c => !arr.dataset.solo || c.closest('.lane').classList.contains('soloed')) || hits[0];
  }
  function draw() {
    bar.style.transform = `translateX(${x.toFixed(2)}px)`;
    if (mon) {
      const r = arr.getBoundingClientRect(), left = 106, span = r.width - left - 10;
      const f = Math.min(1, Math.max(0, (x - left) / span));
      mon.tc.textContent = tc(0, f * 40); // 16 bars at 96 BPM is 40 seconds
    }
  }
  // A spring that follows the hand: a little overshoot, then it settles.
  function step(time) {
    const dt = Math.min(.032, (time - last) / 1000 || .016);
    last = time;
    const a = 320 * (target - x) - 26 * v;
    v += a * dt; x += v * dt;
    if (Math.abs(v) < 2 && Math.abs(target - x) < .3) { x = target; v = 0; raf = 0; draw(); return; }
    draw();
    raf = requestAnimationFrame(step);
  }
  function moveTo(px, py, clip) {
    target = px;
    arr.classList.add('on');
    show(clip !== undefined ? clip : pick(px, py));
    if (reduced.matches) { x = target; v = 0; draw(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  }
  const local = e => { const r = arr.getBoundingClientRect(); return [Math.max(106, Math.min(r.width - 10, e.clientX - r.left)), e.clientY - r.top]; };
  arr.addEventListener('pointermove', e => {
    if (narrow.matches) return;
    if (e.pointerType !== 'mouse' && !down) return;
    touched = true;
    if (down && Math.abs(e.clientX - down) > 6) dragged = true;
    moveTo(...local(e));
  });
  arr.addEventListener('pointerdown', e => { if (narrow.matches) return; down = e.clientX; dragged = false; touched = true; moveTo(...local(e)); });
  addEventListener('pointerup', () => { down = null; });
  // A drag that ends on a clip should not open it.
  arr.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
  arr.addEventListener('focusin', e => {
    const c = e.target.closest('.clip');
    if (!c || narrow.matches) return;
    touched = true;
    const r = arr.getBoundingClientRect(), b = c.getBoundingClientRect();
    moveTo(b.left - r.left + 2, null, c);
  });

  // Solo a lane, like a channel strip.
  for (const s of arr.querySelectorAll('.solo')) {
    s.hidden = false;
    s.addEventListener('click', () => {
      const lane = s.closest('.lane'), was = lane.classList.contains('soloed');
      arr.querySelectorAll('.lane').forEach(l => { l.classList.remove('soloed'); l.querySelector('.solo').setAttribute('aria-pressed', 'false'); });
      if (was) delete arr.dataset.solo;
      else { lane.classList.add('soloed'); s.setAttribute('aria-pressed', 'true'); arr.dataset.solo = lane.dataset.drum; }
    });
  }

  // The drum clips open the rack on the right instrument.
  for (const c of arr.querySelectorAll('a[href="#listen"],a[href="#rack"]')) {
    c.addEventListener('click', () => {
      const which = c.getAttribute('href') === '#listen' ? 'listen' : 'play';
      document.querySelector(`.selector [data-rack="${which}"]`)?.click();
    });
  }

  // Count in: the playhead travels to the first clip once the clips have landed.
  if (!narrow.matches) {
    const first = all[0];
    setTimeout(() => {
      if (live) return;
      const r = arr.getBoundingClientRect(), b = first.getBoundingClientRect();
      x = 106;
      moveTo(b.left - r.left + 2, null, first);
    }, reduced.matches ? 0 : 900);
  }
})();
