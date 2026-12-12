(() => {
  'use strict';
  const root = document.getElementById('trace');
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const slider = find('#trace-position');
  const duration = Number(slider.max);
  // SVG coordinates use elapsed seconds. Use those very same marks for playback.
  const events = [...root.querySelectorAll('[data-event]')].map(rect => {
    const start = Number(rect.getAttribute('x'));
    return { name: rect.dataset.event, start, end: start + Number(rect.getAttribute('width')) };
  });
  const at = t => events.filter(e => e.start <= t && t < e.end).map(e => e.name);
  const gaps = [];
  for (let s = 0; s < duration; s++) {
    if (at(s).length) continue;
    const last = gaps[gaps.length - 1];
    if (last && last.end === s) last.end++;
    else gaps.push({start:s, end:s+1});
  }
  const clock = t => [Math.floor(t / 60), t % 60].map(n => String(n).padStart(2,'0')).join(':');
  function update() {
    const t = Number(slider.value);
    const active = at(t);
    const i = gaps.findIndex(g => g.start <= t && t < g.end);
    let label;
    if (t === duration) label = 'End of the 184-second task.';
    else if (i >= 0) {
      const g = gaps[i];
      label = 'Gap ' + (i+1) + ' of ' + gaps.length + ' · ' + (g.end - g.start) + ' seconds unaccounted for, ending at ' + clock(g.end) + '.';
    } else {
      const overlap = active.includes('Approval A') && active.includes('Approval B');
      label = active.join(' + ') + (overlap ? ' · 18 seconds shared.' : '.');
    }
    root.style.setProperty('--cursor', (100 * t / duration) + '%');
    find('#trace-stamp').textContent = clock(t);
    find('#trace-reading').textContent = label;
    slider.setAttribute('aria-valuetext', t + ' seconds. ' + label);
  }
  function jump(t) {
    slider.value = String(t);
    update();
    find('#trace-announce').textContent = slider.getAttribute('aria-valuetext');
  }
  slider.addEventListener('input',update);
  find('#trace-overlap').addEventListener('click',()=>jump(102));
  find('#trace-gap').addEventListener('click',()=>{
    const next = gaps.find(g => g.start > Number(slider.value)) || gaps[0];
    jump(next.start);
  });
  update();
  find('.tr-head').hidden = false;
  find('.tr-control').hidden = false;
})();
