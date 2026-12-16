(() => {
  const get = id => document.getElementById(id);
  const track = document.querySelector('.timeline');
  const status = get('status');
  if (!track) return;
  document.querySelector('.lab .controls').hidden = false;
  let revision, planned;
  function reset() {
    revision = 1;
    planned = null;
    track.className = 'timeline';
    get('last').textContent = '+ Close-up';
    get('plan').disabled = get('move').disabled = false;
    get('apply').disabled = true;
    status.textContent = 'The timeline has two clips.';
  }
  get('plan').onclick = () => {
    planned = revision;
    track.classList.add('planned');
    get('apply').disabled = false;
    status.textContent = 'Plan saved for revision ' + revision + '. Apply it or move the interview first.';
  };
  get('move').onclick = () => {
    revision++;
    track.classList.toggle('moved');
    status.textContent = 'Interview moved. The timeline is now at revision ' + revision + '.';
  };
  get('apply').onclick = () => {
    get('apply').disabled = true;
    if (planned !== revision) {
      track.classList.remove('planned');
      status.textContent = 'Stopped. The timeline changed after planning. Plan again to use the new cut.';
      return;
    }
    track.classList.add('applied');
    get('last').textContent = 'Close-up';
    get('plan').disabled = get('move').disabled = true;
    status.textContent = 'Close-up appended in this simulation. Reset to try a different path.';
  };
  get('reset').onclick = reset;
  reset();
})();
