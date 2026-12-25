(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab8_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      trV1: 220, trN1: 400, trN2: 200,
      ratioRows: [],
      polMode: 'sub',
      polRows: [],
      loadRows: [],
      autoRows: [],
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
        ratioRows: Array.isArray(parsed.ratioRows) ? parsed.ratioRows : [],
        polRows: Array.isArray(parsed.polRows) ? parsed.polRows : [],
        loadRows: Array.isArray(parsed.loadRows) ? parsed.loadRows : [],
        autoRows: Array.isArray(parsed.autoRows) ? parsed.autoRows : [],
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

  // ==================== EXP 1: TURN RATIO ====================
  function renderRatio() {
    const v1 = Math.max(0, Number(state.trV1) || 0);
    const n1 = Math.max(1, Number(state.trN1) || 400);
    const n2 = Math.max(1, Number(state.trN2) || 200);
    const a = n1 / n2;
    const v2 = v1 / a;

    document.getElementById('trV1').value = v1;
    document.getElementById('trN1').value = n1;
    document.getElementById('trN2').value = n2;
    document.getElementById('trSvgV2').textContent = `${v2.toFixed(1)} V`;
    document.getElementById('trSvgRatio').textContent = `a = ${a.toFixed(2)}`;
    document.getElementById('statRatio').textContent = a.toFixed(2);

    const tbody = document.getElementById('ratioTableBody');
    if (!state.ratioRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7">ยังไม่มีข้อมูล — ปรับ Variac แล้วกดบันทึก</td></tr>`;
      return;
    }
    tbody.innerHTML = state.ratioRows.map((r, i) => `
      <tr>
        <td style="font-family:var(--font-mono);">${r.v1.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.n1}</td>
        <td style="font-family:var(--font-mono);">${r.n2}</td>
        <td style="font-family:var(--font-mono);font-weight:700;">${r.v2.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.a.toFixed(2)}</td>
        <td>${r.type}</td>
        <td class="no-print"><button type="button" class="row-del-btn" data-del-rt="${i}">✕</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-del-rt]').forEach((b) => b.addEventListener('click', () => { state.ratioRows.splice(Number(b.dataset.delRt), 1); saveState(); renderRatio(); }));
  }

  // ==================== EXP 2: POLARITY TEST ====================
  function renderPolarity() {
    document.querySelectorAll('[data-pol]').forEach((b) => b.classList.toggle('active', b.dataset.pol === state.polMode));
    const n1 = Math.max(1, Number(state.trN1) || 400);
    const n2 = Math.max(1, Number(state.trN2) || 200);
    const v1 = 110; // 50% preview
    const v2 = v1 * (n2 / n1);
    const isSub = state.polMode === 'sub';
    const v3 = isSub ? Math.abs(v1 - v2) : (v1 + v2);

    document.getElementById('polV1').textContent = `${v1.toFixed(1)} V`;
    document.getElementById('polV2').textContent = `${v2.toFixed(1)} V`;
    document.getElementById('polV3').textContent = `${v3.toFixed(1)} V`;
    document.getElementById('polV3Lbl').textContent = isSub ? 'แรงดัน V₃ (ผลต่าง)' : 'แรงดัน V₃ (ผลบวก)';

    // Update realistic Polarity Test SVG diagram
    const polSvgV1 = document.getElementById('polSvgV1');
    const polSvgV3 = document.getElementById('polSvgV3');
    const polSvgType = document.getElementById('polSvgType');
    const polDyn = document.getElementById('polSvgDynamic');
    if (polSvgV1) polSvgV1.textContent = `${v1.toFixed(1)} V`;
    if (polSvgV3) polSvgV3.textContent = `${v3.toFixed(1)} V`;
    if (polSvgType) polSvgType.textContent = isSub ? 'Subtractive (|V₁−V₂|)' : 'Additive (V₁+V₂)';
    if (polDyn) {
      polDyn.innerHTML = isSub
        ? `
          <!-- Jumper H1 to X1 (Subtractive) -->
          <path d="M 265 72 L 265 26 L 442 26 L 442 72" fill="none" stroke="#16a34a" stroke-width="3.5" stroke-linejoin="round"/>
          <text x="353" y="20" text-anchor="middle" fill="#15803d" font-size="10.5" font-weight="700">สายจัมป์ H₁ – X₁</text>
          <!-- V3 across H2 and X2 -->
          <path d="M 265 134 L 265 178 L 645 178 L 645 148" fill="none" stroke="#7c3aed" stroke-width="3" stroke-dasharray="5,4"/>
          <path d="M 442 134 L 572 102" fill="none" stroke="#7c3aed" stroke-width="3" stroke-dasharray="5,4"/>
        `
        : `
          <!-- Jumper H1 to X2 (Additive) -->
          <path d="M 265 72 L 265 26 L 510 26 L 510 134 L 442 134" fill="none" stroke="#ea580c" stroke-width="3.5" stroke-linejoin="round"/>
          <text x="386" y="20" text-anchor="middle" fill="#c2410c" font-size="10.5" font-weight="700">สายจัมป์ H₁ – X₂</text>
          <!-- V3 across H2 and X1 -->
          <path d="M 265 134 L 265 178 L 645 178 L 645 148" fill="none" stroke="#7c3aed" stroke-width="3" stroke-dasharray="5,4"/>
          <path d="M 442 72 L 572 102" fill="none" stroke="#7c3aed" stroke-width="3" stroke-dasharray="5,4"/>
        `;
    }

    const tbody = document.getElementById('polTableBody');
    if (!state.polRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">กดปุ่ม <strong>"⚡ บันทึกชุด 25% / 50% / 75%"</strong></td></tr>`;
      return;
    }
    tbody.innerHTML = state.polRows.map((r) => `
      <tr>
        <td style="font-weight:600;">${r.mode}</td>
        <td>${r.pct}</td>
        <td style="font-family:var(--font-mono);">${r.v1.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.v2.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);font-weight:700;">${r.v3.toFixed(1)}</td>
        <td>${r.rel}</td>
      </tr>
    `).join('');
  }

  // ==================== EXP 3: LOAD, LOSSES & EFFICIENCY ====================
  function makeLoadSim() {
    const pCore = 18; // W iron/core loss
    const rEq = 1.4;  // ohm equivalent winding resistance referred to secondary
    const v1Nom = 220;
    const rows = [
      { label: 'ไม่มีโหลด (No-load)', i2: 0, v1: v1Nom, v2: 110, sc: false },
      { label: 'เปิด 1 หลอด (100W)', i2: 0.91, v1: v1Nom, v2: 108.7, sc: false },
      { label: 'เปิด 2 หลอด (200W)', i2: 1.82, v1: v1Nom, v2: 107.4, sc: false },
      { label: 'เปิด 3 หลอด (300W)', i2: 2.73, v1: v1Nom, v2: 106.2, sc: false },
      { label: 'เปิด 4 หลอด (400W)', i2: 3.64, v1: v1Nom, v2: 104.9, sc: false },
      { label: 'ลัดวงจร (Short-circuit)', i2: 5.00, v1: 14.0, v2: 0, sc: true },
    ];
    state.loadRows = rows.map((x) => {
      if (x.sc) {
        const pCu = x.i2 * x.i2 * rEq;
        return { label: x.label, v1: x.v1, i1: 2.50, w1: pCu, v2: 0, i2: x.i2, w2: 0, loss: pCu, eff: null };
      }
      const w2 = x.v2 * x.i2;
      const loss = pCore + x.i2 * x.i2 * rEq;
      const w1 = w2 + loss;
      const i1 = w1 / (x.v1 * 0.94);
      const eff = w2 > 0 ? (w2 / w1) * 100 : null;
      return { label: x.label, v1: x.v1, i1, w1, v2: x.v2, i2: x.i2, w2, loss, eff };
    });
  }

  function renderLoad() {
    const tbody = document.getElementById('loadTableBody');
    document.getElementById('statLoadRows').textContent = `${state.loadRows.length} / 6 แถว`;
    if (!state.loadRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">กดปุ่ม <strong>"⚡ จำลองครบทั้ง 6 สภาวะ"</strong></td></tr>`;
      renderLossChart();
      return;
    }
    const maxEff = Math.max(...state.loadRows.map((r) => r.eff || 0));
    document.getElementById('statEff').textContent = maxEff > 0 ? `${maxEff.toFixed(1)}%` : '—';
    tbody.innerHTML = state.loadRows.map((r) => `
      <tr>
        <td style="text-align:left;font-weight:600;">${r.label}</td>
        <td style="font-family:var(--font-mono);">${r.v1.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.i1.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);">${r.w1.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.v2.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.i2.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);">${r.w2.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);color:var(--danger);font-weight:700;">${r.loss.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);color:var(--success);font-weight:700;">${r.eff !== null ? `${r.eff.toFixed(1)}%` : '—'}</td>
      </tr>
    `).join('');
    renderLossChart();
  }

  function renderLossChart() {
    const canvas = document.getElementById('trLossCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const pad = { top: 26, right: 54, bottom: 42, left: 60 };
    const pw = W - pad.left - pad.right, ph = H - pad.top - pad.bottom;

    const pts = state.loadRows.slice(0, 5); // exclude SC
    if (!pts.length) {
      ctx.fillStyle = '#94a3b8'; ctx.font = '500 14px IBM Plex Sans Thai, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('กดจำลองเพื่อแสดงกราฟความสูญเสียและประสิทธิภาพ', W / 2, H / 2);
      return;
    }
    const maxLoss = Math.max(45, ...pts.map((p) => p.loss)) * 1.15;
    const xAt = (i) => pad.left + (i / Math.max(1, pts.length - 1)) * pw;
    const yLoss = (v) => pad.top + ph - (v / maxLoss) * ph;
    const yEff = (v) => pad.top + ph - (v / 100) * ph;

    // Grid
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = pad.top + (ph * k) / 4;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + pw, y); ctx.stroke();
      ctx.fillStyle = '#dc2626'; ctx.font = '11px JetBrains Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText((maxLoss * (1 - k / 4)).toFixed(0) + 'W', pad.left - 8, y + 4);
      ctx.fillStyle = '#0f766e'; ctx.textAlign = 'left';
      ctx.fillText((100 * (1 - k / 4)).toFixed(0) + '%', pad.left + pw + 8, y + 4);
    }

    // Labels
    ctx.fillStyle = '#334155'; ctx.textAlign = 'center'; ctx.font = '11px IBM Plex Sans Thai, sans-serif';
    pts.forEach((p, i) => ctx.fillText(i === 0 ? 'No-load' : `${i} หลอด`, xAt(i), H - 16));

    // Loss line (Red)
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.6; ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(xAt(i), yLoss(p.loss)); else ctx.lineTo(xAt(i), yLoss(p.loss)); });
    ctx.stroke();
    pts.forEach((p, i) => { ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(xAt(i), yLoss(p.loss), 5, 0, Math.PI * 2); ctx.fill(); });

    // Efficiency line (Teal)
    ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 2.6; ctx.beginPath();
    let started = false;
    pts.forEach((p, i) => {
      if (p.eff === null) return;
      if (!started) { ctx.moveTo(xAt(i), yEff(p.eff)); started = true; } else ctx.lineTo(xAt(i), yEff(p.eff));
    });
    ctx.stroke();
    pts.forEach((p, i) => { if (p.eff !== null) { ctx.fillStyle = '#0f766e'; ctx.beginPath(); ctx.arc(xAt(i), yEff(p.eff), 5, 0, Math.PI * 2); ctx.fill(); } });
  }

  // ==================== EXP 4: AUTO-TRANSFORMER ====================
  function renderAuto() {
    const tbody = document.getElementById('autoTableBody');
    if (!state.autoRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">กดปุ่ม <strong>"⚡ จำลองโหลด 1–4 หลอด"</strong></td></tr>`;
      return;
    }
    tbody.innerHTML = state.autoRows.map((r) => `
      <tr>
        <td style="font-weight:600;">${r.label}</td>
        <td style="font-family:var(--font-mono);">${r.v1.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.v2.toFixed(1)}</td>
        <td style="font-family:var(--font-mono);">${r.i1.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);">${r.i2.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);font-weight:700;">${r.i3.toFixed(2)}</td>
      </tr>
    `).join('');
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 15; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.ratioRows.length >= 2) score += 20; document.getElementById('dot-ratio').classList.toggle('done', state.ratioRows.length >= 2);
    if (state.polRows.length >= 3) score += 20; document.getElementById('dot-pol').classList.toggle('done', state.polRows.length >= 3);
    if (state.loadRows.length >= 5) score += 25; document.getElementById('dot-load').classList.toggle('done', state.loadRows.length >= 5);
    const qOk = state.q1.trim().length > 5 && state.conclusion.trim().length > 5;
    if (qOk) score += 20; document.getElementById('dot-quiz').classList.toggle('done', qOk);
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const k = el.dataset.save;
      el.value = k.startsWith('student.') ? (state.student[k.split('.')[1]] || '') : (state[k] ?? '');
    });
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    ['trV1', 'trN1', 'trN2'].forEach((id) => document.getElementById(id).addEventListener('input', (e) => { state[id] = Number(e.target.value); saveState(); renderRatio(); renderPolarity(); }));
    document.querySelectorAll('[data-variac]').forEach((b) => b.addEventListener('click', () => { state.trV1 = Number(b.dataset.variac); saveState(); renderRatio(); }));
    document.getElementById('btnRecordRatio').addEventListener('click', () => {
      const a = state.trN1 / state.trN2;
      const v2 = state.trV1 / a;
      state.ratioRows.push({ v1: state.trV1, n1: state.trN1, n2: state.trN2, v2, a, type: a > 1 ? 'Step-down' : a < 1 ? 'Step-up' : 'Isolation (1:1)' });
      saveState(); renderRatio(); showToast('บันทึกอัตราส่วนหม้อแปลงแล้ว');
    });

    document.querySelectorAll('[data-pol]').forEach((b) => b.addEventListener('click', () => { state.polMode = b.dataset.pol; saveState(); renderPolarity(); }));
    document.getElementById('btnRecordPolSweep').addEventListener('click', () => {
      const a = state.trN1 / state.trN2;
      const isSub = state.polMode === 'sub';
      [25, 50, 75].forEach((p) => {
        const v1 = 220 * (p / 100);
        const v2 = v1 / a;
        state.polRows.push({ mode: isSub ? 'Subtractive' : 'Additive', pct: `${p}%`, v1, v2, v3: isSub ? Math.abs(v1 - v2) : v1 + v2, rel: isSub ? 'ผลต่าง' : 'ผลบวก' });
      });
      saveState(); renderPolarity(); showToast('บันทึกชุดทดสอบขั้วหม้อแปลงแล้ว');
    });

    document.getElementById('btnSimLoadAll').addEventListener('click', () => { makeLoadSim(); saveState(); renderLoad(); showToast('จำลองครบทั้ง 6 สภาวะแล้ว'); });
    document.getElementById('btnSimAuto').addEventListener('click', () => {
      state.autoRows = [1, 2, 3, 4].map((k) => {
        const v1 = 120, v2 = 60, i2 = (k * 100) / v2, i1 = i2 * (v2 / v1);
        return { label: `เปิด ${k} หลอด`, v1, v2, i1, i2, i3: i2 - i1 };
      });
      saveState(); renderAuto(); showToast('จำลองหม้อแปลงออโต้ครบ 4 ระดับโหลดแล้ว');
    });

    document.getElementById('btnDemoAll').addEventListener('click', () => {
      const a = state.trN1 / state.trN2;
      state.ratioRows = [55, 110, 165, 220].map((v1) => ({ v1, n1: state.trN1, n2: state.trN2, v2: v1 / a, a, type: a > 1 ? 'Step-down' : 'Step-up' }));
      state.polRows = [25, 50, 75].map((p) => { const v1 = 220 * (p / 100), v2 = v1 / a; return { mode: 'Subtractive', pct: `${p}%`, v1, v2, v3: Math.abs(v1 - v2), rel: 'ผลต่าง' }; });
      makeLoadSim();
      state.autoRows = [1, 2, 3, 4].map((k) => { const v1 = 120, v2 = 60, i2 = (k * 100) / v2, i1 = i2 * (v2 / v1); return { label: `เปิด ${k} หลอด`, v1, v2, i1, i2, i3: i2 - i1 }; });
      saveState(); renderRatio(); renderPolarity(); renderLoad(); renderAuto(); showToast('เติมข้อมูลตัวอย่างครบทั้งใบงานที่ 8 แล้ว!');
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = ['สภาวะ,V1,I1,W1,V2,I2,W2,Loss(W),Eff(%)', ...state.loadRows.map((r) => `"${r.label}",${r.v1},${r.i1.toFixed(2)},${r.w1.toFixed(1)},${r.v2},${r.i2.toFixed(2)},${r.w2.toFixed(1)},${r.loss.toFixed(1)},${r.eff ? r.eff.toFixed(1) : ''}`)];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab8-transformer.csv'; document.body.appendChild(a); a.click(); a.remove();
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 8 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderRatio(); renderPolarity(); renderLoad(); renderAuto(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderRatio();
  renderPolarity();
  renderLoad();
  renderAuto();
  updateProgress();
})();
