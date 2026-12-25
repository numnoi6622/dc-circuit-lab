(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab4_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      vdVin: 12, vdR1: 1000, vdR2: 1000, vdRL: 1000, vdUseLoad: false, vdRows: [],
      loadRows: [],
      cdIt: 100, cdR1: 100, cdR2: 200, cdRows: [],
      q1: '', q2: '', q3: '', conclusion: '',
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
        vdRows: Array.isArray(parsed.vdRows) ? parsed.vdRows : [],
        loadRows: Array.isArray(parsed.loadRows) ? parsed.loadRows : [],
        cdRows: Array.isArray(parsed.cdRows) ? parsed.cdRows : [],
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

  const noise = (amp = 0.012) => 1 + (Math.random() * 2 - 1) * amp;
  const pctErr = (c, m) => (isFinite(Number(m)) && Number(m) !== 0 ? (Math.abs(Number(c) - Number(m)) / Math.abs(Number(m))) * 100 : null);
  const fmtR = (r) => (r >= 1000 ? `${(r / 1000).toFixed(2).replace(/\.?0+$/, '')} kΩ` : `${r} Ω`);
  function showToast(msg) {
    const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(showToast._tm); showToast._tm = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function renderVd() {
    const r1 = Math.max(1, Number(state.vdR1) || 1);
    const r2 = Math.max(1, Number(state.vdR2) || 1);
    const rl = Math.max(1, Number(state.vdRL) || 1);
    const rEq = state.vdUseLoad ? (r2 * rl) / (r2 + rl) : r2;
    const vNoLoad = state.vdVin * (r2 / (r1 + r2));
    const vAct = state.vdVin * (rEq / (r1 + rEq));
    const iMa = (state.vdVin / (r1 + rEq)) * 1000;

    document.getElementById('vdLoadChk').checked = state.vdUseLoad;
    document.getElementById('vdLoadGroup').setAttribute('opacity', state.vdUseLoad ? '1' : '0.2');
    document.getElementById('statLoad').textContent = state.vdUseLoad ? `RL = ${fmtR(rl)}` : 'ไม่มีโหลด';
    document.getElementById('vdVinBadge').textContent = `${state.vdVin.toFixed(1)} V`;
    document.getElementById('vdVin').value = state.vdVin;
    document.getElementById('vdR1').value = r1;
    document.getElementById('vdR2').value = r2;
    document.getElementById('vdRL').value = rl;

    document.getElementById('vdSvgVin').textContent = `${state.vdVin.toFixed(1)} V`;
    document.getElementById('vdSvgR1').textContent = `R1: ${fmtR(r1)}`;
    document.getElementById('vdSvgR2').textContent = `R2: ${fmtR(r2)}`;
    document.getElementById('vdSvgRL').textContent = `RL: ${fmtR(rl)}`;
    document.getElementById('vdSvgVout').textContent = `${vAct.toFixed(2)} V`;

    document.getElementById('vdMNoLoad').textContent = `${vNoLoad.toFixed(2)} V`;
    document.getElementById('vdMActual').textContent = `${vAct.toFixed(2)} V`;
    document.getElementById('vdMI').textContent = `${iMa.toFixed(2)} mA`;

    const ratio = rl / r2;
    const dropV = vNoLoad - vAct;
    const loadErr = vNoLoad > 0 ? (dropV / vNoLoad) * 100 : 0;
    document.getElementById('vdRatioText').textContent = `${ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(2)}× R₂`;
    document.getElementById('vdDropText').textContent = `${dropV.toFixed(2)} V`;
    document.getElementById('vdLoadErrText').textContent = `${loadErr.toFixed(1)}%`;
    document.getElementById('loadRefBadge').textContent =
      `อ้างอิงจากส่วนที่ 4.1: Vin = ${state.vdVin.toFixed(1)} V | R₁ = ${fmtR(r1)} | R₂ = ${fmtR(r2)}`;

    renderLoadingSection();

    const tbody = document.getElementById('vdTableBody');
    document.getElementById('statVd').textContent = `${state.vdRows.length} จุดวัด`;
    if (!state.vdRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">ยังไม่มีข้อมูล — กด <strong>"＋ บันทึกค่าลงตาราง 4.1"</strong></td></tr>`;
      return;
    }
    tbody.innerHTML = state.vdRows.map((row, idx) => {
      const err = pctErr(row.vCalc, row.vMeas);
      return `
        <tr>
          <td style="font-family:var(--font-mono);">${Number(row.vin).toFixed(1)}</td>
          <td style="font-family:var(--font-mono);">${row.r1}</td>
          <td style="font-family:var(--font-mono);">${row.r2}</td>
          <td style="font-family:var(--font-mono);">${row.load}</td>
          <td style="font-family:var(--font-mono);">${Number(row.vCalc).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-vi="${idx}" value="${row.vMeas}"></td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-vd="${idx}">✕</button></td>
        </tr>
      `;
    }).join('');
    tbody.querySelectorAll('[data-vi]').forEach((inp) => inp.addEventListener('change', () => { state.vdRows[Number(inp.dataset.vi)].vMeas = inp.value; saveState(); renderVd(); }));
    tbody.querySelectorAll('[data-del-vd]').forEach((b) => b.addEventListener('click', () => { state.vdRows.splice(Number(b.dataset.delVd), 1); saveState(); renderVd(); }));
  }

  function renderCd() {
    const r1 = Math.max(1, Number(state.cdR1) || 1);
    const r2 = Math.max(1, Number(state.cdR2) || 1);
    const iT = Number(state.cdIt) || 0;
    const i1 = iT * (r2 / (r1 + r2));
    const i2 = iT * (r1 / (r1 + r2));

    document.getElementById('cdItBadge').textContent = `${iT} mA`;
    document.getElementById('cdIt').value = iT;
    document.getElementById('cdR1').value = r1;
    document.getElementById('cdR2').value = r2;
    document.getElementById('cdSvgIt').textContent = `${iT} mA`;
    document.getElementById('cdSvgR1').textContent = `R1: ${fmtR(r1)}`;
    document.getElementById('cdSvgR2').textContent = `R2: ${fmtR(r2)}`;
    document.getElementById('cdSvgI1').textContent = `I1 = ${i1.toFixed(1)} mA`;
    document.getElementById('cdSvgI2').textContent = `I2 = ${i2.toFixed(1)} mA`;
    document.getElementById('cdMT').textContent = `${iT.toFixed(1)} mA`;
    document.getElementById('cdM1').textContent = `${i1.toFixed(1)} mA`;
    document.getElementById('cdM2').textContent = `${i2.toFixed(1)} mA`;

    const tbody = document.getElementById('cdTableBody');
    document.getElementById('statCd').textContent = `${state.cdRows.length} จุดวัด`;
    if (!state.cdRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">ยังไม่มีข้อมูล — กด <strong>"＋ บันทึกค่าลงตาราง 4.2"</strong></td></tr>`;
      return;
    }
    tbody.innerHTML = state.cdRows.map((row, idx) => {
      const sum = Number(row.i1m) + Number(row.i2m);
      return `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;">${row.it}</td>
          <td style="font-family:var(--font-mono);">${row.r1}</td>
          <td style="font-family:var(--font-mono);">${row.r2}</td>
          <td style="font-family:var(--font-mono);">${Number(row.i1c).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-ci="${idx}" data-cf="i1m" value="${row.i1m}"></td>
          <td style="font-family:var(--font-mono);">${Number(row.i2c).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-ci="${idx}" data-cf="i2m" value="${row.i2m}"></td>
          <td style="font-family:var(--font-mono);font-weight:700;">${sum.toFixed(2)}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-cd="${idx}">✕</button></td>
        </tr>
      `;
    }).join('');
    tbody.querySelectorAll('[data-ci]').forEach((inp) => inp.addEventListener('change', () => { state.cdRows[Number(inp.dataset.ci)][inp.dataset.cf] = inp.value; saveState(); renderCd(); }));
    tbody.querySelectorAll('[data-del-cd]').forEach((b) => b.addEventListener('click', () => { state.cdRows.splice(Number(b.dataset.delCd), 1); saveState(); renderCd(); }));
  }

  function makeLoadRow(rlVal) {
    const r1 = Math.max(1, Number(state.vdR1) || 1);
    const r2 = Math.max(1, Number(state.vdR2) || 1);
    const rl = Math.max(1, Number(rlVal) || 1);
    const vin = Number(state.vdVin) || 0;
    const rEq = (r2 * rl) / (r2 + rl);
    const vNoLoad = vin * (r2 / (r1 + r2));
    const vLoaded = vin * (rEq / (r1 + rEq));
    return {
      rl: Math.round(rl),
      r1,
      r2,
      vin,
      ratio: Number((rl / r2).toFixed(2)),
      rEq: Number(rEq.toFixed(1)),
      vNoLoad: Number(vNoLoad.toFixed(2)),
      vLoaded: Number(vLoaded.toFixed(2)),
    };
  }

  function renderLoadingSection() {
    const tbody = document.getElementById('loadTableBody');
    const statEl = document.getElementById('statLoadRows');
    if (statEl) statEl.textContent = `${state.loadRows.length} จุดวัด`;
    if (!tbody) return;

    if (!state.loadRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">ยังไม่มีข้อมูล — กด <strong>"⚡ จำลองชุด R<sub>L</sub> (0.1×–100×R₂)"</strong> หรือ <strong>"＋ บันทึกค่า R<sub>L</sub> ปัจจุบัน"</strong></td></tr>`;
      renderLoadingChart();
      return;
    }

    tbody.innerHTML = state.loadRows.map((row, idx) => {
      const drop = row.vNoLoad - row.vLoaded;
      const errPct = row.vNoLoad > 0 ? (drop / row.vNoLoad) * 100 : 0;
      let badge = `<span class="badge-ok">✓ แทบไม่มีผล</span>`;
      if (errPct > 25) badge = `<span class="badge-err">โหลดหนักมาก</span>`;
      else if (errPct > 10) badge = `<span class="badge-warn">เริ่มมีผล</span>`;
      else if (errPct > 1) badge = `<span class="badge-ok">ยอมรับได้</span>`;

      return `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;">${Number(row.rl).toLocaleString('en-US')}</td>
          <td style="font-family:var(--font-mono);">${Number(row.ratio)}×</td>
          <td style="font-family:var(--font-mono);">${Number(row.rEq).toFixed(1)}</td>
          <td style="font-family:var(--font-mono);">${Number(row.vNoLoad).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);font-weight:700;">${Number(row.vLoaded).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${drop.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${errPct.toFixed(1)}%</td>
          <td>${badge}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-ld="${idx}">✕</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-del-ld]').forEach((b) => {
      b.addEventListener('click', () => {
        state.loadRows.splice(Number(b.dataset.delLd), 1);
        saveState();
        renderLoadingSection();
      });
    });

    renderLoadingChart();
  }

  function renderLoadingChart() {
    const canvas = document.getElementById('loadingChartCanvas');
    const statsEl = document.getElementById('loadGraphStats');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const r1 = Math.max(1, Number(state.vdR1) || 1);
    const r2 = Math.max(1, Number(state.vdR2) || 1);
    const vin = Math.max(0.1, Number(state.vdVin) || 12);
    const vNoLoad = vin * (r2 / (r1 + r2));

    // Calculate error exactly at RL = 10 * R2
    const rEq10 = (r2 * (10 * r2)) / (r2 + 10 * r2);
    const vAt10 = vin * (rEq10 / (r1 + rEq10));
    const errAt10 = vNoLoad > 0 ? ((vNoLoad - vAt10) / vNoLoad) * 100 : 0;
    if (statsEl) statsEl.innerHTML = `Error ที่ R<sub>L</sub> = 10×R₂: <strong>${errAt10.toFixed(1)}%</strong> (${vAt10.toFixed(2)} V / ${vNoLoad.toFixed(2)} V)`;

    const pad = { top: 28, right: 32, bottom: 48, left: 66 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    // Log10(RL/R2) from -1 (0.1x) to +2 (100x)
    const minLog = -1;
    const maxLog = 2;
    const maxV = Math.max(vNoLoad * 1.18, 1);

    const xOfRatio = (ratio) => {
      const lg = Math.max(minLog, Math.min(maxLog, Math.log10(Math.max(0.1, ratio))));
      return pad.left + ((lg - minLog) / (maxLog - minLog)) * plotW;
    };
    const yOfV = (v) => pad.top + plotH - (v / maxV) * plotH;

    // Highlight recommended zone RL >= 10x R2
    const x10 = xOfRatio(10);
    ctx.fillStyle = 'rgba(22, 163, 74, 0.08)';
    ctx.fillRect(x10, pad.top, pad.left + plotW - x10, plotH);
    ctx.fillStyle = '#15803d';
    ctx.font = '600 11.5px IBM Plex Sans Thai, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ช่วงแนะนำ: RL ≥ 10×R₂', (x10 + pad.left + plotW) / 2, pad.top + 16);

    // Gridlines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '11.5px JetBrains Mono, monospace';
    ctx.fillStyle = '#64748b';
    for (let k = 0; k <= 4; k++) {
      const y = pad.top + (plotH * k) / 4;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + plotW, y); ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText((maxV * (1 - k / 4)).toFixed(1), pad.left - 10, y + 4);
    }
    [0.1, 0.5, 1, 5, 10, 50, 100].forEach((ratio) => {
      const x = xOfRatio(ratio);
      ctx.beginPath(); ctx.moveTo(x, pad.top); ctx.lineTo(x, pad.top + plotH); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(`${ratio}×`, x, pad.top + plotH + 20);
    });

    // Axes
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '600 13px IBM Plex Sans Thai, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('อัตราส่วน Rʟ / R₂ (Log Scale)', pad.left + plotW / 2, H - 10);
    ctx.save();
    ctx.translate(18, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('แรงดัน Vout (V)', 0, 0);
    ctx.restore();

    // No-load reference line
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yOfV(vNoLoad));
    ctx.lineTo(pad.left + plotW, yOfV(vNoLoad));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#0369a1';
    ctx.font = '600 11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`No-load: ${vNoLoad.toFixed(2)}V`, pad.left + 8, yOfV(vNoLoad) - 6);

    // Smooth theoretical Loading Effect curve
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const lg = minLog + ((maxLog - minLog) * i) / 100;
      const ratio = Math.pow(10, lg);
      const rl = r2 * ratio;
      const rEq = (r2 * rl) / (r2 + rl);
      const vL = vin * (rEq / (r1 + rEq));
      const x = xOfRatio(ratio);
      const y = yOfV(vL);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Recorded data points
    state.loadRows.forEach((row) => {
      const x = xOfRatio(row.ratio);
      const y = yOfV(row.vLoaded);
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
  }

  function checkQuiz() {
    const fb1 = document.getElementById('fb-q1');
    const fb2 = document.getElementById('fb-q2');
    const fb3 = document.getElementById('fb-q3');
    if (state.q1 !== '') {
      const ok = Math.abs(Number(state.q1) - 8) < 0.1;
      fb1.textContent = ok ? '✓ ถูกต้อง! Vout = 12 × (2000 / 3000) = 8.00 V' : '✗ ยังไม่ถูกต้อง ใช้สูตร Vout = Vin × R2 / (R1 + R2)';
      fb1.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
    if (state.q2 !== '') {
      const ok = Math.abs(Number(state.q2) - 60) < 0.5;
      fb2.textContent = ok ? '✓ ถูกต้อง! I1 = 90 × (200 / 300) = 60.0 mA' : '✗ ยังไม่ถูกต้อง ใช้สูตร I1 = IT × R2 / (R1 + R2)';
      fb2.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
    if (fb3 && state.q3 !== '') {
      const ok = Number(state.q3) >= 10;
      fb3.textContent = ok
        ? '✓ ถูกต้อง! กฎทั่วไปคือ RL ≥ 10 × R₂ เพื่อลดผลของ Loading Effect'
        : '✗ ค่าน้อยเกินไป — กฎทั่วไปแนะนำให้ใช้ RL อย่างน้อย 10 เท่าของ R₂';
      fb3.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    }
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 10; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.vdRows.length >= 2) score += 25; document.getElementById('dot-vd').classList.toggle('done', state.vdRows.length >= 2);
    if (state.loadRows.length >= 3) score += 20; document.getElementById('dot-loading').classList.toggle('done', state.loadRows.length >= 3);
    if (state.cdRows.length >= 2) score += 25; document.getElementById('dot-cd').classList.toggle('done', state.cdRows.length >= 2);
    const qOk = state.q1 !== '' && state.q2 !== '' && state.q3 !== '' && state.conclusion.trim().length > 5;
    if (qOk) score += 20; document.getElementById('dot-quiz').classList.toggle('done', qOk);
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function downloadFile(name, text, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const k = el.dataset.save;
      el.value = k.startsWith('student.') ? (state.student[k.split('.')[1]] || '') : (state[k] ?? '');
    });
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    document.getElementById('vdLoadChk').addEventListener('change', (e) => { state.vdUseLoad = e.target.checked; saveState(); renderVd(); });
    document.getElementById('vdVin').addEventListener('input', (e) => { state.vdVin = Number(e.target.value); saveState(); renderVd(); });
    ['vdR1', 'vdR2', 'vdRL'].forEach((id) => document.getElementById(id).addEventListener('change', (e) => { state[id] = Math.max(1, Number(e.target.value) || 1); saveState(); renderVd(); }));
    document.getElementById('btnRecordVd').addEventListener('click', () => {
      const rEq = state.vdUseLoad ? (state.vdR2 * state.vdRL) / (state.vdR2 + state.vdRL) : state.vdR2;
      const vCalc = state.vdVin * (rEq / (state.vdR1 + rEq));
      state.vdRows.push({ vin: state.vdVin, r1: state.vdR1, r2: state.vdR2, load: state.vdUseLoad ? `${state.vdRL} Ω` : 'ไม่มี', vCalc: Number(vCalc.toFixed(2)), vMeas: Number((vCalc * noise()).toFixed(2)) });
      saveState(); renderVd(); showToast('บันทึกค่าแบ่งแรงดันลงตาราง 4.1 แล้ว');
    });

    // Quick RL multiplier presets
    document.querySelectorAll('[data-rl-mult]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mult = Number(btn.dataset.rlMult);
        state.vdRL = Math.max(1, Math.round(state.vdR2 * mult));
        state.vdUseLoad = true;
        saveState(); renderVd();
        showToast(`ตั้งโหลด RL = ${mult}×R₂ (${state.vdRL.toLocaleString('en-US')} Ω)`);
      });
    });

    // Loading Effect section controls
    document.getElementById('btnRecordLoadPoint').addEventListener('click', () => {
      state.loadRows.push(makeLoadRow(state.vdRL));
      saveState(); renderLoadingSection();
      showToast('บันทึกจุดวัด Loading Effect แล้ว');
    });
    document.getElementById('btnAutoSweepLoad').addEventListener('click', () => {
      const mults = [0.1, 0.5, 1, 2, 5, 10, 50, 100];
      state.loadRows = mults.map((m) => makeLoadRow(state.vdR2 * m));
      saveState(); renderLoadingSection();
      showToast('จำลองชุดข้อมูล Loading Effect (0.1×–100× R₂) เรียบร้อยแล้ว');
    });
    document.getElementById('btnClearLoadTable').addEventListener('click', () => {
      if (!confirm('ต้องการล้างตาราง Loading Effect ใช่หรือไม่?')) return;
      state.loadRows = [];
      saveState(); renderLoadingSection();
    });

    document.getElementById('cdIt').addEventListener('input', (e) => { state.cdIt = Number(e.target.value); saveState(); renderCd(); });
    ['cdR1', 'cdR2'].forEach((id) => document.getElementById(id).addEventListener('change', (e) => { state[id] = Math.max(1, Number(e.target.value) || 1); saveState(); renderCd(); }));
    document.getElementById('btnRecordCd').addEventListener('click', () => {
      const i1c = state.cdIt * (state.cdR2 / (state.cdR1 + state.cdR2));
      const i2c = state.cdIt * (state.cdR1 / (state.cdR1 + state.cdR2));
      state.cdRows.push({ it: state.cdIt, r1: state.cdR1, r2: state.cdR2, i1c: Number(i1c.toFixed(2)), i1m: Number((i1c * noise()).toFixed(2)), i2c: Number(i2c.toFixed(2)), i2m: Number((i2c * noise()).toFixed(2)) });
      saveState(); renderCd(); showToast('บันทึกค่าแบ่งกระแสลงตาราง 4.2 แล้ว');
    });

    document.getElementById('btnCheckQuiz').addEventListener('click', checkQuiz);
    document.getElementById('btnDemoAll').addEventListener('click', () => {
      state.vdRows = [
        { vin: 12, r1: 1000, r2: 1000, load: 'ไม่มี', vCalc: 6, vMeas: 5.98 },
        { vin: 12, r1: 1000, r2: 1000, load: '1000 Ω', vCalc: 4, vMeas: 4.02 },
        { vin: 12, r1: 1000, r2: 2000, load: 'ไม่มี', vCalc: 8, vMeas: 7.95 },
      ];
      state.loadRows = [0.1, 0.5, 1, 2, 5, 10, 50, 100].map((m) => makeLoadRow(state.vdR2 * m));
      state.cdRows = [
        { it: 90, r1: 100, r2: 200, i1c: 60, i1m: 59.7, i2c: 30, i2m: 30.2 },
        { it: 100, r1: 100, r2: 400, i1c: 80, i1m: 80.3, i2c: 20, i2m: 19.9 },
      ];
      saveState(); renderVd(); renderCd(); showToast('เติมข้อมูลตัวอย่างครบทั้งใบงานที่ 4 (รวม Loading Effect) แล้ว!');
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = [
        'ตารางที่ 4.1: Voltage Divider', 'Vin,R1,R2,Load,Vout คำนวณ,Vout วัดได้',
        ...state.vdRows.map((r) => `${r.vin},${r.r1},${r.r2},"${r.load}",${r.vCalc},${r.vMeas}`), '',
        'ตารางที่ 4.2: Loading Effect', 'RL (ohm),RL/R2,Req (ohm),Vout No-load,Vout Loaded',
        ...state.loadRows.map((r) => `${r.rl},${r.ratio},${r.rEq},${r.vNoLoad},${r.vLoaded}`), '',
        'ตารางที่ 4.3: Current Divider', 'IT,R1,R2,I1 คำนวณ,I1 วัดได้,I2 คำนวณ,I2 วัดได้',
        ...state.cdRows.map((r) => `${r.it},${r.r1},${r.r2},${r.i1c},${r.i1m},${r.i2c},${r.i2m}`),
      ];
      downloadFile('lab4-divider-loading.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
      showToast('ส่งออกไฟล์ CSV ครบทั้ง 3 ตารางเรียบร้อยแล้ว');
    });
    document.getElementById('btnExportJson').addEventListener('click', () => downloadFile('lab4-divider.json', JSON.stringify(state, null, 2), 'application/json'));
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 4 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderVd(); renderCd(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderVd();
  renderCd();
  updateProgress();
})();
