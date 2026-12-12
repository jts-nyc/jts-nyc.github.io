(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const audio = id('drum');
  if (!audio) return;
  const deck = id('deck'), readout = id('readout'), clock = id('clock');
  const bar = id('bar'), stop = id('stop');
  const length = 12, barStart = 7.2, barEnd = 9.6;
  let take = 'a', active = null, frame = 0, timer = 0;

  audio.preload = 'metadata';
  audio.loop = false;
  readout.setAttribute('role', 'status');
  readout.setAttribute('aria-live', 'polite');
  readout.setAttribute('aria-atomic', 'true');
  clock.setAttribute('aria-live', 'off');

  function draw(time) {
    const t = Math.min(length, Math.max(0, time || 0));
    deck.style.setProperty('--time', (100 * t / length).toFixed(4) + '%');
    const stamp = '00:' + t.toFixed(1).padStart(4, '0');
    if (clock.textContent !== stamp) clock.textContent = stamp;
  }

  function finish(message, time) {
    active = null;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    audio.pause();
    deck.dataset.playing = 'idle';
    if (message) readout.textContent = message;
    draw(time);
  }

  function fail() {
    finish('Audio unavailable. Try playing again or open the answer below.', 0);
  }

  function update() {
    if (!active || !active.started || audio.seeking) return;
    const t = audio.currentTime;
    if (t >= active.end || audio.ended) {
      finish(active.name + ' finished.', active.end);
    } else {
      draw(t);
    }
  }

  function animate(run) {
    if (active !== run) return;
    update();
    if (active === run) frame = requestAnimationFrame(() => animate(run));
  }

  // Use the media clock, even if the browser delayed decoding or buffered mid-bar.
  function watchEnd(run) {
    if (active !== run) return;
    update();
    if (active === run) {
      const ms = 1000 * (run.end - audio.currentTime);
      timer = setTimeout(() => watchEnd(run), Math.max(12, ms));
    }
  }

  function started(run) {
    if (active !== run || run.started || audio.paused) return;
    run.started = true;
    deck.dataset.playing = run.mode;
    readout.textContent = 'Playing ' + run.name + '.';
    animate(run);
    watchEnd(run);
  }

  function play(mode) {
    const excerpt = mode === 'bar';
    if (!excerpt) take = mode;
    const label = 'Take ' + take.toUpperCase();
    bar.setAttribute('aria-label', 'Play bar 3 of ' + label);
    const run = {
      name: label + (excerpt ? ', bar 3' : ''),
      start: excerpt ? barStart : 0,
      end: excerpt ? barEnd : length,
      mode, started: false
    };
    finish('Loading ' + run.name + '…', run.start);
    active = run;
    try {
      if (audio.error) audio.load();
      // Keep play() inside the click for mobile browsers. With no metadata yet,
      // currentTime sets the default start. Recheck it once the resource is ready.
      if (audio.readyState) audio.currentTime = run.start;
      else {
        try { audio.currentTime = run.start; } catch { /* deferred seek */ }
      }
      const result = audio.play();
      if (result) result.then(() => started(run), error => {
        if (active !== run) return;
        if (error.name === 'NotAllowedError') {
          finish('Playback was blocked. Allow audio and press Play again.', 0);
        } else fail();
      });
    } catch { fail(); }
  }

  audio.addEventListener('loadedmetadata', () => {
    if (active && !active.started && audio.currentTime !== active.start) {
      try { audio.currentTime = active.start; } catch { fail(); }
    }
  });
  audio.addEventListener('playing', () => { if (active) started(active); });
  audio.addEventListener('timeupdate', update);
  audio.addEventListener('ended', () => { if (active && audio.ended) update(); });
  audio.addEventListener('pause', () => {
    if (active && active.started && audio.paused) {
      update();
      if (active) finish('Playback interrupted.', audio.currentTime);
    }
  });
  audio.addEventListener('error', () => { if (active && audio.error) fail(); });
  function silence() {
    if (active) finish('Stopped.', 0);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });
  window.addEventListener('pagehide', silence);

  for (const [button, mode] of [[id('play-a'), 'a'], [id('play-b'), 'b'], [bar, 'bar']]) {
    button.setAttribute('aria-controls', 'drum');
    button.addEventListener('click', () => play(mode));
  }
  stop.setAttribute('aria-controls', 'drum');
  stop.addEventListener('click', () => finish('Stopped.', 0));
  bar.setAttribute('aria-label', 'Play bar 3 of Take A');
  deck.dataset.playing = 'idle';
  draw(0);
})();
