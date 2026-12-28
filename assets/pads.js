(() => {
  'use strict';
  const box = document.querySelector('.sampler');
  if (!box) return;
  const find = q => box.querySelector(q);
  const button = key => find('[data-action="' + key + '"]');
  const pads = [...box.querySelectorAll('.ps-grid button')];
  const steps = [...box.querySelectorAll('.ps-steps i')];
  const voice = find('[data-screen="voice"]');
  const display = find('[data-screen="note"]');
  const hint = find('[data-screen="hint"]');
  const wave = find('.ps-wave'), tail = find('.ps-tail');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const notes = [60,62,64,67,69,72,74,76];
  const tones = ['Keys','Bell','Bass'];
  const levels = ['Muted','Low','Medium','High'];
  const preset = [0,2,3,null,4,3,2,1];
  const gains = [0,.09,.18,.26];
  const label = matchMedia('(pointer: coarse)').matches ? 'Tap the pads.' : 'Click a pad. Then keys 1–8 play too.';
  const name = i => 'CDEGACDE'[i] + ((i > 4 ? 5 : 4) - (tone === 2 ? 2 : 0));
  const midiNumber = i => notes[i] - (tone === 2 ? 24 : 0);
  // 96 bpm. A pair of eighths uses 270 + 210 ticks out of 480 per beat.
  const tickLength = 60 / 96 / 480;
  const ticks = i => i % 2 ? 210 : 270;
  let loop = preset.slice(), draft = null, tone = 0, level = 2;
  let ac, master, next, beat, interval, epoch = 0, running = false;
  let mutedMotion = false, raf = 0, lastFrame = 0, seen = true, lastHit = -1000, lastPad = 0;
  let clearDisplay;
  const voices = new Set(), visualTimers = new Set();
  const lit = Array(8);
  const visible = () => !document.hidden && !box.closest('[hidden],[inert],[aria-hidden="true"]') &&
    box.getClientRects().length > 0 && getComputedStyle(box).visibility === 'visible';
  const still = () => mutedMotion || reduced.matches;
  function draw(time) {
    const age = Math.max(0,time - lastHit);
    const impact = still() ? 0 : Math.exp(-age/325);
    const speed = time*.0027;
    let trace = '', ghost = '';
    for (let i = 0; i <= 100; i++) {
      const a = i * .062832;
      const phase = a*(1.8 + .6*Math.sin(speed*.45)) + speed*1.8;
      const ring = Math.sin(a*(3+lastPad) - speed*6) * impact * 10;
      const bloom = Math.sin(a*.5) * (14 + 5*Math.sin(speed) + impact*4);
      const point = (i === 0 ? 'M' : 'L') + (i*2.8).toFixed(1) + ' ';
      trace += point + (34 + Math.sin(phase)*bloom + ring).toFixed(1);
      ghost += point + (34 + Math.cos(phase*.91-speed*2)*bloom*.85 - ring*.7).toFixed(1);
    }
    wave.setAttribute('d', trace);
    tail.setAttribute('d', ghost);
  }
  function animate(time) {
    raf = 0;
    if (still() || !seen || !visible()) return;
    if (time-lastFrame > 33) { draw(time); lastFrame = time; }
    raf = requestAnimationFrame(animate);
  }
  function motion() {
    cancelAnimationFrame(raf);
    box.dataset.still = String(still());
    button('motion').textContent = mutedMotion ? 'Resume motion' : 'Pause motion';
    button('motion').setAttribute('aria-pressed',String(!mutedMotion));
    if (still()) draw(330);
    else if (seen && visible()) raf = requestAnimationFrame(animate);
  }
  function showPattern() {
    const values = draft || loop;
    steps.forEach((node,i) => {
      node.textContent = i >= values.length ? '–' : values[i] === null ? '·' : String(values[i]+1);
      node.classList.toggle('ps-current',!!draft && i === draft.length);
    });
    box.dataset.running = String(running);
    box.dataset.writing = String(!!draft);
    const play = button('loop'), write = button('write');
    play.lastElementChild.textContent = draft ? 'Rest' : running ? 'Stop' : 'Loop';
    play.setAttribute('aria-pressed',String(running));
    play.setAttribute('aria-label',draft ? 'Insert a rest' : running ? 'Stop loop' : 'Play loop at 96 BPM');
    play.setAttribute('aria-description',values.map(v => v === null ? 'rest' : name(v)).join(', '));
    write.lastElementChild.textContent = draft ? 'Cancel' : 'Write';
    write.setAttribute('aria-label',draft ? 'Cancel writing' : 'Write an eight-step loop');
    write.setAttribute('aria-pressed',String(!!draft));
    button('save').disabled = !!draft;
  }
  function knobs() {
    voice.textContent = '0'+(tone+1)+' / '+tones[tone].toUpperCase();
    for (const [b,text,angle] of [
      ['voice','Sound: '+tones[tone]+'. Change sound',[-55,10,85][tone]],
      ['volume','Level: '+levels[level].toLowerCase()+'. Change volume',[-126,-48,32,120][level]]
    ]) {
      button(b).style.setProperty('--ps-angle',angle+'deg');
      button(b).setAttribute('aria-label',text);
    }
    pads.forEach((p,i) => {
      p.lastElementChild.lastElementChild.textContent = name(i).slice(-1);
      p.setAttribute('aria-label','Play '+name(i)+', key '+(i+1));
    });
    if (master) master.gain.setTargetAtTime(gains[level],ac.currentTime,.009);
  }
  function flash(i) {
    const pad = pads[i];
    lastHit = performance.now(); lastPad = i;
    clearTimeout(lit[i]);
    pad.classList.add('ps-hit');
    lit[i] = setTimeout(() => pad.classList.remove('ps-hit'),195);
    if (!draft) {
      clearTimeout(clearDisplay);
      display.textContent = level ? name(i) : 'MUTED';
      clearDisplay = setTimeout(() => display.textContent = level ? 'READY' : 'MUTED',740);
    }
  }
  function stop() {
    ++epoch; running = false;
    clearInterval(interval); clearTimeout(clearDisplay);
    visualTimers.forEach(clearTimeout); visualTimers.clear();
    pads.forEach((p,i) => { clearTimeout(lit[i]); p.classList.remove('ps-hit'); });
    for (const osc of voices) { osc.stop(); osc.disconnect(); }
    voices.clear();
    display.textContent = draft ? (draft.length+1)+'/8' : level ? 'READY' : 'MUTED';
    if (!draft) hint.textContent = label;
    showPattern();
  }
  function reset() {
    draft = null; loop = preset.slice(); tone = 0; level = 2;
    lastHit = -1000;
    stop(); knobs(); hint.textContent = label;
  }
  function failed(token) {
    if (token !== epoch) return;
    if (running) stop();
    hint.textContent = 'Audio unavailable. You can still write a MIDI loop.';
  }
  function prepare() {
    const token = epoch;
    try {
      if (!ac || ac.state === 'closed') {
        const Audio = window.AudioContext || window.webkitAudioContext;
        ac = new Audio();
        master = ac.createGain(); master.gain.value = gains[level];
        master.connect(ac.destination);
      }
      if (ac.state !== 'running') ac.resume().catch(() => failed(token));
      document.dispatchEvent(new Event('pads-play'));
      return true;
    } catch { failed(token); return false; }
  }
  function sound(i,when) {
    if (!level) return;
    const hz = 440 * 2**((midiNumber(i)-69)/12);
    const partials = [[1,2,3],[1,2.01,4.12],[1,2,4]][tone];
    partials.forEach((ratio,j) => {
      // Bound repeated taps, even if an interrupted device holds old voices.
      if (voices.size >= 48) {
        const oldest = voices.values().next().value;
        oldest.stop(); oldest.disconnect(); voices.delete(oldest);
      }
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.frequency.value = hz * ratio;
      osc.type = tone === 2 && j === 0 ? 'triangle' : 'sine';
      const duration = [1.25,1.8,.74][tone]/(1+j*.57);
      gain.gain.setValueAtTime(0,when);
      gain.gain.linearRampToValueAtTime([.60,.18,.074][j],when+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
      osc.connect(gain).connect(master);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); voices.delete(osc); };
      osc.start(when); osc.stop(when+duration+.02);
      voices.add(osc);
    });
  }
  function append(i) {
    draft.push(i);
    if (draft.length === 8) {
      const valid = draft.some(v => v !== null);
      if (valid) loop = draft;
      draft = null;
      display.textContent = valid ? 'SET' : 'RESTS';
      hint.textContent = valid ? 'Press Loop or download MIDI.' : 'All rests. Previous loop kept.';
    } else {
      display.textContent = (draft.length+1)+'/8';
      hint.textContent = 'Choose pad or rest for step '+(draft.length+1)+'.';
    }
    showPattern();
  }
  function play(i) {
    if (!visible()) return;
    flash(i);
    if (draft) append(i);
    if (level && prepare()) {
      try { sound(i,ac.currentTime); } catch { failed(epoch); }
    }
  }
  function scheduler() {
    if (!running) return;
    if (!visible()) { stop(); return; }
    const now = ac.currentTime;
    if (next < now-.08) next = now+.01;
    while (next <= now+.09) {
      const step = beat, note = loop[step], token = epoch;
      if (note !== null) sound(note,next);
      const id = setTimeout(() => {
        visualTimers.delete(id);
        if (token !== epoch || !running) return;
        steps.forEach((n,j) => n.classList.toggle('ps-current',j===step));
        if (note !== null) flash(note);
      },Math.max(0,(next-now)*1000));
      visualTimers.add(id);
      next += ticks(step)*tickLength;
      beat = (step+1)%8;
    }
  }
  function tick() { try { scheduler(); } catch { failed(epoch); } }
  button('loop').onclick = () => {
    if (!visible()) return;
    if (draft) return append(null);
    if (running) { stop(); hint.textContent = label; return; }
    if (!prepare()) return;
    running = true; beat = 0; next = ac.currentTime+.012;
    showPattern(); hint.textContent = '96 BPM. Play along on the pads.';
    interval = setInterval(tick,25); tick();
  };
  button('write').onclick = () => {
    stop(); draft = draft ? null : [];
    showPattern();
    display.textContent = draft ? '1/8' : level ? 'READY' : 'MUTED';
    hint.textContent = draft ? 'Choose a pad or rest for each step.' : label;
  };
  button('reset').onclick = reset;
  button('voice').onclick = () => {
    tone = (tone+1)%tones.length; knobs();
    button('loop').setAttribute('aria-description', (draft||loop).map(v=>v===null?'rest':name(v)).join(', '));
  };
  button('volume').onclick = () => {
    level = (level+1)%levels.length; knobs();
    if (!draft) { clearTimeout(clearDisplay); display.textContent = levels[level].toUpperCase(); }
  };
  button('motion').onclick = () => { mutedMotion = !mutedMotion; motion(); };
  function midi() {
    const track = [0,255,81,3,9,137,104,0,192,[4,10,38][tone]];
    let pending = 0;
    function delta(n) { if (n>127) track.push(128+(n>>7)); track.push(n&127); }
    loop.forEach((v,i) => {
      if (v !== null) {
        delta(pending); track.push(144,midiNumber(v),94);
        delta(175); track.push(128,midiNumber(v),0);
        pending = ticks(i)-175;
      } else pending += ticks(i);
    });
    delta(pending); track.push(255,47,0);
    return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,0,0,track.length,...track]);
  }
  button('save').onclick = () => {
    if (draft) return;
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([midi()],{type:'audio/midi'}));
      a.download = 'JS-08-'+tones[tone]+'.mid';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href),30000);
    } catch { hint.textContent = 'This browser could not export MIDI.'; }
  };
  pads.forEach((pad,i) => {
    let pressed = false, touchEpoch;
    pad.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      pressed = true; touchEpoch = epoch; play(i);
    });
    pad.addEventListener('pointercancel',() => { pressed = false; });
    pad.addEventListener('pointerup',() => {
      // Some touch browsers grant activation only on release. Reuse the queued attack.
      if (pressed && touchEpoch === epoch && level && ac?.state === 'suspended' && visible()) {
        const token = epoch;
        ac.resume().catch(() => failed(token));
      }
    });
    pad.addEventListener('click', e => {
      if (!pressed || (e.detail === 0 && !e.pointerType)) play(i);
      pressed = false;
    });
  });
  document.addEventListener('keydown',e => {
    if (!visible() || !seen || !e.target.closest?.('.sampler') || e.repeat || e.defaultPrevented || e.isComposing ||
        e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        e.target.closest?.('input,textarea,select,[contenteditable],[role="textbox"]')) return;
    if (/^[1-8]$/.test(e.key)) play(Number(e.key)-1);
    if (e.key === 'Escape' && (running || draft)) { draft=null;stop();hint.textContent=label; }
  });
  document.addEventListener('pads-stop',stop);
  document.addEventListener('pads-visible',motion);
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); motion(); });
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',motion);
  reduced.addEventListener?.('change',motion);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      seen = entries[entries.length-1].isIntersecting;
      if (!seen && running) stop();
      motion();
    }).observe(box);
  }
  reset(); motion();
})();
