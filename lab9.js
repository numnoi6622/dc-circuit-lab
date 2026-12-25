(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab9_v2';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  // Complex number helper for real unbalanced 3-phase calculations
  const C = (re, im = 0) => ({ re, im });
  const cAdd = (a, b) => C(a.re + b.re, a.im + b.im);
  const cSub = (a, b) => C(a.re - b.re, a.im - b.im);
  const cScale = (a, s) => C(a.re * s, a.im * s);
  const cMag = (a) => Math.hypot(a.re, a.im);
  const cPolar = (mag, deg) => C(mag * Math.cos((deg * Math.PI) / 180), mag * Math.sin((deg * Math.PI) / 180));

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      sysVln: 220,
      sysFreq: 50,
      wMode: 'ln',
      seq: 'ABC',
      showIR: false,
      playing: true,
      probePair: 'VAN',
      probe6: { VAN: null, VBN: null, VCN: null, VAB: null, VBC: null, VCA: null },
      t1Rows: [],
      yR: [500, 500, 500],
      yNeutral: true,
      wyeRows: [],
      dR: [1444, 1444, 1444],
      dFaultAB: false,
      deltaRows: [],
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
        probe6: { ...defaultState().probe6, ...(parsed.probe6 || {}) },
        yR: Array.isArray(parsed.yR) && parsed.yR.length === 3 ? parsed.yR : [500, 500, 500],
        dR: Array.isArray(parsed.dR) && parsed.dR.length === 3 ? parsed.dR : [1444, 1444, 1444],
        t1Rows: Array.isArray(parsed.t1Rows) ? parsed.t1Rows : [],
        wyeRows: Array.isArray(parsed.wyeRows) ? parsed.wyeRows : [],
        deltaRows: Array.isArray(parsed.deltaRows) ? parsed.deltaRows : [],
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

  // ==================== EXP 1: ANIMATED SCOPE & ROTATING PHASOR ====================
  let animPhase = 0;
  let lastTs = 0;

  function drawScopeAndPhasor() {
    const isLL = state.wMode === 'll';
    const vLN = Number(state.sysVln) || 220;
    const vLL = vLN * Math.sqrt(3);
    const vRms = isLL ? vLL : vLN;
    const vPeak = vRms * Math.SQRT2;
    const f = Number(state.sysFreq) || 50;
    const Tms = 1000 / f;

    document.getElementById('statSysV').textContent = `${vLL.toFixed(0)} / ${vLN.toFixed(0)} V`;
    document.getElementById('statSeq').textContent = state.seq === 'ABC' ? 'ABC (+)' : 'ACB (−)';
    document.getElementById('sysVlnBadge').textContent = `${vLN} V`;
    document.getElementById('ph3HudMeta').textContent = `Vrms = ${vRms.toFixed(0)} V | Vpeak = ${vPeak.toFixed(1)} V | T = ${Tms.toFixed(1)} ms | Δt = ${(Tms / 3).toFixed(2)} ms`;
    document.getElementById('irHudTag').style.display = state.showIR ? 'inline' : 'none';

    const shifts = state.seq === 'ABC'
      ? [0, -2 * Math.PI / 3, -4 * Math.PI / 3]
      : [0, -4 * Math.PI / 3, -2 * Math.PI / 3];
    const colors = ['#f87171', '#facc15', '#38bdf8'];
    const lead = isLL ? Math.PI / 6 : 0;

    // Oscilloscope
    const sc = document.getElementById('ph3ScopeCanvas');
    const ctx = sc.getContext('2d');
    const W = sc.width, H = sc.height;
    ctx.fillStyle = '#041713'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.16)'; ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) { const x = (W * i) / 10; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let j = 1; j < 8; j++) { const y = (H * j) / 8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.45)';
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();

    const midY = H / 2, scaleY = (H * 0.4) / vPeak;

    shifts.forEach((sh, idx) => {
      ctx.strokeStyle = colors[idx]; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let x = 0; x <= W; x++) {
        const ang = (x / W) * 4 * Math.PI + sh + lead; // 2 cycles
        const y = midY - Math.sin(ang) * vPeak * scaleY;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // Optional IA current trace (in phase for resistive load)
    if (state.showIR) {
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath();
      for (let x = 0; x <= W; x++) {
        const ang = (x / W) * 4 * Math.PI;
        const y = midY - Math.sin(ang) * vPeak * scaleY * 0.55;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }

    // Animated time cursor on scope
    const cursorX = ((animPhase % (4 * Math.PI)) / (4 * Math.PI)) * W;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cursorX, 0); ctx.lineTo(cursorX, H); ctx.stroke();
    shifts.forEach((sh, idx) => {
      const y = midY - Math.sin(animPhase + sh + lead) * vPeak * scaleY;
      ctx.fillStyle = colors[idx]; ctx.beginPath(); ctx.arc(cursorX, y, 5, 0, Math.PI * 2); ctx.fill();
    });

    // Rotating Phasor Diagram
    const pc = document.getElementById('ph3PhasorCanvas');
    const pctx = pc.getContext('2d');
    const pw = pc.width, ph = pc.height, cx = pw / 2, cy = ph / 2, rad = 92;
    pctx.clearRect(0, 0, pw, ph);
    pctx.strokeStyle = '#e2e8f0'; pctx.lineWidth = 1.5;
    pctx.beginPath(); pctx.arc(cx, cy, rad, 0, Math.PI * 2); pctx.stroke();
    pctx.beginPath(); pctx.moveTo(cx - rad - 16, cy); pctx.lineTo(cx + rad + 16, cy); pctx.stroke();
    pctx.beginPath(); pctx.moveTo(cx, cy - rad - 16); pctx.lineTo(cx, cy + rad + 16); pctx.stroke();

    const names = isLL ? ['VAB', 'VBC', 'VCA'] : ['VAN', 'VBN', 'VCN'];
    shifts.forEach((sh, idx) => {
      const ang = -(animPhase + sh + lead); // CCW rotation
      const tx = cx + Math.cos(ang) * rad;
      const ty = cy + Math.sin(ang) * rad;
      pctx.strokeStyle = colors[idx]; pctx.lineWidth = 3.5;
      pctx.beginPath(); pctx.moveTo(cx, cy); pctx.lineTo(tx, ty); pctx.stroke();
      pctx.fillStyle = colors[idx]; pctx.beginPath(); pctx.arc(tx, ty, 5, 0, Math.PI * 2); pctx.fill();
      pctx.font = '700 11.5px JetBrains Mono, monospace'; pctx.textAlign = 'center';
      pctx.fillText(names[idx], cx + Math.cos(ang) * (rad + 20), cy + Math.sin(ang) * (rad + 20) + 4);
    });

    const deg = ((animPhase * 180) / Math.PI) % 360;
    document.getElementById('phasorAngleLbl').textContent = `θ = ${deg.toFixed(0)}° (CCW)`;
  }

  function animLoop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (state.playing) animPhase = (animPhase + dt * 1.4) % (4 * Math.PI);
    drawScopeAndPhasor();
    requestAnimationFrame(animLoop);
  }

  // ==================== MOVABLE VOLTMETER PROBE ====================
  const PROBE_Y = { A: 62, B: 102, C: 142, N: 180 };
  function getProbeInfo(pair) {
    const vLN = Number(state.sysVln) || 220;
    const vLL = vLN * Math.sqrt(3);
    const isABC = state.seq === 'ABC';
    const map = {
      VAN: { p: 'A', n: 'N', v: vLN, ang: 0, isLL: false },
      VBN: { p: 'B', n: 'N', v: vLN, ang: isABC ? -120 : -240, isLL: false },
      VCN: { p: 'C', n: 'N', v: vLN, ang: isABC ? -240 : -120, isLL: false },
      VAB: { p: 'A', n: 'B', v: vLL, ang: isABC ? 30 : -30, isLL: true },
      VBC: { p: 'B', n: 'C', v: vLL, ang: isABC ? -90 : 90, isLL: true },
      VCA: { p: 'C', n: 'A', v: vLL, ang: isABC ? 150 : -150, isLL: true },
    };
    return map[pair] || map.VAN;
  }

  function renderMovableProbe() {
    const pair = state.probePair || 'VAN';
    const info = getProbeInfo(pair);
    const yP = PROBE_Y[info.p];
    const yN = PROBE_Y[info.n];

    const leads = document.getElementById('movableProbeLeads');
    if (leads) {
      leads.innerHTML = `
        <!-- Red (+) probe lead from meter (520,86) to positive terminal -->
        <path d="M 520 86 C 460 86, 460 ${yP}, 290 ${yP}" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
        <circle cx="290" cy="${yP}" r="13" fill="none" stroke="#ef4444" stroke-width="3"/>
        <text x="415" y="${yP - 8}" text-anchor="middle" fill="#dc2626" font-size="11" font-weight="700">+ (${info.p})</text>
        <!-- Black (-) probe lead from meter (520,138) to negative terminal -->
        <path d="M 520 138 C 465 138, 465 ${yN}, 290 ${yN}" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <circle cx="290" cy="${yN}" r="13" fill="none" stroke="#0f172a" stroke-width="3"/>
        <text x="415" y="${yN + 16}" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">− (${info.n})</text>
      `;
    }
    const pPair = document.getElementById('mvSvgPair');
    if (pPair) pPair.textContent = pair;
    const pVal = document.getElementById('mvSvgVal');
    if (pVal) pVal.textContent = `${info.v.toFixed(1)} V`;
    const pSub = document.getElementById('mvSvgSub');
    if (pSub) pSub.textContent = `Vpeak = ${(info.v * Math.SQRT2).toFixed(1)} V | ∠${info.ang}°`;

    document.querySelectorAll('[data-probe]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.probe === pair);
    });

    const tb = document.getElementById('probe6Body');
    if (tb) {
      const keys = ['VAN', 'VBN', 'VCN', 'VAB', 'VBC', 'VCA'];
      tb.innerHTML = `<tr>${keys.map((k) => {
        const val = state.probe6[k];
        return `<td style="font-family:var(--font-mono);font-weight:${val !== null ? '700' : '400'};color:${val !== null ? '#0f172a' : '#94a3b8'};">${val !== null ? `${Number(val).toFixed(1)} V` : '—'}</td>`;
      }).join('')}</tr>`;
    }
  }

  function renderT1Table() {
    const tbody = document.getElementById('t1Body');
    if (!state.t1Rows.length) { tbody.innerHTML = `<tr class="empty-row"><td colspan="6">กด <strong>"＋ บันทึกตารางที่ 1"</strong></td></tr>`; return; }
    tbody.innerHTML = state.t1Rows.map((r) => `
      <tr>
        <td style="font-weight:600;">${r.mode}</td>
        <td>${r.seq}</td>
        <td style="font-family:var(--font-mono);">${r.vRms.toFixed(0)} V</td>
        <td style="font-family:var(--font-mono);">${r.vPeak.toFixed(1)} V</td>
        <td style="font-family:var(--font-mono);">${r.T.toFixed(1)} ms</td>
        <td style="font-family:var(--font-mono);">${(r.T / 3).toFixed(2)} ms</td>
      </tr>
    `).join('');
  }

  // ==================== EXP 2: WYE (UNBALANCED + NEUTRAL SWITCH) ====================
  function calcWye() {
    const vLN = Number(state.sysVln) || 220;
    const [rA, rB, rC] = state.yR.map((v) => Math.max(1, Number(v) || 1));
    const degs = state.seq === 'ABC' ? [0, -120, -240] : [0, -240, -120];
    const eA = cPolar(vLN, degs[0]);
    const eB = cPolar(vLN, degs[1]);
    const eC = cPolar(vLN, degs[2]);

    const yA = 1 / rA, yB = 1 / rB, yC = 1 / rC;
    let vNO = C(0, 0);
    if (!state.yNeutral) {
      // Millman's theorem for floating neutral shift
      const num = cAdd(cAdd(cScale(eA, yA), cScale(eB, yB)), cScale(eC, yC));
      vNO = cScale(num, 1 / (yA + yB + yC));
    }
    const vA = cSub(eA, vNO), vB = cSub(eB, vNO), vC = cSub(eC, vNO);
    const iA = cScale(vA, yA), iB = cScale(vB, yB), iC = cScale(vC, yC);
    const iN = state.yNeutral ? cAdd(cAdd(iA, iB), iC) : C(0, 0);

    const pA = Math.pow(cMag(vA), 2) / rA;
    const pB = Math.pow(cMag(vB), 2) / rB;
    const pC = Math.pow(cMag(vC), 2) / rC;
    return {
      rA, rB, rC,
      vA: cMag(vA), vB: cMag(vB), vC: cMag(vC), vNO: cMag(vNO),
      iA: cMag(iA), iB: cMag(iB), iC: cMag(iC), iN: cMag(iN),
      pA, pB, pC, pSum: pA + pB + pC,
    };
  }

  function renderWye() {
    const y = calcWye();
    document.getElementById('yRA').value = y.rA;
    document.getElementById('yRB').value = y.rB;
    document.getElementById('yRC').value = y.rC;
    document.getElementById('ySvgW1').textContent = `W1:${y.pA.toFixed(0)}W | ${y.iA.toFixed(2)}A`;
    document.getElementById('ySvgW2').textContent = `W2:${y.pB.toFixed(0)}W | ${y.iB.toFixed(2)}A`;
    document.getElementById('ySvgW3').textContent = `W3:${y.pC.toFixed(0)}W | ${y.iC.toFixed(2)}A`;
    document.getElementById('ySvgVa').textContent = `VA = ${y.vA.toFixed(0)}V`;
    document.getElementById('ySvgVb').textContent = `VB = ${y.vB.toFixed(0)}V`;
    document.getElementById('ySvgVc').textContent = `VC = ${y.vC.toFixed(0)}V`;
    document.getElementById('ySvgVno').textContent = `V_N'N = ${y.vNO.toFixed(1)} V`;
    document.getElementById('ySvgIn').textContent = `I_N = ${y.iN.toFixed(2)} A`;
    document.getElementById('statIn').textContent = `${y.iN.toFixed(2)} A`;
    document.getElementById('statP3').textContent = `${y.pSum.toFixed(0)} W`;

    const nBtn = document.getElementById('btnNeutralToggle');
    nBtn.textContent = state.yNeutral ? 'สาย N: ต่ออยู่' : 'สาย N: ตัดออก!';
    nBtn.classList.toggle('active', state.yNeutral);
    document.getElementById('yNeutralLine').setAttribute('opacity', state.yNeutral ? '1' : '0.18');
    document.getElementById('yNeutralVert').setAttribute('opacity', state.yNeutral ? '1' : '0.18');

    const tbody = document.getElementById('wyeBody');
    if (!state.wyeRows.length) { tbody.innerHTML = `<tr class="empty-row"><td colspan="7">ยังไม่มีข้อมูล — ลองปรับโหลดและกดบันทึก</td></tr>`; }
    else {
      tbody.innerHTML = state.wyeRows.map((r, i) => `
        <tr>
          <td style="font-family:var(--font-mono);font-size:11.5px;">${r.rA}/${r.rB}/${r.rC} Ω</td>
          <td>${r.nOn ? 'ต่ออยู่' : 'ตัด N'}</td>
          <td style="font-family:var(--font-mono);font-size:11.5px;">${r.vA.toFixed(0)}/${r.vB.toFixed(0)}/${r.vC.toFixed(0)}</td>
          <td style="font-family:var(--font-mono);font-size:11.5px;">${r.iA.toFixed(2)}/${r.iB.toFixed(2)}/${r.iC.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);font-weight:700;">${r.iN.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);font-weight:700;">${r.pSum.toFixed(0)}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-y="${i}">✕</button></td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-del-y]').forEach((b) => b.addEventListener('click', () => { state.wyeRows.splice(Number(b.dataset.delY), 1); saveState(); renderWye(); }));
    }
    renderCompare();
  }

  // ==================== EXP 3: DELTA (Δ) + OPEN-PHASE FAULT ====================
  function calcDelta() {
    const vLL = (Number(state.sysVln) || 220) * Math.sqrt(3);
    const [rAB, rBC, rCA] = state.dR.map((v) => Math.max(1, Number(v) || 1));
    const vAB = cPolar(vLL, 30);
    const vBC = cPolar(vLL, state.seq === 'ABC' ? -90 : 150);
    const vCA = cPolar(vLL, state.seq === 'ABC' ? 150 : -90);

    const iAB = state.dFaultAB ? C(0, 0) : cScale(vAB, 1 / rAB);
    const iBC = cScale(vBC, 1 / rBC);
    const iCA = cScale(vCA, 1 / rCA);

    const iA = cSub(iAB, iCA);
    const iB = cSub(iBC, iAB);
    const iC = cSub(iCA, iBC);
    const p3 = (state.dFaultAB ? 0 : (vLL * vLL) / rAB) + (vLL * vLL) / rBC + (vLL * vLL) / rCA;

    return {
      vLL, rAB, rBC, rCA,
      iAB: cMag(iAB), iBC: cMag(iBC), iCA: cMag(iCA),
      iA: cMag(iA), iB: cMag(iB), iC: cMag(iC),
      ratio: cMag(iAB) > 0 ? cMag(iA) / cMag(iAB) : 0,
      p3,
    };
  }

  function renderDelta() {
    const d = calcDelta();
    document.getElementById('dRAB').value = d.rAB;
    document.getElementById('dRBC').value = d.rBC;
    document.getElementById('dRCA').value = d.rCA;
    document.getElementById('dSvgIA').textContent = `IA = ${d.iA.toFixed(2)} A`;
    document.getElementById('dSvgIB').textContent = `IB = ${d.iB.toFixed(2)} A`;
    document.getElementById('dSvgIC').textContent = `IC = ${d.iC.toFixed(2)} A`;
    document.getElementById('dSvgP').textContent = `P3φ = ${d.p3.toFixed(0)} W`;
    document.getElementById('dSvgRatio').textContent = d.ratio > 0 ? `IL/IP = ${d.ratio.toFixed(3)}` : 'OPEN AB';

    const fBtn = document.getElementById('btnDeltaFault');
    fBtn.textContent = state.dFaultAB ? 'เฟส AB ขาดอยู่!' : 'จำลองเฟส AB ขาด: ปกติ';
    fBtn.classList.toggle('active', state.dFaultAB);
    document.getElementById('dFaultAB').setAttribute('stroke', state.dFaultAB ? '#dc2626' : 'transparent');
    document.getElementById('dFaultAB').setAttribute('stroke-dasharray', state.dFaultAB ? '8,6' : '');

    const tbody = document.getElementById('deltaBody');
    if (!state.deltaRows.length) { tbody.innerHTML = `<tr class="empty-row"><td colspan="6">ยังไม่มีข้อมูล — ลองเลือกโหลดและกดบันทึก</td></tr>`; return; }
    tbody.innerHTML = state.deltaRows.map((r, i) => `
      <tr>
        <td style="font-size:11.5px;">${r.label}</td>
        <td style="font-family:var(--font-mono);">${r.vLL.toFixed(0)}</td>
        <td style="font-family:var(--font-mono);font-size:11.5px;">${r.iAB.toFixed(2)}/${r.iBC.toFixed(2)}/${r.iCA.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);font-size:11.5px;font-weight:700;">${r.iA.toFixed(2)}/${r.iB.toFixed(2)}/${r.iC.toFixed(2)}</td>
        <td style="font-family:var(--font-mono);font-weight:700;">${r.p3.toFixed(0)}</td>
        <td class="no-print"><button type="button" class="row-del-btn" data-del-d="${i}">✕</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-del-d]').forEach((b) => b.addEventListener('click', () => { state.deltaRows.splice(Number(b.dataset.delD), 1); saveState(); renderDelta(); }));
  }

  // ==================== EXP 4: Y vs DELTA 3x COMPARISON ====================
  function renderCompare() {
    const vLN = Number(state.sysVln) || 220;
    const vLL = vLN * Math.sqrt(3);
    const R = Math.max(1, Number(state.yR[0]) || 500);
    document.getElementById('cmpRLbl').textContent = R;
    document.getElementById('cmpVLbl').textContent = vLL.toFixed(0);

    const iPY = vLN / R, iLY = iPY, pY = 3 * vLN * iPY;
    const iPD = vLL / R, iLD = Math.sqrt(3) * iPD, pD = 3 * vLL * iPD;

    document.getElementById('compareBody').innerHTML = `
      <tr><td style="text-align:left;font-weight:600;">แรงดันต่อเฟส (V<sub>P</sub>)</td><td style="font-family:var(--font-mono);">${vLN.toFixed(0)} V</td><td style="font-family:var(--font-mono);">${vLL.toFixed(0)} V</td><td><strong>√3 เท่า</strong></td></tr>
      <tr><td style="text-align:left;font-weight:600;">กระแสต่อเฟส (I<sub>P</sub>)</td><td style="font-family:var(--font-mono);">${iPY.toFixed(3)} A</td><td style="font-family:var(--font-mono);">${iPD.toFixed(3)} A</td><td><strong>√3 เท่า</strong></td></tr>
      <tr><td style="text-align:left;font-weight:600;">กระแสสาย (I<sub>L</sub>)</td><td style="font-family:var(--font-mono);">${iLY.toFixed(3)} A</td><td style="font-family:var(--font-mono);">${iLD.toFixed(3)} A</td><td><strong>3.00 เท่า</strong></td></tr>
      <tr><td style="text-align:left;font-weight:600;">กำลังไฟฟ้ารวม (P<sub>3φ</sub>)</td><td style="font-family:var(--font-mono);font-weight:700;">${pY.toFixed(1)} W</td><td style="font-family:var(--font-mono);font-weight:700;">${pD.toFixed(1)} W</td><td><strong style="color:var(--primary-dark);">3.00 เท่า</strong></td></tr>
    `;
  }

  function checkQuiz() {
    const f1 = document.getElementById('fb-q1'), f2 = document.getElementById('fb-q2'), f3 = document.getElementById('fb-q3');
    if (state.q1 !== '') { const ok = Math.abs(Number(state.q1) - 120) < 1; f1.textContent = ok ? '✓ ถูกต้อง! 360° ÷ 3 = 120°' : '✗ ลองใหม่: 360° หาร 3 เฟส'; f1.className = `quiz-feedback ${ok ? 'ok' : 'err'}`; }
    if (state.q2 !== '') { const ok = Math.abs(Number(state.q2) - 381) < 6; f2.textContent = ok ? '✓ ถูกต้อง! VLL = 220 × √3 ≈ 380–381 V' : '✗ ใช้สูตร VLL = √3 × VLN'; f2.className = `quiz-feedback ${ok ? 'ok' : 'err'}`; }
    if (state.q3 !== '') { const ok = Math.abs(Number(state.q3) - 3) < 0.1; f3.textContent = ok ? '✓ ถูกต้อง! PΔ = 3 × PY' : '✗ ลองดูตารางการทดลองที่ 4 ด้านบน'; f3.className = `quiz-feedback ${ok ? 'ok' : 'err'}`; }
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 10; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.t1Rows.length >= 1) score += 20; document.getElementById('dot-wave').classList.toggle('done', state.t1Rows.length >= 1);
    if (state.wyeRows.length >= 2) score += 25; document.getElementById('dot-wye').classList.toggle('done', state.wyeRows.length >= 2);
    if (state.deltaRows.length >= 1) score += 25; document.getElementById('dot-delta').classList.toggle('done', state.deltaRows.length >= 1);
    const qDone = [state.q1, state.q2, state.q3].filter((v) => v !== '').length;
    score += Math.round((qDone / 3) * 20); document.getElementById('dot-quiz').classList.toggle('done', qDone === 3);
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const k = el.dataset.save;
      el.value = k.startsWith('student.') ? (state.student[k.split('.')[1]] || '') : (state[k] ?? '');
    });
    document.getElementById('sysVln').value = state.sysVln;
    document.getElementById('sysFreq').value = String(state.sysFreq);
    document.getElementById('chkShowIR').checked = state.showIR;
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    document.getElementById('sysVln').addEventListener('input', (e) => { state.sysVln = Number(e.target.value); saveState(); renderMovableProbe(); renderWye(); renderDelta(); });
    document.getElementById('sysFreq').addEventListener('change', (e) => { state.sysFreq = Number(e.target.value); saveState(); });
    document.getElementById('chkShowIR').addEventListener('change', (e) => { state.showIR = e.target.checked; saveState(); });
    document.getElementById('btnTogglePlay').addEventListener('click', (e) => {
      state.playing = !state.playing;
      e.target.textContent = state.playing ? '⏸ หยุดหมุน' : '▶ เล่นต่อ';
    });
    document.querySelectorAll('[data-wmode]').forEach((b) => b.addEventListener('click', () => {
      state.wMode = b.dataset.wmode;
      document.querySelectorAll('[data-wmode]').forEach((x) => x.classList.toggle('active', x.dataset.wmode === state.wMode));
      saveState();
    }));
    document.querySelectorAll('[data-seq]').forEach((b) => b.addEventListener('click', () => {
      state.seq = b.dataset.seq;
      document.querySelectorAll('[data-seq]').forEach((x) => x.classList.toggle('active', x.dataset.seq === state.seq));
      saveState(); renderMovableProbe(); renderWye(); renderDelta();
    }));
    // Movable voltmeter probe buttons
    document.querySelectorAll('[data-probe]').forEach((btn) => btn.addEventListener('click', () => {
      state.probePair = btn.dataset.probe;
      const info = getProbeInfo(state.probePair);
      state.wMode = info.isLL ? 'll' : 'ln';
      document.querySelectorAll('[data-wmode]').forEach((x) => x.classList.toggle('active', x.dataset.wmode === state.wMode));
      saveState(); renderMovableProbe();
      showToast(`ย้ายสายวัดไปที่ ${state.probePair} (${info.v.toFixed(1)} V)`);
    }));
    document.getElementById('btnRecordProbeV').addEventListener('click', () => {
      const info = getProbeInfo(state.probePair);
      state.probe6[state.probePair] = Number(info.v.toFixed(1));
      saveState(); renderMovableProbe();
      showToast(`บันทึกค่า ${state.probePair} = ${info.v.toFixed(1)} V ลงตารางแล้ว`);
    });
    document.getElementById('btnRecordT1').addEventListener('click', () => {
      const vRms = state.wMode === 'll' ? state.sysVln * Math.sqrt(3) : state.sysVln;
      state.t1Rows.push({ mode: state.wMode === 'll' ? 'VLL' : 'VLN', seq: state.seq, vRms, vPeak: vRms * Math.SQRT2, T: 1000 / state.sysFreq });
      saveState(); renderT1Table(); showToast('บันทึกค่าลงตารางที่ 1 แล้ว');
    });

    // Wye controls
    ['yRA', 'yRB', 'yRC'].forEach((id, i) => document.getElementById(id).addEventListener('input', (e) => { state.yR[i] = Math.max(1, Number(e.target.value) || 1); saveState(); renderWye(); }));
    document.querySelectorAll('[data-ypreset]').forEach((ch) => ch.addEventListener('click', () => {
      state.yR = ch.dataset.ypreset.split(',').map(Number);
      document.querySelectorAll('[data-ypreset]').forEach((x) => x.classList.toggle('active', x === ch));
      saveState(); renderWye();
    }));
    document.getElementById('btnNeutralToggle').addEventListener('click', () => { state.yNeutral = !state.yNeutral; saveState(); renderWye(); });
    document.getElementById('btnRecordWye').addEventListener('click', () => { const y = calcWye(); state.wyeRows.push({ ...y, nOn: state.yNeutral }); saveState(); renderWye(); showToast('บันทึกผลโหลด Y แล้ว'); });

    // Delta controls
    ['dRAB', 'dRBC', 'dRCA'].forEach((id, i) => document.getElementById(id).addEventListener('input', (e) => { state.dR[i] = Math.max(1, Number(e.target.value) || 1); saveState(); renderDelta(); }));
    document.querySelectorAll('[data-dpreset]').forEach((ch) => ch.addEventListener('click', () => {
      state.dR = ch.dataset.dpreset.split(',').map(Number); state.dFaultAB = false;
      document.querySelectorAll('[data-dpreset]').forEach((x) => x.classList.toggle('active', x === ch));
      saveState(); renderDelta();
    }));
    document.getElementById('btnDeltaFault').addEventListener('click', () => { state.dFaultAB = !state.dFaultAB; saveState(); renderDelta(); });
    document.getElementById('btnRecordDelta').addEventListener('click', () => {
      const d = calcDelta();
      state.deltaRows.push({ ...d, label: state.dFaultAB ? 'เฟส AB ขาด' : `${d.rAB}/${d.rBC}/${d.rCA} Ω` });
      saveState(); renderDelta(); showToast('บันทึกผลโหลด Δ แล้ว');
    });

    document.getElementById('btnCheckQuiz').addEventListener('click', checkQuiz);
    document.getElementById('btnDemoAll').addEventListener('click', () => {
      ['VAN', 'VBN', 'VCN', 'VAB', 'VBC', 'VCA'].forEach((k) => { state.probe6[k] = Number(getProbeInfo(k).v.toFixed(1)); });
      renderMovableProbe();
      state.t1Rows = [
        { mode: 'VLN', seq: 'ABC', vRms: 220, vPeak: 220 * Math.SQRT2, T: 20 },
        { mode: 'VLL', seq: 'ABC', vRms: 381, vPeak: 381 * Math.SQRT2, T: 20 },
      ];
      state.yR = [500, 500, 500]; state.yNeutral = true;
      const y1 = { ...calcWye(), nOn: true };
      state.yR = [200, 500, 1000]; state.yNeutral = true;
      const y2 = { ...calcWye(), nOn: true };
      state.yNeutral = false;
      const y3 = { ...calcWye(), nOn: false };
      state.wyeRows = [y1, y2, y3];
      state.yR = [500, 500, 500]; state.yNeutral = true;
      state.dR = [1444, 1444, 1444]; state.dFaultAB = false;
      const d1 = { ...calcDelta(), label: '1 หลอด/เฟส' };
      state.dFaultAB = true;
      const d2 = { ...calcDelta(), label: 'เฟส AB ขาด' };
      state.deltaRows = [d1, d2];
      state.dFaultAB = false;
      saveState(); renderT1Table(); renderWye(); renderDelta(); showToast('เติมข้อมูลตัวอย่างครบทั้งใบงานที่ 9 แล้ว!');
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = [
        'ตารางที่ 2: โหลด Y', 'RA/RB/RC,Neutral,VA/VB/VC,IA/IB/IC,IN (A),Psum (W)',
        ...state.wyeRows.map((r) => `"${r.rA}/${r.rB}/${r.rC}",${r.nOn ? 'ON' : 'OFF'},"${r.vA.toFixed(0)}/${r.vB.toFixed(0)}/${r.vC.toFixed(0)}","${r.iA.toFixed(2)}/${r.iB.toFixed(2)}/${r.iC.toFixed(2)}",${r.iN.toFixed(2)},${r.pSum.toFixed(0)}`), '',
        'ตารางที่ 3: โหลด Delta', 'โหลด,VLL,IP,IL,P3ph (W)',
        ...state.deltaRows.map((r) => `"${r.label}",${r.vLL.toFixed(0)},"${r.iAB.toFixed(2)}/${r.iBC.toFixed(2)}/${r.iCA.toFixed(2)}","${r.iA.toFixed(2)}/${r.iB.toFixed(2)}/${r.iC.toFixed(2)}",${r.p3.toFixed(0)}`),
      ];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab9-3phase-full.csv'; document.body.appendChild(a); a.click(); a.remove();
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 9 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderT1Table(); renderWye(); renderDelta(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderMovableProbe();
  renderT1Table();
  renderWye();
  renderDelta();
  requestAnimationFrame(animLoop);
})();
