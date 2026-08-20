const form = document.getElementById('checkinForm');
const checkinView = document.getElementById('checkinView');
const resultView = document.getElementById('resultView');
const resultInner = document.getElementById('resultInner');
const backBtn = document.getElementById('backBtn');
const submitBtn = document.getElementById('submitBtn');

function actionHref(action) {
  if (action.type === 'call') return action.value;
  return action.value; // link/chat placeholders for this demo
}

function renderResult(payload) {
  const { level, response } = payload;
  const actionsHtml = response.actions
    .map((a, i) => `
      <a class="action-item ${level === 'high' && i === 0 ? 'primary' : ''}" href="${actionHref(a)}">
        <span>${a.label}</span><span class="arrow">→</span>
      </a>`)
    .join('');

  resultInner.innerHTML = `
    <span class="result-badge ${level}">${level} priority</span>
    <h2 class="result-headline">${response.headline}</h2>
    <div class="action-list">${actionsHtml}</div>
  `;

  checkinView.classList.add('hidden');
  resultView.classList.remove('hidden');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending…';

  const alias = document.getElementById('alias').value;
  const message = document.getElementById('message').value;

  try {
    const res = await fetch('/api/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentAlias: alias, message }),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong. Please try again.');
    }
    renderResult(data);
  } catch (err) {
    alert(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send check-in';
  }
});

backBtn.addEventListener('click', () => {
  resultView.classList.add('hidden');
  checkinView.classList.remove('hidden');
  form.reset();
});
