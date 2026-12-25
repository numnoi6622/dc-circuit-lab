(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab7_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      s1: true, s2: false, s3: false, s4: false,
      lampRows: [],
      pfcP: 2500, pfcV: 220, pfcPf1: 0.75, pfcPf2: 0.95,
      q1: '', q2: '', q3: '', q4: '', q5: '', conclusion: '',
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
        lampRows: Array.isArray(parsed.lampRows) ? parsed.lampRows : [],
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
  function showToast(msg) {
    const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(showToast._tm); showToast._tm = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ==================== EXP 1: LAMPS + CAPACITORS ====================
  function calcLampCircuit() {
    const V = 220, f = 50;
    const lamps = (state.s1 ? 1 : 0) + (state.s2 ? 2 : 0);
    const capUf = (state.s3 ? 20 : 0) + (state.s4 ? 20 : 0);
    const P = lamps * 100; // 100W incandescent lamp
    const Q = capUf > 0 ? -(2 * Math.PI * f * (capUf * 1e-6) * V * V) : 0; // capacitive = negative (leading)
    const S = Math.sqrt(P * P + Q * Q);
    const I = S / V;
    const pf = S > 0 ? P / S : 1;
    const mode = capUf > 0 ? 'Leading' : 'Unity';
    const label = `${lamps} หลอด${capUf > 0 ? ` + ${capUf} µF` : ''}`;
    return { V, I, P, Q, S, pf, mode, label };
  }

  function renderLamp() {
    ['s1', 's2', 's3', 's4'].forEach((k, idx) => {
      const btn = document.getElementById(`btnS${idx + 1}`);
      btn.textContent = `S${idx + 1}: ${state[k] ? 'ON' : 'OFF'}`;
      btn.classList.toggle('active', state[k]);
    });
    document.getElementById('lamp1Glow').setAttribute('fill', state.s1 ? '#fef08a' : '#e2e8f0');
    document.getElementById('lamp1Glow').setAttribute('stroke', state.s1 ? '#eab308' : '#64748b');
    document.getElementById('lamp2Glow').setAttribute('fill', state.s2 ? '#fef08a' : '#e2e8f0');
    document.getElementById('lamp2Glow').setAttribute('stroke', state.s2 ? '#eab308' : '#64748b');

    const c = calcLampCircuit();
    document.getElementById('pmSvgText').textContent = `${c.P.toFixed(0)}W | PF=${c.pf.toFixed(2)}`;
    document.getElementById('lMI').textContent = `${c.I.toFixed(3)} A`;
    document.getElementById('lMP').textContent = `${c.P.toFixed(0)} W`;
    document.getElementById('lMQ').textContent = `${Math.abs(c.Q).toFixed(0)} var`;
    document.getElementById('lMPf').textContent = `${c.pf.toFixed(2)} ${c.mode}`;
    document.getElementById('statPfNow').textContent = `${c.pf.toFixed(2)}`;

    const tbody = document.getElementById('lampTableBody');
    document.getElementById('statLampRows').textContent = `${state.lampRows.length} / 4 เงื่อนไข`;
    if (!state.lampRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">ยังไม่มีข้อมูล — คลิกสวิตช์ S1–S4 บนวงจรแล้วกดบันทึก</td></tr>`;
      return;
    }
    tbody.innerHTML = state.lampRows.map((r, i) => `
      <tr>
        <td style="font-weight:600;">${r.label}</td>
        <td style="font-family:var(--font-mono);">${r.V}</td>
        <td style="font-family:var(--font-mono);">${r.I.toFixed(3)}</td>
        <td style="font-family:var(--font-mono);">${r.P.toFixed(0)}</td>
        <td style="font-family:var(--font-mono);">${r.S.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.Q.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.pf.toFixed(2)} (${r.mode})</td>
        <td class="no-print"><button type="button" class="row-del-btn" data-del-lr="${i}">✕</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-del-lr]').forEach((b) => b.addEventListener('click', () => { state.lampRows.splice(Number(b.dataset.delLr), 1); saveState(); renderLamp(); }));
  }

  // ==================== EXP 2: POWER TRIANGLE & PFC ====================
  function renderPfc() {
    const P = Math.max(1, Number(state.pfcP) || 2500);
    const V = Math.max(10, Number(state.pfcV) || 220);
    const pf1 = Math.max(0.2, Math.min(0.999, Number(state.pfcPf1) || 0.75));
    const pf2 = Math.max(pf1, Math.min(1, Number(state.pfcPf2) || 0.95));
    const f = 50;

    const phi1 = Math.acos(pf1);
    const phi2 = Math.acos(pf2);
    const Q1 = P * Math.tan(phi1);
    const Q2 = P * Math.tan(phi2);
    const Qc = Math.max(0, Q1 - Q2);
    const S1 = P / pf1;
    const S2 = P / pf2;
    const I1 = S1 / V;
    const I2 = S2 / V;
    const capUf = (Qc / (2 * Math.PI * f * V * V)) * 1e6;
    const iDropPct = ((I1 - I2) / I1) * 100;

    document.getElementById('pfcQc').textContent = `${(Qc / 1000).toFixed(2)} kvar`;
    document.getElementById('pfcCap').textContent = `${capUf.toFixed(1)} µF`;
    document.getElementById('pfcI1').textContent = `${I1.toFixed(2)} A`;
    document.getElementById('pfcI2').textContent = `${I2.toFixed(2)} A`;
    document.getElementById('statCapFix').textContent = `${capUf.toFixed(1)} µF`;
    document.getElementById('pfcSaveNote').innerHTML = `กระแสรวมลดลง <strong>${(I1 - I2).toFixed(2)} A (${iDropPct.toFixed(1)}%)</strong> ทำให้กำลังสูญเสียในสายส่ง (I²R) ลดลงอย่างมาก`;

    // Draw Power Triangle
    const canvas = document.getElementById('powerTriangleCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);

    const ox = 60, oy = H - 46;
    const maxP = Math.max(P * 1.18, 1);
    const maxQ = Math.max(Q1 * 1.18, P * 0.65);
    const scaleX = (W - 140) / maxP;
    const scaleY = (H - 90) / maxQ;
    const scale = Math.min(scaleX, scaleY);

    const px = ox + P * scale;
    const q1y = oy - Q1 * scale;
    const q2y = oy - Q2 * scale;

    // Original Triangle (Red/Amber)
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(px, q1y); ctx.lineTo(px, oy); ctx.stroke();
    ctx.setLineDash([]);

    // Improved Triangle (Teal/Green)
    ctx.fillStyle = 'rgba(15, 118, 110, 0.12)';
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(px, oy); ctx.lineTo(px, q2y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(px, oy); ctx.lineTo(px, q2y); ctx.closePath(); ctx.stroke();

    // Qc arrow (Blue)
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 12, q1y); ctx.lineTo(px + 12, q2y); ctx.stroke();

    ctx.font = '700 12px JetBrains Mono, monospace';
    ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center';
    ctx.fillText(`P = ${P} W`, (ox + px) / 2, oy + 20);
    ctx.fillStyle = '#dc2626';
    ctx.fillText(`S1 = ${S1.toFixed(0)} VA`, (ox + px) / 2 - 24, (oy + q1y) / 2 - 8);
    ctx.fillStyle = '#0f766e';
    ctx.fillText(`S2 = ${S2.toFixed(0)} VA`, (ox + px) / 2 + 12, (oy + q2y) / 2 + 14);
    ctx.fillStyle = '#0284c7'; ctx.textAlign = 'left';
    ctx.fillText(`-Qc = ${Qc.toFixed(0)} var`, px + 18, (q1y + q2y) / 2 + 4);
  }

  function checkQuiz() {
    const fb1 = document.getElementById('fb-q1');
    const fb2 = document.getElementById('fb-q2');
    const fb3 = document.getElementById('fb-q3');
    const fb5 = document.getElementById('fb-q5');

    if (state.q1) {
      const ok = state.q1 === 'R';
      fb1.textContent = ok ? '✓ ถูกต้อง! หลอดไส้เป็น Resistive Load (PF ≈ 1.0)' : '✗ ยังไม่ถูกต้อง หลอดอินแคนเดสเซนต์ใช้ลวดความร้อน จึงเป็น Resistive Load';
      fb1.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
    if (state.q2 !== '') {
      const ok = Math.abs(Number(state.q2) - 0.3) < 0.02;
      fb2.textContent = ok ? '✓ ถูกต้อง! (600 W × 0.5 ชม.) / 1000 = 0.3 kWh' : '✗ ใช้สูตร kWh = (100 × 6 × 0.5) / 1000';
      fb2.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
    if (state.q3 !== '') {
      const exact = ((40 * 3 * 2 + 36 * 5 * 5 + 72 * 2 * 9) / 1000) * 30 * 2; // 146.16
      const ok = Math.abs(Number(state.q3) - exact) < 2;
      fb3.textContent = ok ? `✓ ถูกต้อง! ใช้ไฟ 2.436 kWh/วัน → 30 วัน × 2 บาท = ${exact.toFixed(2)} บาท` : `✗ ลองคำนวณ: (240 + 900 + 1296)/1000 × 30 × 2`;
      fb3.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
    if (state.q5 !== '') {
      const ok = Math.abs(Number(state.q5) - 91.9) < 4;
      fb5.textContent = ok ? '✓ ถูกต้อง! Qc ≈ 1.40 kvar → C ≈ 91.9 µF' : '✗ ใช้สูตร Qc = P(tan φ1 − tan φ2) แล้วหา C = Qc / (2πfV²)';
      fb5.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 15; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.lampRows.length >= 4) score += 40; document.getElementById('dot-lamp').classList.toggle('done', state.lampRows.length >= 4);
    document.getElementById('dot-pfc').classList.add('done');
    const qDone = [state.q1, state.q2, state.q3, state.q5].filter((v) => v !== '').length;
    score += Math.round((qDone / 4) * 45);
    document.getElementById('dot-quiz').classList.toggle('done', qDone === 4);
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) el.value = state.student[k.split('.')[1]] || '';
      else if (el.type === 'radio') el.checked = state[k] === el.value;
      else el.value = state[k] ?? '';
    });
    document.getElementById('pfcP').value = state.pfcP;
    document.getElementById('pfcV').value = state.pfcV;
    document.getElementById('pfcPf1').value = state.pfcPf1;
    document.getElementById('pfcPf2').value = state.pfcPf2;
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    ['s1', 's2', 's3', 's4'].forEach((k, idx) => {
      document.getElementById(`btnS${idx + 1}`).addEventListener('click', () => { state[k] = !state[k]; saveState(); renderLamp(); });
    });
    document.getElementById('btnRecordLamp').addEventListener('click', () => {
      state.lampRows.push(calcLampCircuit());
      saveState(); renderLamp(); showToast('บันทึกค่าลงตารางที่ 1 แล้ว');
    });

    ['pfcP', 'pfcV', 'pfcPf1', 'pfcPf2'].forEach((id) => {
      document.getElementById(id).addEventListener('input', (e) => { state[id] = Number(e.target.value); saveState(); renderPfc(); });
    });
    document.getElementById('btnLoadEx5').addEventListener('click', () => {
      state.pfcP = 2500; state.pfcV = 220; state.pfcPf1 = 2500 / (220 * 15.2); state.pfcPf2 = 0.95;
      syncFormFields(); saveState(); renderPfc(); showToast('โหลดโจทย์ข้อ 5 (2,500 W, 220 V, 15.2 A → PF 0.95) แล้ว');
    });

    document.getElementById('btnCheckQuiz').addEventListener('click', checkQuiz);
    document.getElementById('btnDemoAll').addEventListener('click', () => {
      const presets = [
        { s1: true, s2: false, s3: false, s4: false },
        { s1: true, s2: true, s3: false, s4: false },
        { s1: true, s2: true, s3: true, s4: false },
        { s1: true, s2: true, s3: true, s4: true },
      ];
      state.lampRows = presets.map((p) => { Object.assign(state, p); return calcLampCircuit(); });
      saveState(); renderLamp(); showToast('เติมข้อมูลตัวอย่างตารางที่ 1 ครบ 4 เงื่อนไขแล้ว!');
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'radio' || el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = ['เงื่อนไข,V (V),I (A),P (W),S (VA),Q (var),cos phi', ...state.lampRows.map((r) => `"${r.label}",${r.V},${r.I.toFixed(3)},${r.P.toFixed(0)},${r.S.toFixed(1)},${r.Q.toFixed(1)},${r.pf.toFixed(2)}`)];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab7-ac-power-factor.csv'; document.body.appendChild(a); a.click(); a.remove();
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 7 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderLamp(); renderPfc(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderLamp();
  renderPfc();
  updateProgress();
})();
