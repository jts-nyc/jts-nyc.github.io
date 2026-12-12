(() => {
  const get = id => document.getElementById(id);
  const day = get('day'), approve = get('approve'), status = get('status');
  let revision = 0, approved = false;
  async function update(reset = false) {
    const current = ++revision;
    const expired = approved && !reset;
    approved = false;
    approve.disabled = true;
    day.setAttribute('aria-label', 'Switch delivery day, currently ' + day.textContent);
    status.textContent = expired ? 'Approval expired. Review the revised draft.' : 'Awaiting approval.';
    get('fingerprint').textContent = 'Calculating…';
    try {
      const text = document.querySelector('.draft').textContent.slice(1, -1);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      if (revision !== current) return;
      get('fingerprint').textContent = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      approve.disabled = false;
    } catch {
      if (revision === current) get('fingerprint').textContent = 'Hash unavailable. Use HTTPS in a modern browser.';
    }
  }
  get('edit').onclick = day.onclick = () => {
    day.textContent = day.textContent === 'Friday' ? 'Monday' : 'Friday';
    update();
  };
  approve.onclick = () => {
    approved = true;
    status.textContent = 'Approved for ' + day.textContent + '. Change the day to test the approval.';
    approve.disabled = true;
  };
  get('reset').onclick = () => { day.textContent = 'Friday'; update(true); };
  update(true);
})();
