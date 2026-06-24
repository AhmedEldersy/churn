const API_BASE = 'http://localhost:8000';

// ---- Toggle buttons ----
document.querySelectorAll('.toggle-group').forEach(group => {
  group.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
});

// ---- Helpers ----
function getToggleValue(groupName) {
  const group = document.querySelector(`.toggle-group[data-name="${groupName}"]`);
  const active = group?.querySelector('.toggle-btn.active');
  return active ? active.dataset.value : null;
}

function showError(msg) {
  const el = document.getElementById('formError');
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideError() {
  document.getElementById('formError').classList.add('hidden');
}

function setLoading(on) {
  const btn    = document.getElementById('submitBtn');
  const text   = btn.querySelector('.btn-text');
  const icon   = btn.querySelector('.btn-icon');
  const loader = btn.querySelector('.btn-loader');
  btn.disabled = on;
  text.textContent = on ? 'Running Model…' : 'Run Prediction';
  icon.classList.toggle('hidden', on);
  loader.classList.toggle('hidden', !on);
}

// ---- Gauge animation ----
function animateGauge(score) {
  // score: 0 = stay, 1 = churn
  const totalLength = 251.2;
  const fill        = document.getElementById('gaugeFill');
  const needle      = document.getElementById('gaugeNeedle');

  // Target offset (0 = full teal, 251 = empty)
  const targetOffset = totalLength * (1 - score);
  // Needle angle: -90 (full left / stay) to +90 (full right / churn)
  const targetAngle  = -90 + score * 180;

  // Set color
  if (score >= 0.5) {
    fill.setAttribute('stroke', '#FF4757');
    fill.style.filter = 'drop-shadow(0 0 8px rgba(255,71,87,0.6))';
  } else {
    fill.setAttribute('stroke', '#00D4AA');
    fill.style.filter = 'drop-shadow(0 0 8px rgba(0,212,170,0.6))';
  }

  // Animate
  let start    = null;
  const from   = totalLength;  // start empty
  const fromA  = -90;

  function step(ts) {
    if (!start) start = ts;
    const progress = Math.min((ts - start) / 900, 1);
    const ease     = 1 - Math.pow(1 - progress, 3); // cubic ease-out

    fill.setAttribute('stroke-dashoffset', from + (targetOffset - from) * ease);

    const angle = fromA + (targetAngle - fromA) * ease;
    needle.setAttribute('transform', `rotate(${angle}, 100, 100)`);

    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ---- Show result ----
function showResult(prediction) {
  const card    = document.getElementById('resultCard');
  const verdict = document.getElementById('resultVerdict');

  const isChurn = prediction === 1;

  // Texts
  document.getElementById('verdictIcon').textContent  = isChurn ? '⚠️' : '✅';
  document.getElementById('verdictTitle').textContent = isChurn ? 'High Churn Risk' : 'Customer Likely to Stay';
  document.getElementById('verdictDesc').textContent  = isChurn
    ? 'This customer shows signs of leaving. Consider proactive retention actions.'
    : 'This customer profile is stable. No immediate intervention needed.';

  document.getElementById('metaScore').textContent  = prediction;
  document.getElementById('metaRisk').textContent   = isChurn ? 'High 🔴' : 'Low 🟢';
  document.getElementById('metaAction').textContent = isChurn ? 'Intervene' : 'Monitor';

  // Gauge score
  const gaugeScore = isChurn ? 0.82 : 0.18;

  // Show card
  card.classList.remove('hidden');
  setTimeout(() => {
    card.classList.add('visible');
    animateGauge(gaugeScore);
  }, 50);

  // Style card
  if (isChurn) {
    card.classList.add('churn-result');
  } else {
    card.classList.remove('churn-result');
  }

  // Scroll to result
  setTimeout(() => {
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
}

// ---- Reset ----
document.getElementById('resetBtn').addEventListener('click', () => {
  const card = document.getElementById('resultCard');
  card.classList.remove('visible', 'churn-result');
  card.classList.add('hidden');
  document.getElementById('predictForm').reset();
  // Reset toggles
  document.querySelectorAll('.toggle-group').forEach(g => {
    g.querySelectorAll('.toggle-btn').forEach((b, i) => {
      b.classList.toggle('active', i === 0);
    });
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ---- Form submit ----
document.getElementById('predictForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError();

  // Collect values
  const tenure   = parseFloat(document.getElementById('tenure').value);
  const monthly  = parseFloat(document.getElementById('monthly').value);
  const total    = parseFloat(document.getElementById('total').value);
  const contract = document.getElementById('contract').value;
  const internet = document.getElementById('internet').value;
  const payment  = document.getElementById('payment').value;
  const tech     = getToggleValue('techSupport');
  const security = getToggleValue('onlineSecurity');

  // Validate
  if (isNaN(tenure) || isNaN(monthly) || isNaN(total)) {
    showError('Please fill in all numeric fields correctly.');
    return;
  }
  if (!contract || !internet || !payment) {
    showError('Please select all dropdown options.');
    return;
  }

  const payload = {
    'Tenure Months':    tenure,
    'Contract':         contract,
    'Monthly Charges':  monthly,
    'Total Charges':    total,
    'Internet Service': internet,
    'Tech Support':     tech,
    'Online Security':  security,
    'Payment Method':   payment,
  };

  setLoading(true);

  try {
    const params = new URLSearchParams(payload).toString();
    const res    = await fetch(`${API_BASE}/predict?${params}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Server error: ${res.status}`);
    }

    const data = await res.json();
    showResult(data.prediction);

  } catch (err) {
    // For demo purposes — show mock result if API not running
    if (err.message.includes('fetch') || err.message.includes('Failed')) {
      console.warn('API not reachable. Showing demo result.');
      const mockPrediction = Math.random() > 0.5 ? 1 : 0;
      showResult(mockPrediction);
      showError('⚠️ Could not reach API (localhost:8000). Showing a demo result.');
    } else {
      showError(`Prediction failed: ${err.message}`);
    }
  } finally {
    setLoading(false);
  }
});
