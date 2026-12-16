// The Tuesday bass player: two harmless clues pick out one person from a schedule with no names.
(() => {
  'use strict';
  const root = document.getElementById('tuesday');
  if (!root) return;
  const clues = root.querySelector('.clues');
  const cells = [...root.querySelectorAll('td')];
  const status = root.querySelector('#tuesday-status');
  const buttons = [...clues.querySelectorAll('[data-value]')];
  const state = {day: null, inst: null};
  clues.hidden = false;
  function render() {
    const any = state.day || state.inst;
    const match = cells.filter(c => (!state.day || c.dataset.day === state.day) && (!state.inst || c.dataset.inst === state.inst));
    for (const c of cells) {
      const hit = match.includes(c);
      c.classList.toggle('dim', !!any && !hit);
      c.classList.toggle('hit', !!any && hit);
      c.classList.toggle('found', match.length === 1 && hit);
    }
    for (const b of buttons) b.setAttribute('aria-pressed', String(state[b.dataset.clue] === b.dataset.value));
    status.textContent = !any ? '18 students. Nobody is named.'
      : match.length === 1 ? 'One student fits. If you know the band, you know who it was.'
      : `${match.length} students fit. Add another clue.`;
    return match.length;
  }
  clues.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.clue === 'reset') state.day = state.inst = null;
    else state[b.dataset.clue] = state[b.dataset.clue] ? null : b.dataset.value;
    const n = render();
    document.dispatchEvent(new CustomEvent('reel-hit', {detail: {kind: n === 1 ? 2 : 3}}));
  });
  render();
})();
