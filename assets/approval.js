(() => {
  const get = id => document.getElementById(id);
  const day = get('day'), approve = get('approve'), status = get('status'), fp = get('fingerprint'), was = get('approved-fp');
  if (!day) return;
  document.querySelectorAll('#approval [data-js]').forEach(n => { n.hidden = false; });
  let revision = 0, approved = false, approvedHash = '';
  const short = h => h.slice(0, 8) + '…' + h.slice(-4);
  async function update(reset = false) {
    const current = ++revision;
    const expired = approved && !reset;
    approved = false;
    if (reset) { approvedHash = ''; was.hidden = true; }
    approve.disabled = true;
    day.setAttribute('aria-label', 'Switch delivery day, currently ' + day.textContent);
    status.textContent = expired ? 'Approval expired. Review the revised draft.' : 'Awaiting approval.';
    fp.textContent = 'Calculating…';
    try {
      const text = document.querySelector('.draft').textContent.slice(1, -1);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      if (revision !== current) return;
      const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      fp.textContent = hash;
      approve.disabled = false;
      if (approvedHash && hash === approvedHash) {
        fp.textContent = hash + '  ✓ matches';
        status.textContent = 'Same words as the draft you approved, and the fingerprint matches. The approval still did not come back. A person has to approve it again.';
      } else if (approvedHash) {
        status.textContent = 'Approval expired. The fingerprint no longer matches the one you approved.';
      }
    } catch {
      if (revision === current) fp.textContent = 'Hash unavailable. Use HTTPS in a modern browser.';
    }
  }
  get('edit').onclick = day.onclick = () => {
    day.textContent = day.textContent === 'Friday' ? 'Monday' : 'Friday';
    update();
  };
  approve.onclick = () => {
    approved = true;
    approvedHash = fp.textContent.split(' ')[0];
    was.hidden = false;
    was.querySelector('code').textContent = approvedHash;
    status.textContent = 'Approved for ' + day.textContent + '. Change the day to test the approval.';
    approve.disabled = true;
  };
  get('reset').onclick = () => { day.textContent = 'Friday'; update(true); };
  update(true);
})();
