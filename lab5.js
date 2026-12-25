(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab5_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      compMode: 'correct',
      probeAtt: 10,
      wVp: 2.5, wFreq: 1000, wR1: 1000, wR2: 1000, wVdiv: 1, wTdiv: 0.1,
      waveRows: [],
      rcMode: 'vc', rcVp: 3, rcFreq: 1000, rcR: 1000, rcC: 0.1,
      q1: '', q2: '', conclusion: '',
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
        waveRows: Array.isArray(parsed.waveRows) ? parsed.waveRows : [],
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

  function drawScopeGrid(ctx, W, H, divX = 10, divY = 8) {
    ctx.fillStyle = '#041713';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 1; i < divX; i++) {
      const x = (W * i) / divX;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let j = 1; j < divY; j++) {
      const y = (H * j) / divY;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Center crosshairs
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
  }

  // ==================== EXP 1: PROBE COMPENSATION ====================
  function renderProbe() {
    const canvas = document.getElementById('probeCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    drawScopeGrid(ctx, W, H, 10, 8);

    const divY = H / 8;
    const midY = H / 2;
    const ch1Amp = 1.0 * divY; // CAL 2Vp-p => ±1V on 1V/DIV

    document.querySelectorAll('[data-comp]').forEach((b) => b.classList.toggle('active', b.dataset.comp === state.compMode));
    const labels = { under: 'Under-compensated', correct: 'Compensated Correctly', over: 'Over-compensated' };
    document.getElementById('compBadge').textContent = labels[state.compMode];
    document.getElementById('probeCh2Att').textContent = `×${state.probeAtt}`;
    document.getElementById('probeCh2Vdiv').textContent = state.probeAtt === 10 ? '0.5 V/DIV (ลดทอน)' : '1 V/DIV';
    const attBtn = document.getElementById('btnProbeAttToggle');
    if (attBtn) {
      attBtn.textContent = `×${state.probeAtt}`;
      attBtn.classList.toggle('active', state.probeAtt === 10);
    }

    // CH1 (yellow) - CAL square wave
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const cyc = ((x / W) * 2.5) % 1;
      const high = cyc < 0.5;
      const local = high ? cyc : cyc - 0.5;
      let val = high ? 1 : -1;
      if (state.compMode === 'under') {
        const exp = 1 - Math.exp(-local * 14);
        val = high ? -1 + 2 * exp : 1 - 2 * exp;
      } else if (state.compMode === 'over') {
        const spike = 0.55 * Math.exp(-local * 18);
        val = high ? 1 + spike : -1 - spike;
      }
      const y = midY - val * ch1Amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // CH2 (cyan) - scaled by probe attenuation
    const ch2Scale = state.probeAtt === 10 ? 0.2 : 0.96; // 1/10 amplitude shown on 0.5V/div = 0.2x visual
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const cyc = ((x / W) * 2.5) % 1;
      const val = cyc < 0.5 ? 1 : -1;
      const y = midY - val * ch1Amp * ch2Scale;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // ==================== EXP 2: WAVEFORM & TIME TABLE ====================
  function renderWave() {
    const canvas = document.getElementById('waveCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    drawScopeGrid(ctx, W, H, 10, 8);

    const vp = Number(state.wVp);
    const f = Number(state.wFreq);
    const r1 = Math.max(1, Number(state.wR1) || 1);
    const r2 = Math.max(1, Number(state.wR2) || 1);
    const vdiv = Number(state.wVdiv);
    const tdivMs = Number(state.wTdiv);
    const totalTimeMs = tdivMs * 10;
    const vp2 = vp * (r2 / (r1 + r2));
    const Tms = 1000 / f;

    const midY = H / 2;
    const pxPerVolt = (H / 8) / vdiv;

    // CH1: Vs (yellow)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const tMs = (x / W) * totalTimeMs;
      const v = vp * Math.sin(2 * Math.PI * f * (tMs / 1000));
      const y = midY - v * pxPerVolt;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // CH2: VR2 (cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const tMs = (x / W) * totalTimeMs;
      const v = vp2 * Math.sin(2 * Math.PI * f * (tMs / 1000));
      const y = midY - v * pxPerVolt;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const vrms1 = vp / Math.SQRT2;
    const vrms2 = vp2 / Math.SQRT2;
    const vrmsR1 = vrms1 - vrms2;
    const ipMa = (vp / (r1 + r2)) * 1000;
    const irmsMa = ipMa / Math.SQRT2;
    const pAvgMw = vrms2 * irmsMa;
    const omega = 2 * Math.PI * f;

    document.getElementById('wHudVs').textContent = `${vp.toFixed(2)} Vp`;
    document.getElementById('wHudVr2').textContent = `${vp2.toFixed(2)} Vp`;
    document.getElementById('wHudF').textContent = `${f} Hz`;
    document.getElementById('wHudT').textContent = `${Tms.toFixed(2)} ms`;
    document.getElementById('wHudScale').textContent = `${vdiv} V/DIV • ${tdivMs} ms/DIV`;
    document.getElementById('statVrms').textContent = `${vrms2.toFixed(2)} V`;

    document.getElementById('mmV1G').textContent = `${vrms1.toFixed(2)}V`;
    document.getElementById('mmV12').textContent = `${vrmsR1.toFixed(2)}V`;
    document.getElementById('mmV2G').textContent = `${vrms2.toFixed(2)}V`;

    document.getElementById('waveSummaryGrid').innerHTML = `
      <div>3.1 V<sub>P</sub> = <strong>${vp2.toFixed(2)} V</strong></div>
      <div>3.2 I<sub>P</sub> = <strong>${ipMa.toFixed(2)} mA</strong></div>
      <div>3.3 V<sub>P-P</sub> = <strong>${(vp2 * 2).toFixed(2)} V</strong></div>
      <div>3.4 V<sub>rms</sub> = <strong>${vrms2.toFixed(2)} V</strong></div>
      <div>3.5 I<sub>rms</sub> = <strong>${irmsMa.toFixed(2)} mA</strong></div>
      <div>3.6 P<sub>ave</sub> = <strong>${pAvgMw.toFixed(2)} mW</strong></div>
      <div>3.7 T = <strong>${Tms.toFixed(2)} ms</strong></div>
      <div>3.8 f = <strong>${f} Hz</strong></div>
      <div>3.9 ω = <strong>${omega.toFixed(0)} rad/s</strong></div>
      <div style="grid-column:1 / -1;">3.10 สมการ v<sub>R2</sub>(t) = <strong>${vp2.toFixed(2)} sin(${omega.toFixed(0)}t) V</strong></div>
    `;

    renderWaveTable();
  }

  function renderWaveTable() {
    const tbody = document.getElementById('waveTableBody');
    document.getElementById('statWave').textContent = `${state.waveRows.length} / 11 แถว`;
    if (!state.waveRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">ยังไม่มีข้อมูล — กด <strong>"⚡ บันทึกค่าเวลา 0.0–1.0 ms ลงตารางที่ 1"</strong></td></tr>`;
      return;
    }
    tbody.innerHTML = state.waveRows.map((r) => `
      <tr>
        <td style="font-family:var(--font-mono);font-weight:700;">${r.t.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.vs.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);">${r.vr2.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);">${r.iMa.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);">${r.pMw.toFixed(2)}</td>
      </tr>
    `).join('');
  }

  // ==================== EXP 3: RC PHASE SHIFT ====================
  function renderPhase() {
    const vp = Math.max(0.1, Number(state.rcVp) || 3);
    const f = Math.max(10, Number(state.rcFreq) || 1000);
    const r = Math.max(1, Number(state.rcR) || 1000);
    const cFarad = Math.max(1e-10, (Number(state.rcC) || 0.1) * 1e-6);

    const xc = 1 / (2 * Math.PI * f * cFarad);
    const z = Math.sqrt(r * r + xc * xc);
    const phiCurrentRad = Math.atan2(xc, r); // current leads Vs by phi
    const iPeakMa = (vp / z) * 1000;
    const iRmsMa = iPeakMa / Math.SQRT2;

    const isVc = state.rcMode === 'vc';
    const v2Peak = isVc ? (vp * xc) / z : (vp * r) / z;
    // Vc lags Vs by (90° - phiCurrent); Vr leads Vs by phiCurrent
    const shiftRad = isVc ? -(Math.PI / 2 - phiCurrentRad) : phiCurrentRad;
    const shiftDeg = (shiftRad * 180) / Math.PI;
    const dtMs = (shiftDeg / 360) * (1000 / f);

    document.querySelectorAll('[data-rc]').forEach((b) => b.classList.toggle('active', b.dataset.rc === state.rcMode));
    const topLbl = document.getElementById('rcTopCompLabel');
    const sideLbl = document.getElementById('rcSideCompLabel');
    const probeNote = document.getElementById('rcProbeNote');
    const rWrap = document.getElementById('rcRWrap');
    const cWrap = document.getElementById('rcCWrap');
    if (isVc) {
      topLbl.textContent = 'R (อนุกรม)';
      sideLbl.textContent = 'C (วัด VC)';
      probeNote.textContent = 'CH1 → จุด 1–G (Vs)   |   CH2 → จุด 2–G (Vc)';
      rWrap.style.left = '51.8%'; rWrap.style.top = '22%';
      cWrap.style.left = '81.6%'; cWrap.style.top = '50%';
    } else {
      topLbl.textContent = 'C (อนุกรม)';
      sideLbl.textContent = 'R (วัด VR)';
      probeNote.textContent = 'CH1 → จุด 1–G (Vs)   |   CH2 → จุด 2–G (Vr)';
      cWrap.style.left = '51.8%'; cWrap.style.top = '22%';
      rWrap.style.left = '81.6%'; rWrap.style.top = '50%';
    }
    document.getElementById('pHudCh2Label').textContent = isVc ? 'CH2 (Vc):' : 'CH2 (Vr):';
    document.getElementById('pHudVs').textContent = `${vp.toFixed(2)} Vp`;
    document.getElementById('pHudV2').textContent = `${v2Peak.toFixed(2)} Vp`;
    document.getElementById('pHudDt').textContent = `${Math.abs(dtMs).toFixed(3)} ms`;
    document.getElementById('pHudDeg').textContent = `${shiftDeg.toFixed(1)}°`;
    document.getElementById('statPhase').textContent = `${shiftDeg.toFixed(1)}°`;

    document.getElementById('rcXc').textContent = `${xc.toFixed(1)} Ω`;
    document.getElementById('rcZ').textContent = `${z.toFixed(1)} Ω`;
    document.getElementById('rcAngle').textContent = `${shiftDeg.toFixed(1)}°`;
    document.getElementById('rcIrms').textContent = `${iRmsMa.toFixed(2)} mA`;

    document.getElementById('rcSummaryText').innerHTML = isVc
      ? `<strong>V<sub>C</sub> ล้าหลัง V<sub>S</sub></strong> เป็นเวลา <strong>${Math.abs(dtMs).toFixed(3)} ms</strong> (${Math.abs(shiftDeg).toFixed(1)}°) | V<sub>C(rms)</sub> = <strong>${(v2Peak / Math.SQRT2).toFixed(2)} V</strong>`
      : `<strong>V<sub>R</sub> นำหน้า V<sub>S</sub></strong> เป็นเวลา <strong>${Math.abs(dtMs).toFixed(3)} ms</strong> (${Math.abs(shiftDeg).toFixed(1)}°) | V<sub>R(rms)</sub> = <strong>${(v2Peak / Math.SQRT2).toFixed(2)} V</strong>`;

    const canvas = document.getElementById('phaseCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    drawScopeGrid(ctx, W, H, 10, 8);

    const totalMs = (1000 / f) * 2; // show 2 full cycles
    const midY = H / 2;
    const pxPerVolt = (H / 8) / Math.max(0.5, vp / 3);

    // CH1: Vs (yellow)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const ang = 2 * Math.PI * f * ((x / W) * totalMs / 1000);
      const y = midY - vp * Math.sin(ang) * pxPerVolt;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // CH2: Vc or Vr (cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const ang = 2 * Math.PI * f * ((x / W) * totalMs / 1000) + shiftRad;
      const y = midY - v2Peak * Math.sin(ang) * pxPerVolt;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function fillWaveTable() {
    const vp = Number(state.wVp);
    const f = Number(state.wFreq);
    const r1 = Math.max(1, Number(state.wR1) || 1);
    const r2 = Math.max(1, Number(state.wR2) || 1);
    const rows = [];
    for (let k = 0; k <= 10; k++) {
      const t = k * 0.1;
      const vs = vp * Math.sin(2 * Math.PI * f * (t / 1000));
      const vr2 = vs * (r2 / (r1 + r2));
      const iMa = (vs / (r1 + r2)) * 1000;
      const pMw = vr2 * iMa;
      rows.push({ t, vs, vr2, iMa, pMw });
    }
    state.waveRows = rows;
  }

  function checkQuiz() {
    const fb = document.getElementById('fb-q2');
    const val = Number(state.q2);
    if (state.q2 === '') { fb.textContent = ''; return; }
    const ok = Math.abs(val - 5 / Math.SQRT2) < 0.08;
    fb.textContent = ok
      ? `✓ ถูกต้อง! Vrms = Vp / √2 = 5 / 1.414 = ${(5 / Math.SQRT2).toFixed(2)} V`
      : '✗ ยังไม่ถูกต้อง ใช้สูตร Vrms = Vp / √2 (= 5 × 0.707)';
    fb.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 20; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.waveRows.length >= 11) score += 45; document.getElementById('dot-wave').classList.toggle('done', state.waveRows.length >= 11);
    const qOk = state.q1.trim().length > 5 && state.q2 !== '' && state.conclusion.trim().length > 5;
    if (qOk) score += 35; document.getElementById('dot-quiz').classList.toggle('done', qOk);
    document.getElementById('dot-phase').classList.add('done');
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const k = el.dataset.save;
      el.value = k.startsWith('student.') ? (state.student[k.split('.')[1]] || '') : (state[k] ?? '');
    });
    document.getElementById('wVp').value = state.wVp;
    document.getElementById('wFreq').value = state.wFreq;
    document.getElementById('wR1').value = state.wR1;
    document.getElementById('wR2').value = state.wR2;
    document.getElementById('wVdiv').value = state.wVdiv;
    document.getElementById('wTdiv').value = state.wTdiv;
    document.getElementById('rcVp').value = state.rcVp;
    document.getElementById('rcFreq').value = state.rcFreq;
    document.getElementById('rcR').value = state.rcR;
    document.getElementById('rcC').value = state.rcC;
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

    document.querySelectorAll('[data-comp]').forEach((b) => b.addEventListener('click', () => { state.compMode = b.dataset.comp; saveState(); renderProbe(); }));
    document.getElementById('btnProbeAttToggle').addEventListener('click', () => {
      state.probeAtt = state.probeAtt === 10 ? 1 : 10;
      saveState(); renderProbe();
      showToast(`สลับสายโพรบ CH2 เป็น ×${state.probeAtt} แล้ว`);
    });

    ['wVp', 'wFreq'].forEach((id) => document.getElementById(id).addEventListener('input', (e) => { state[id] = Number(e.target.value); saveState(); renderWave(); }));
    ['wR1', 'wR2', 'wVdiv', 'wTdiv'].forEach((id) => document.getElementById(id).addEventListener('change', (e) => { state[id] = Number(e.target.value); saveState(); renderWave(); }));
    document.getElementById('btnFillWaveTable').addEventListener('click', () => { fillWaveTable(); saveState(); renderWaveTable(); showToast('บันทึกตารางเวลา 0.0–1.0 ms เรียบร้อยแล้ว'); });

    document.querySelectorAll('[data-rc]').forEach((b) => b.addEventListener('click', () => { state.rcMode = b.dataset.rc; saveState(); renderPhase(); }));
    ['rcVp', 'rcFreq', 'rcR', 'rcC'].forEach((id) => document.getElementById(id).addEventListener('input', (e) => { state[id] = Number(e.target.value); saveState(); renderPhase(); }));

    document.getElementById('btnCheckQuiz').addEventListener('click', checkQuiz);
    document.getElementById('btnDemoAll').addEventListener('click', () => { fillWaveTable(); saveState(); renderWave(); renderPhase(); showToast('เติมข้อมูลตัวอย่าง AC Measurement เรียบร้อยแล้ว!'); });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = ['เวลา t (ms),Vs (V),VR2 (V),I (mA),P (mW)', ...state.waveRows.map((r) => `${r.t.toFixed(1)},${r.vs.toFixed(2)},${r.vr2.toFixed(2)},${r.iMa.toFixed(2)},${r.pMw.toFixed(2)}`)];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab5-ac-measurement.csv'; document.body.appendChild(a); a.click(); a.remove();
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 5 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderProbe(); renderWave(); renderPhase(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderProbe();
  renderWave();
  renderPhase();
  updateProgress();
})();
