(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab11_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      cbOn: false,
      mode: 'STOP', // STOP | STAR | DELTA | TRIP
      timerSet: 5,
      elapsed: 0,
      logs: [],
      q1: '', conclusion: '',
    };
  };

  let state = loadState();
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        ...defaultState(), ...parsed,
        student: { ...defaultState().student, ...(parsed.student || {}) },
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        mode: 'STOP', elapsed: 0,
      };
    } catch { return defaultState(); }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const span = document.querySelector('#saveStatus span:last-child');
      if (span) span.textContent = 'บันทึกแล้วเมื่อ ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch { /* ignore */ }
    updateProgress();
  }

  function currentAmps() {
    if (!state.cbOn || state.mode === 'STOP' || state.mode === 'TRIP') return 0;
    if (state.mode === 'STAR') return Math.max(3.5, 20 * Math.exp(-state.elapsed * 0.45));
    return 10.0; // steady Delta run
  }

  function logEvent(action) {
    const km1 = state.mode === 'STAR' || state.mode === 'DELTA';
    state.logs.push({
      action,
      km1: km1 ? 'ON' : 'OFF',
      km2: state.mode === 'STAR' ? 'ON' : 'OFF',
      km3: state.mode === 'DELTA' ? 'ON' : 'OFF',
      t: state.elapsed.toFixed(1),
      amps: currentAmps().toFixed(1),
    });
    if (state.logs.length > 20) state.logs.shift();
  }

  function setBanner(msg, color = '#0369a1') {
    const el = document.getElementById('statusBanner');
    el.textContent = msg;
    el.style.color = color;
  }

  let rotorAngle = 0;
  let lastTs = 0;
  function animLoop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;

    if (state.cbOn && state.mode === 'STAR') {
      state.elapsed += dt;
      rotorAngle += dt * (110 + state.elapsed * 25);
      if (state.elapsed >= state.timerSet) {
        state.mode = 'DELTA';
        setBanner('✓ KT1 ครบเวลา! ปลด KM2 (Star) → ต่อ KM3 (Delta) เดินเครื่องเต็มกำลัง 380V/ขด', '#15803d');
        logEvent(`KT1 ครบ ${state.timerSet}s → สลับเป็น DELTA (Δ)`);
        saveState();
      }
      renderUI();
    } else if (state.cbOn && state.mode === 'DELTA') {
      state.elapsed += dt;
      rotorAngle += dt * 320;
      renderUI();
    }

    const r = document.getElementById('sdRotor');
    if (r) r.setAttribute('transform', `translate(110,245) rotate(${rotorAngle})`);
    requestAnimationFrame(animLoop);
  }

  function drawCurrChart() {
    const canvas = document.getElementById('sdCurrCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
    const pad = { top: 24, right: 20, bottom: 38, left: 48 };
    const pw = W - pad.left - pad.right, ph = H - pad.top - pad.bottom;

    const maxT = Math.max(8, state.timerSet + 4);
    const maxI = 68;
    const xOf = (t) => pad.left + (Math.min(maxT, t) / maxT) * pw;
    const yOf = (i) => pad.top + ph - (i / maxI) * ph;

    // Grid
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1;
    [0, 20, 40, 60].forEach((val) => {
      const y = yOf(val); ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + pw, y); ctx.stroke();
      ctx.fillStyle = '#64748b'; ctx.font = '11px JetBrains Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText(val + 'A', pad.left - 6, y + 4);
    });

    // DOL curve (dashed blue)
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath();
    for (let k = 0; k <= 80; k++) {
      const t = (k / 80) * maxT;
      const iVal = 10 + 50 * Math.exp(-t * 0.55);
      if (k === 0) ctx.moveTo(xOf(t), yOf(iVal)); else ctx.lineTo(xOf(t), yOf(iVal));
    }
    ctx.stroke(); ctx.setLineDash([]);

    // Star-Delta curve (solid orange/green)
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3; ctx.beginPath();
    for (let k = 0; k <= 100; k++) {
      const t = (k / 100) * maxT;
      let iVal = 3.5 + 16.5 * Math.exp(-t * 0.45);
      if (t >= state.timerSet) {
        const dt = t - state.timerSet;
        iVal = 10 + 18 * Math.exp(-dt * 1.4);
      }
      if (k === 0) ctx.moveTo(xOf(t), yOf(iVal)); else ctx.lineTo(xOf(t), yOf(iVal));
    }
    ctx.stroke();

    // Live cursor
    if (state.mode === 'STAR' || state.mode === 'DELTA') {
      const cx = xOf(state.elapsed);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx, pad.top); ctx.lineTo(cx, pad.top + ph); ctx.stroke();
    }

    ctx.fillStyle = '#0f172a'; ctx.font = '600 11.5px IBM Plex Sans Thai, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('เวลา (วินาที) — สังเกตกระแส Y ต่ำกว่า Δ 3 เท่า', pad.left + pw / 2, H - 10);
  }

  function renderUI() {
    const km1 = state.mode === 'STAR' || state.mode === 'DELTA';
    const km2 = state.mode === 'STAR';
    const km3 = state.mode === 'DELTA';
    const amps = currentAmps();

    document.getElementById('btnCB').textContent = `Q1: ${state.cbOn ? 'ON' : 'OFF'}`;
    document.getElementById('btnCB').classList.toggle('on', state.cbOn);
    document.getElementById('bulbY').classList.toggle('on', km2);
    document.getElementById('bulbD').classList.toggle('on', km3);
    document.getElementById('bulbErr').classList.toggle('on', state.mode === 'TRIP');

    document.getElementById('statMode').textContent = state.mode;
    document.getElementById('statTimer').textContent = `${Math.min(state.elapsed, state.timerSet).toFixed(1)} / ${state.timerSet.toFixed(1)} s`;
    document.getElementById('statCurr').textContent = `${amps.toFixed(1)} A`;
    document.getElementById('pwrTag').textContent = state.cbOn ? '380V ON' : 'OFF';
    document.getElementById('currTag').textContent = `${amps.toFixed(1)} A`;
    document.getElementById('sdMotorLbl').textContent = `M 3~ : ${state.mode}`;

    document.getElementById('boxKM1').setAttribute('fill', km1 ? '#dcfce7' : '#e2e8f0');
    document.getElementById('txtKM1').textContent = km1 ? 'ON' : 'OFF';
    document.getElementById('boxKM2').setAttribute('fill', km2 ? '#fef08a' : '#e2e8f0');
    document.getElementById('txtKM2').textContent = km2 ? 'ON (Y)' : 'OFF';
    document.getElementById('boxKM3').setAttribute('fill', km3 ? '#bbf7d0' : '#e2e8f0');
    document.getElementById('txtKM3').textContent = km3 ? 'ON (Δ)' : 'OFF';
    document.getElementById('txtKT1').textContent = `${Math.min(state.elapsed, state.timerSet).toFixed(1)} s`;

    const wd = document.getElementById('windingDiagram');
    if (km2) {
      wd.innerHTML = `
        <line x1="250" y1="130" x2="310" y2="180" stroke="#ca8a04" stroke-width="4.5"/>
        <line x1="370" y1="130" x2="310" y2="180" stroke="#ca8a04" stroke-width="4.5"/>
        <line x1="310" y1="240" x2="310" y2="180" stroke="#ca8a04" stroke-width="4.5"/>
        <circle cx="310" cy="180" r="8" fill="#facc15" stroke="#854d0e" stroke-width="2"/>
        <text x="310" y="275" text-anchor="middle" fill="#854d0e" font-size="13" font-weight="700">STAR (Y) — 220V / ขด</text>
      `;
    } else if (km3) {
      wd.innerHTML = `
        <polygon points="310,126 376,228 244,228" fill="rgba(34,197,94,0.18)" stroke="#16a34a" stroke-width="4.5" stroke-linejoin="round"/>
        <text x="310" y="275" text-anchor="middle" fill="#15803d" font-size="13" font-weight="700">DELTA (Δ) — 380V / ขด</text>
      `;
    } else {
      wd.innerHTML = `<text x="310" y="198" text-anchor="middle" fill="#94a3b8" font-size="12" font-weight="600">ขดลวดมอเตอร์ (ยังไม่จ่ายไฟ)</text>`;
    }

    drawCurrChart();

    const tbody = document.getElementById('logTableBody');
    if (!state.logs.length) tbody.innerHTML = `<tr class="empty-row"><td colspan="7">ยังไม่มีเหตุการณ์ — กด Q1 ON แล้วกด S1 START</td></tr>`;
    else tbody.innerHTML = state.logs.map((l, i) => `
      <tr><td>${i + 1}</td><td style="text-align:left;font-weight:600;">${l.action}</td><td>${l.km1}</td><td>${l.km2}</td><td>${l.km3}</td><td style="font-family:var(--font-mono);">${l.t}</td><td style="font-family:var(--font-mono);font-weight:700;">${l.amps} A</td></tr>
    `).join('');
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 15; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.logs.length >= 3) score += 55;
    document.getElementById('dot-sim').classList.toggle('done', state.logs.length >= 3);
    document.getElementById('dot-table').classList.toggle('done', state.logs.length >= 3);
    const qOk = state.q1 && state.conclusion.trim().length > 5;
    if (qOk) score += 30; document.getElementById('dot-quiz').classList.toggle('done', qOk);
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    document.getElementById('timerSet').addEventListener('change', (e) => { state.timerSet = Math.max(2, Math.min(15, Number(e.target.value) || 5)); saveState(); renderUI(); });

    document.getElementById('btnCB').addEventListener('click', () => {
      state.cbOn = !state.cbOn;
      if (!state.cbOn) { state.mode = 'STOP'; state.elapsed = 0; setBanner('ตัดเบรกเกอร์ Q1 — ไม่มีไฟเลี้ยง', '#64748b'); }
      else setBanner('Q1 ON — พร้อมกด S1 START เพื่อสตาร์ทแบบ Y → Δ', '#0369a1');
      logEvent(state.cbOn ? 'เปิดเบรกเกอร์ Q1 (ON)' : 'ปิดเบรกเกอร์ Q1 (OFF)');
      saveState(); renderUI();
    });
    document.getElementById('btnS0').addEventListener('click', () => {
      state.mode = 'STOP'; state.elapsed = 0;
      setBanner('กด S0 (STOP) — ตัดคอนแทคเตอร์ทั้งหมด มอเตอร์หยุด', '#0369a1');
      logEvent('กด S0 (STOP)'); saveState(); renderUI();
    });
    document.getElementById('btnS1').addEventListener('click', () => {
      if (!state.cbOn) return setBanner('กรุณาเปิดเบรกเกอร์ Q1 ก่อน!', '#dc2626');
      if (state.mode === 'TRIP') return setBanner('FR1 ตัดวงจรอยู่! กด RESET FR1 ก่อน', '#dc2626');
      if (state.mode === 'STAR' || state.mode === 'DELTA') return;
      state.mode = 'STAR'; state.elapsed = 0;
      setBanner(`กำลังสตาร์ทแบบ STAR (Y) — รอ KT1 นับครบ ${state.timerSet} วินาที...`, '#b45309');
      logEvent('กด S1 START → KM1 + KM2 (STAR)');
      saveState(); renderUI();
    });
    document.getElementById('btnTrip').addEventListener('click', () => {
      state.mode = 'TRIP'; state.elapsed = 0;
      setBanner('⚡ OVERLOAD! FR1 ตัดวงจรควบคุม ไฟแดง H3 ติด', '#dc2626');
      logEvent('จำลอง Overload Trip (FR1)'); saveState(); renderUI();
    });
    document.getElementById('btnResetFR').addEventListener('click', () => {
      if (state.mode === 'TRIP') state.mode = 'STOP';
      setBanner('รีเซ็ต FR1 เรียบร้อย — พร้อมเริ่มสตาร์ทใหม่', '#0f766e');
      logEvent('กด RESET FR1'); saveState(); renderUI();
    });

    document.getElementById('btnClearLog').addEventListener('click', () => { state.logs = []; saveState(); renderUI(); });
    document.getElementById('btnCheckQuiz').addEventListener('click', () => {
      const fb = document.getElementById('fb-q1');
      if (!state.q1) return;
      const ok = state.q1 === '33';
      fb.textContent = ok ? '✓ ถูกต้อง! การสตาร์ทแบบ Star (Y) ลดกระแสเริ่มต้นเหลือ 1/3 (33.3%) ของ Delta' : '✗ ยังไม่ถูกต้อง — ดูสมการ Istart(Y) = 1/3 Istart(Δ)';
      fb.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'radio' || el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = ['ลำดับ,เหตุการณ์,KM1,KM2,KM3,KT1(s),กระแส(A)', ...state.logs.map((l, i) => `${i + 1},"${l.action}",${l.km1},${l.km2},${l.km3},${l.t},${l.amps}`)];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab11-star-delta.csv'; document.body.appendChild(a); a.click(); a.remove();
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 11 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); renderUI(); updateProgress();
    });
  }

  document.querySelectorAll('[data-save]').forEach((el) => {
    const k = el.dataset.save;
    if (k.startsWith('student.')) el.value = state.student[k.split('.')[1]] || '';
    else if (el.type === 'radio') el.checked = state[k] === el.value;
    else el.value = state[k] ?? '';
  });
  document.getElementById('timerSet').value = state.timerSet;

  bindEvents();
  renderUI();
  updateProgress();
  requestAnimationFrame(animLoop);
})();
