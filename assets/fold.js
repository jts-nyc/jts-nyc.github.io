// MIDI Hero sketch: eight notes, a 25-key keyboard, and the octave moves that bring them into reach.
(() => {
  'use strict';
  const svg = document.querySelector('.fold-svg');
  if (!svg) return;
  const go = document.getElementById('fold-go'), reset = document.getElementById('fold-reset');
  const status = document.getElementById('fold-status');
  go.parentElement.hidden = false;
  const NS = 'http://www.w3.org/2000/svg';
  const LO = 36, HI = 84, W = 14, LOW = 48, HIGH = 72; // keyboard C3 to C5
  const riff = [43, 50, 55, 59, 62, 67, 74, 79];
  const black = n => [1, 3, 6, 8, 10].includes(n % 12);
  const el = (name, attrs, parent = svg) => {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent.append(node);
    return node;
  };
  const fits = n => n >= LOW && n <= HIGH;
  const fold = n => { while (n < LOW) n += 12; while (n > HIGH) n -= 12; return n; };
  svg.textContent = '';
  svg.setAttribute('aria-label', 'Eight notes of a part above a 25-key keyboard. Three sit past its edges.');
  // Lanes above the keys: lit inside the 25 keys.
  for (let m = LO; m <= HI; m++) if (fits(m)) el('rect', {x: (m - LO) * W, y: 0, width: W, height: 176, fill: black(m) ? '#15181a' : '#1d2124'});
  // A real keyboard: white keys are 12/7 lanes wide, black keys sit on top at their own lane.
  const WW = W * 12 / 7;
  let wi = 0;
  for (let m = LO; m <= HI; m++) {
    if (black(m)) continue;
    el('rect', {x: wi * WW + .5, y: 184, width: WW - 1, height: 62, rx: 2, fill: fits(m) ? '#f4f3ee' : '#4a4e50', opacity: fits(m) ? 1 : .6});
    wi++;
  }
  svg.setAttribute('viewBox', `0 0 ${Math.ceil(wi * WW)} 250`);
  for (let m = LO; m <= HI; m++) {
    if (!black(m)) continue;
    el('rect', {x: (m - LO) * W + 2, y: 184, width: W - 4, height: 38, rx: 1.5, fill: fits(m) ? '#15181a' : '#2a2d2f'});
  }
  const wx = m => { let n = 0; for (let k = LO; k < m; k++) if (!black(k)) n++; return n * WW; };
  el('rect', {x: wx(LOW) - 2, y: 180, width: wx(HIGH + 1) - wx(LOW) + 4, height: 70, rx: 4, fill: 'none', stroke: '#f3c63f', 'stroke-width': 2});
  const label = el('text', {x: wx(LOW), y: 170}); label.textContent = '25 KEYS';
  const out1 = el('text', {x: 4, y: 170}); out1.textContent = 'OUT OF REACH';
  const out2 = el('text', {x: wi * WW - 4, y: 170, 'text-anchor': 'end'}); out2.textContent = 'OUT OF REACH';
  const notes = riff.map((n, i) => {
    const r = el('rect', {class: 'note', x: (n - LO) * W + 1, y: 10 + i * 19, width: W - 2, height: 15, rx: 3});
    return {n, r};
  });
  const swung = i => { let t = 0; for (let j = 0; j < i; j++) t += j % 2 ? 137 : 176; return t; };
  function paint(folded) {
    notes.forEach(({n, r}, i) => {
      const shift = folded ? (fold(n) - n) * W : 0;
      r.style.transitionDelay = folded ? swung(i) + 'ms' : '0ms';
      r.style.transform = `translateX(${shift}px)`;
      const ok = folded || fits(n);
      r.setAttribute('fill', ok ? (shift ? '#ff8853' : '#f3c63f') : 'transparent');
      r.setAttribute('stroke', ok ? 'none' : '#ff8853');
      r.setAttribute('stroke-dasharray', ok ? '' : '3 2');
      r.setAttribute('stroke-width', '2');
    });
  }
  let folded = false;
  function set(next) {
    folded = next;
    paint(folded);
    const had = document.activeElement;
    go.disabled = folded; reset.disabled = !folded;
    // Disabling the pressed button would drop keyboard focus to the page.
    if (had === go && folded) reset.focus(); else if (had === reset && !folded) go.focus();
    const out = riff.filter(n => !fits(n)).length;
    status.textContent = folded
      ? `Folded. ${out} notes moved by one octave. The rhythm stayed the same.`
      : `${out} of ${riff.length} notes sit past the edges of 25 keys.`;
    if (folded) notes.forEach(({n}, i) => { if (!fits(n)) document.dispatchEvent(new CustomEvent('reel-hit', {detail: {kind: 4, delay: swung(i) / 1000 + .4}})); });
  }
  go.addEventListener('click', () => set(true));
  reset.addEventListener('click', () => set(false));
  set(false);
})();
