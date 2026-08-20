const loginView = document.getElementById('loginView');
const listView = document.getElementById('listView');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const entriesEl = document.getElementById('entries');

let sessionToken = null; // kept in memory only — never persisted to localStorage

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/counselor/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sign-in failed.');

    sessionToken = data.token;
    loginView.classList.add('hidden');
    listView.classList.remove('hidden');
    await loadEntries();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

async function loadEntries() {
  entriesEl.innerHTML = '<p class="sub">Loading…</p>';
  try {
    const res = await fetch('/api/counselor/checkins', {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load check-ins.');

    if (data.records.length === 0) {
      entriesEl.innerHTML = '<p class="sub">No check-ins yet.</p>';
      return;
    }

    entriesEl.innerHTML = data.records
      .map(
        (r) => `
      <div class="entry">
        <div class="entry-meta">
          <span>${r.studentAlias || 'anonymous'} · ${new Date(r.createdAt).toLocaleString()}</span>
          <span class="tag ${r.riskLevel}">${r.riskLevel}</span>
        </div>
        <div class="entry-message">${escapeHtml(r.message)}</div>
      </div>`
      )
      .join('');
  } catch (err) {
    entriesEl.innerHTML = `<p class="error-msg">${err.message}</p>`;
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
