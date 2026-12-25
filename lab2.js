(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab2_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = {
      name: '',
      id: '',
      group: '',
      date: new Date().toISOString().slice(0, 10),
      instructor: '',
      partner: '',
    };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }

    return {
      student: sharedStudent,
      // Exp 2: Series
      seriesMode: 'a',
      sPowerOn: true,
      sNoise: true,
      sV: 12,
      sR1: 500,
      sR2: 1000,
      seriesRows: { a: null, b: null },
      sqIa: '',
      sqIb: '',
      sConclusion: '',
      // Exp 3: Parallel
      pPowerOn: true,
      pV: 12,
      pBranches: [
        { r: 56, on: true },
        { r: 100, on: true },
        { r: 220, on: true },
        { r: 470, on: true },
      ],
      parallelRows: [],
      pq1: '',
      pq2: '',
      pConclusion: '',
      // Exp 4: Combination
      cPowerOn: true,
      cV: 12,
      cR: [100, 220, 500, 1000],
      comboRows: [],
      cq1: '',
      cq2: '',
      cConclusion: '',
    };
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        ...defaultState(),
        ...parsed,
        student: { ...defaultState().student, ...(parsed.student || {}) },
        seriesRows: { a: null, b: null, ...(parsed.seriesRows || {}) },
        pBranches: Array.isArray(parsed.pBranches) ? parsed.pBranches : defaultState().pBranches,
        parallelRows: Array.isArray(parsed.parallelRows) ? parsed.parallelRows : [],
        cR: Array.isArray(parsed.cR) && parsed.cR.length === 4 ? parsed.cR : [100, 220, 500, 1000],
        comboRows: Array.isArray(parsed.comboRows) ? parsed.comboRows : [],
      };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const el = document.getElementById('saveStatus');
      if (el) {
        const span = el.querySelector('span:last-child');
        if (span) span.textContent = 'บันทึกแล้วเมื่อ ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      }
    } catch { /* ignore */ }
    updateProgress();
  }

  function fmtR(ohms) {
    if (ohms >= 1e6) return `${(ohms / 1e6).toFixed(2).replace(/\.00$/, '')} MΩ`;
    if (ohms >= 1e3) return `${(ohms / 1e3).toFixed(2).replace(/\.?0+$/, '')} kΩ`;
    return `${Number(ohms.toFixed(1))} Ω`;
  }

  function pctErr(calc, meas) {
    if (meas === '' || meas === null || !isFinite(Number(meas)) || Number(meas) === 0) return null;
    return (Math.abs(Number(calc) - Number(meas)) / Math.abs(Number(meas))) * 100;
  }

  function noiseFactor(enabled, amp = 0.015) {
    return enabled ? 1 + (Math.random() * 2 - 1) * amp : 1;
  }

  function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // ==================== SERIES ANIMATED DOTS ====================
  const sDots = [];
  let sAnimOffset = 0;
  let lastTs = 0;

  function initSeriesDots() {
    const g = document.getElementById('seriesDots');
    if (!g) return;
    g.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', '4');
      c.setAttribute('fill', '#f59e0b');
      c.setAttribute('stroke', '#fff');
      c.setAttribute('stroke-width', '1.2');
      g.appendChild(c);
      sDots.push(c);
    }
  }

  function animateDots(ts) {
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    const path = document.getElementById('seriesAnimPath');
    if (path && sDots.length) {
      const len = path.getTotalLength();
      const vAct = state.sPowerOn ? state.sV : 0;
      const rt = state.sR1 + state.sR2;
      const iMa = rt > 0 ? (vAct / rt) * 1000 : 0;
      const speed = iMa <= 0.001 ? 0 : Math.min(220, 26 + Math.sqrt(iMa) * 32);
      sAnimOffset = (sAnimOffset + speed * dt) % len;
      sDots.forEach((d, idx) => {
        if (speed === 0) {
          d.setAttribute('opacity', '0');
          return;
        }
        const pt = path.getPointAtLength((sAnimOffset + (idx * len) / sDots.length) % len);
        d.setAttribute('cx', pt.x);
        d.setAttribute('cy', pt.y);
        d.setAttribute('opacity', '0.92');
      });
    }
    requestAnimationFrame(animateDots);
  }

  // ==================== EXP 2: SERIES ====================
  function renderSeries() {
    const vAct = state.sPowerOn ? state.sV : 0;
    const rt = state.sR1 + state.sR2;
    const v1Calc = rt > 0 ? vAct * (state.sR1 / rt) : 0;
    const v2Calc = rt > 0 ? vAct * (state.sR2 / rt) : 0;
    const iMa = rt > 0 ? (vAct / rt) * 1000 : 0;

    document.querySelectorAll('[data-series-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.seriesMode === state.seriesMode);
    });
    const sw = document.getElementById('sPowerSwitch');
    sw.classList.toggle('on', state.sPowerOn);
    document.getElementById('sPowerText').textContent = state.sPowerOn ? 'ON' : 'OFF';
    document.getElementById('sSvgLed').setAttribute('fill', state.sPowerOn ? '#22c55e' : '#ef4444');

    document.getElementById('sSvgVs').textContent = `${state.sV.toFixed(1)} V`;
    document.getElementById('sVBadge').textContent = `${state.sV.toFixed(1)} V`;
    document.getElementById('sVSlider').value = state.sV;
    document.getElementById('sR1Input').value = state.sR1;
    document.getElementById('sR2Input').value = state.sR2;
    document.getElementById('sNoiseChk').checked = state.sNoise;

    document.getElementById('sSvgR1').textContent = fmtR(state.sR1);
    document.getElementById('sSvgR2').textContent = fmtR(state.sR2);
    document.getElementById('sSvgV1').textContent = `${v1Calc.toFixed(2)} V`;
    document.getElementById('sSvgV2').textContent = `${v2Calc.toFixed(2)} V`;
    const iStr = iMa >= 1 ? `${iMa.toFixed(2)} mA` : `${(iMa * 1000).toFixed(1)} µA`;
    document.getElementById('sSvgI').textContent = iStr;

    document.getElementById('sMeterV1').textContent = `${v1Calc.toFixed(2)} V`;
    document.getElementById('sMeterV2').textContent = `${v2Calc.toFixed(2)} V`;
    document.getElementById('sMeterRt').textContent = fmtR(rt);
    document.getElementById('sMeterI').textContent = iStr;

    renderSeriesTable();
  }

  function renderSeriesTable() {
    const tbody = document.getElementById('seriesTableBody');
    const filledCount = (state.seriesRows.a ? 1 : 0) + (state.seriesRows.b ? 1 : 0);
    document.getElementById('statSeries').textContent = `${filledCount} / 2 วงจร`;

    const labels = {
      a: 'วงจร (ก): 500Ω + 1kΩ',
      b: 'วงจร (ข): 100kΩ + 200kΩ',
    };
    tbody.innerHTML = ['a', 'b'].map((k) => {
      const r = state.seriesRows[k];
      if (!r) {
        return `<tr class="empty-row"><td colspan="9">${labels[k]} — ยังไม่มีข้อมูล (กดบันทึกด้านบน)</td></tr>`;
      }
      const e1 = pctErr(r.v1Calc, r.v1Meas);
      const e2 = pctErr(r.v2Calc, r.v2Meas);
      const iStr = r.iMa >= 1 ? `${Number(r.iMa).toFixed(2)} mA` : `${(Number(r.iMa) * 1000).toFixed(1)} µA`;
      return `
        <tr>
          <td style="text-align:left;font-weight:600;">${labels[k]}</td>
          <td style="font-family:var(--font-mono);">${Number(r.vs).toFixed(1)}</td>
          <td style="font-family:var(--font-mono);">${Number(r.v1Calc).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-sk="${k}" data-sf="v1Meas" value="${r.v1Meas}"></td>
          <td style="font-family:var(--font-mono);">${e1 !== null ? `${e1.toFixed(2)}%` : '—'}</td>
          <td style="font-family:var(--font-mono);">${Number(r.v2Calc).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-sk="${k}" data-sf="v2Meas" value="${r.v2Meas}"></td>
          <td style="font-family:var(--font-mono);">${e2 !== null ? `${e2.toFixed(2)}%` : '—'}</td>
          <td style="font-family:var(--font-mono);">${iStr}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('input[data-sk]').forEach((inp) => {
      inp.addEventListener('change', () => {
        state.seriesRows[inp.dataset.sk][inp.dataset.sf] = inp.value;
        saveState();
        renderSeriesTable();
      });
    });
  }

  // ==================== EXP 3: PARALLEL ====================
  function renderParallel() {
    const vAct = state.pPowerOn ? state.pV : 0;
    const sw = document.getElementById('pPowerSwitch');
    sw.classList.toggle('on', state.pPowerOn);
    document.getElementById('pPowerText').textContent = state.pPowerOn ? 'ON' : 'OFF';
    document.getElementById('pSvgLed').setAttribute('fill', state.pPowerOn ? '#22c55e' : '#ef4444');
    document.getElementById('pSvgVs').textContent = `${state.pV.toFixed(1)} V`;
    document.getElementById('pTopV').textContent = `${vAct.toFixed(1)} V`;
    document.getElementById('pVBadge').textContent = `${state.pV.toFixed(1)} V`;
    document.getElementById('pVSlider').value = state.pV;

    let invRt = 0;
    let totalI = 0;
    const xs = [265, 375, 485, 595];
    const g = document.getElementById('parallelBranchesGroup');
    g.innerHTML = state.pBranches.map((b, i) => {
      const x = xs[i];
      const iMa = b.on ? (vAct / b.r) * 1000 : 0;
      if (b.on) {
        invRt += 1 / b.r;
        totalI += iMa;
      }
      const strokeCol = b.on ? '#334155' : '#cbd5e1';
      const fillBox = b.on ? '#dcfce7' : '#f1f5f9';
      const borderBox = b.on ? '#16a34a' : '#94a3b8';
      return `
        <g>
          <line x1="${x}" y1="58" x2="${x}" y2="262" stroke="${strokeCol}" stroke-width="4" ${b.on ? '' : 'stroke-dasharray="6,5"'}/>
          <circle cx="${x}" cy="58" r="4.5" fill="${b.on ? '#0284c7' : '#94a3b8'}"/>
          <circle cx="${x}" cy="262" r="4.5" fill="${b.on ? '#0284c7' : '#94a3b8'}"/>
          <rect x="${x - 36}" y="114" width="72" height="58" rx="8" fill="${fillBox}" stroke="${borderBox}" stroke-width="2.2"/>
          <text x="${x}" y="135" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="700" font-family="JetBrains Mono, monospace">${b.r} Ω</text>
          <text x="${x}" y="156" text-anchor="middle" fill="${b.on ? '#15803d' : '#64748b'}" font-size="10.5" font-weight="700" font-family="JetBrains Mono, monospace">${b.on ? `${iMa.toFixed(1)}mA` : 'OFF'}</text>
          <text x="${x}" y="96" text-anchor="middle" fill="#64748b" font-size="10" font-weight="600">SW${i + 1}: ${b.on ? 'ON' : 'OFF'}</text>
        </g>
      `;
    }).join('');

    const rt = invRt > 0 ? 1 / invRt : Infinity;
    document.getElementById('pSvgIt').textContent = `It = ${totalI.toFixed(1)} mA`;
    document.getElementById('pMeterV').textContent = `${vAct.toFixed(2)} V`;
    document.getElementById('pMeterRt').textContent = isFinite(rt) ? `${rt.toFixed(2)} Ω` : '∞';
    document.getElementById('pMeterIt').textContent = `${totalI.toFixed(1)} mA`;

    // Branch toggles
    const tWrap = document.getElementById('pBranchToggles');
    tWrap.innerHTML = state.pBranches.map((b, i) => `
      <button type="button" class="branch-btn ${b.on ? 'on' : ''}" data-pb-idx="${i}">
        <strong>SW${i + 1} (${b.r} Ω)</strong>
        <span>${b.on ? 'ON' : 'OFF'}</span>
      </button>
    `).join('');
    tWrap.querySelectorAll('[data-pb-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pbIdx);
        state.pBranches[idx].on = !state.pBranches[idx].on;
        saveState();
        renderParallel();
      });
    });

    renderParallelTable();
  }

  function renderParallelTable() {
    const tbody = document.getElementById('parallelTableBody');
    const tfoot = document.getElementById('parallelTableFoot');
    document.getElementById('statParallel').textContent = `${state.parallelRows.length} / 4 สาขา`;

    if (!state.parallelRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">ยังไม่มีข้อมูล — กด <strong>"＋ บันทึกค่าลงตารางที่ 5 (ครบ 4 สาขา)"</strong></td></tr>`;
      tfoot.innerHTML = '';
      return;
    }

    let sumICalc = 0;
    let sumIMeas = 0;
    tbody.innerHTML = state.parallelRows.map((row, idx) => {
      const iCalc = Number(row.iCalc) || 0;
      const iMeas = Number(row.iMeas) || 0;
      sumICalc += iCalc;
      sumIMeas += iMeas;
      const err = pctErr(iCalc, iMeas);
      return `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;">${row.r} Ω</td>
          <td><input type="number" step="any" class="table-input" data-pi="${idx}" data-pf="iMeas" value="${row.iMeas}"></td>
          <td style="font-family:var(--font-mono);">${iCalc.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td><input type="number" step="any" class="table-input" data-pi="${idx}" data-pf="vMeas" value="${row.vMeas}"></td>
          <td style="font-family:var(--font-mono);">${Number(row.vCalc).toFixed(2)}</td>
        </tr>
      `;
    }).join('');

    tfoot.innerHTML = `
      <tr style="background:var(--surface-alt);font-weight:700;">
        <td>รวม I<sub>T</sub></td>
        <td style="font-family:var(--font-mono);">${sumIMeas.toFixed(2)} mA</td>
        <td style="font-family:var(--font-mono);">${sumICalc.toFixed(2)} mA</td>
        <td style="font-family:var(--font-mono);">${pctErr(sumICalc, sumIMeas)?.toFixed(2) ?? '—'}%</td>
        <td colspan="2" style="font-size:12px;color:var(--text-muted);">แรงดันเท่ากันทุกสาขา</td>
      </tr>
    `;

    tbody.querySelectorAll('input[data-pi]').forEach((inp) => {
      inp.addEventListener('change', () => {
        state.parallelRows[Number(inp.dataset.pi)][inp.dataset.pf] = inp.value;
        saveState();
        renderParallelTable();
      });
    });
  }

  // ==================== EXP 4: COMBINATION ====================
  function calcCombo() {
    const [r1, r2, r3, r4] = state.cR.map((n) => Math.max(1, Number(n) || 1));
    const vAct = state.cPowerOn ? state.cV : 0;
    const rPar = 1 / (1 / r2 + 1 / r3 + 1 / r4);
    const rt = r1 + rPar;
    const iT = (vAct / rt) * 1000; // mA
    const v1 = vAct * (r1 / rt);
    const vPar = vAct * (rPar / rt);
    return {
      vAct, r1, r2, r3, r4, rPar, rt, iT, v1, vPar,
      items: [
        { label: `R1 = ${r1} Ω (อนุกรม)`, r: r1, iCalc: iT, vCalc: v1 },
        { label: `R2 = ${r2} Ω (ขนาน)`, r: r2, iCalc: (vPar / r2) * 1000, vCalc: vPar },
        { label: `R3 = ${r3} Ω (ขนาน)`, r: r3, iCalc: (vPar / r3) * 1000, vCalc: vPar },
        { label: `R4 = ${r4} Ω (ขนาน)`, r: r4, iCalc: (vPar / r4) * 1000, vCalc: vPar },
      ],
    };
  }

  function renderCombo() {
    const c = calcCombo();
    const sw = document.getElementById('cPowerSwitch');
    sw.classList.toggle('on', state.cPowerOn);
    document.getElementById('cPowerText').textContent = state.cPowerOn ? 'ON' : 'OFF';
    document.getElementById('cSvgLed').setAttribute('fill', state.cPowerOn ? '#22c55e' : '#ef4444');
    document.getElementById('cSvgVs').textContent = `${state.cV.toFixed(1)} V`;
    document.getElementById('cVBadge').textContent = `${state.cV.toFixed(1)} V`;
    document.getElementById('cVSlider').value = state.cV;
    document.getElementById('cSvgR1').textContent = `${c.r1} Ω`;
    document.getElementById('cSvgR1VI').textContent = `${c.v1.toFixed(2)}V | ${c.iT.toFixed(1)}mA`;

    document.getElementById('cMeterV1').textContent = `${c.v1.toFixed(2)} V`;
    document.getElementById('cMeterVp').textContent = `${c.vPar.toFixed(2)} V`;
    document.getElementById('cMeterRt').textContent = `${c.rt.toFixed(1)} Ω`;
    document.getElementById('cMeterIt').textContent = `${c.iT.toFixed(1)} mA`;

    const xs = [375, 485, 595];
    const g = document.getElementById('comboBranchesGroup');
    g.innerHTML = [c.items[1], c.items[2], c.items[3]].map((item, i) => {
      const x = xs[i];
      return `
        <g>
          <line x1="${x}" y1="60" x2="${x}" y2="262" stroke="#334155" stroke-width="4"/>
          <circle cx="${x}" cy="60" r="4.5" fill="#0284c7"/>
          <circle cx="${x}" cy="262" r="4.5" fill="#0284c7"/>
          <rect x="${x - 40}" y="122" width="80" height="62" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.2"/>
          <text x="${x}" y="143" text-anchor="middle" fill="#0c4a6e" font-size="11.5" font-weight="700" font-family="JetBrains Mono, monospace">${item.r} Ω</text>
          <text x="${x}" y="160" text-anchor="middle" fill="#0369a1" font-size="10.5" font-weight="700" font-family="JetBrains Mono, monospace">${item.iCalc.toFixed(1)} mA</text>
          <text x="${x}" y="175" text-anchor="middle" fill="#475569" font-size="10" font-family="JetBrains Mono, monospace">${item.vCalc.toFixed(2)} V</text>
        </g>
      `;
    }).join('');

    renderComboTable();
  }

  function renderComboTable() {
    const tbody = document.getElementById('comboTableBody');
    const tfoot = document.getElementById('comboTableFoot');
    document.getElementById('statCombo').textContent = `${state.comboRows.length} / 4 ตัว`;
    if (!state.comboRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">ยังไม่มีข้อมูล — กด <strong>"＋ บันทึกค่าลงตารางที่ 6 (ครบ 4 ตัว)"</strong></td></tr>`;
      tfoot.innerHTML = '';
      return;
    }

    tbody.innerHTML = state.comboRows.map((row, idx) => {
      const err = pctErr(row.iCalc, row.iMeas);
      return `
        <tr>
          <td style="text-align:left;font-weight:600;">${row.label}</td>
          <td style="font-family:var(--font-mono);">${Number(row.iCalc).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-ci="${idx}" data-cf="iMeas" value="${row.iMeas}"></td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td style="font-family:var(--font-mono);">${Number(row.vCalc).toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-ci="${idx}" data-cf="vMeas" value="${row.vMeas}"></td>
        </tr>
      `;
    }).join('');

    const parSumCalc = state.comboRows.slice(1).reduce((s, r) => s + Number(r.iCalc || 0), 0);
    const parSumMeas = state.comboRows.slice(1).reduce((s, r) => s + Number(r.iMeas || 0), 0);
    tfoot.innerHTML = `
      <tr style="background:var(--surface-alt);font-weight:700;">
        <td>ตรวจกฎ KCL (I<sub>2</sub>+I<sub>3</sub>+I<sub>4</sub>)</td>
        <td style="font-family:var(--font-mono);">${parSumCalc.toFixed(2)} mA</td>
        <td style="font-family:var(--font-mono);">${parSumMeas.toFixed(2)} mA</td>
        <td style="font-family:var(--font-mono);">${pctErr(parSumCalc, parSumMeas)?.toFixed(2) ?? '—'}%</td>
        <td colspan="2" style="font-size:12px;color:var(--text-muted);">ควรใกล้เคียงกับ I<sub>1</sub> (${Number(state.comboRows[0]?.iCalc || 0).toFixed(2)} mA)</td>
      </tr>
    `;

    tbody.querySelectorAll('input[data-ci]').forEach((inp) => {
      inp.addEventListener('change', () => {
        state.comboRows[Number(inp.dataset.ci)][inp.dataset.cf] = inp.value;
        saveState();
        renderComboTable();
      });
    });
  }

  // ==================== CHECKERS & PROGRESS ====================
  function checkSeriesI() {
    const fb = document.getElementById('fb-seriesI');
    const a = Number(state.sqIa);
    const b = Number(state.sqIb);
    if (state.sqIa === '' || state.sqIb === '') {
      fb.textContent = 'กรุณากรอกทั้งค่า I(ก) และ I(ข)';
      fb.className = 'quiz-feedback err';
      return;
    }
    const okA = Math.abs(a - 8) < 0.2;
    const okB = Math.abs(b - 0.04) < 0.005;
    if (okA && okB) {
      fb.textContent = '✓ ถูกต้อง! I(ก) = 12/1500 = 8.00 mA และ I(ข) = 12/300000 = 0.04 mA (40 µA)';
      fb.className = 'quiz-feedback ok';
    } else {
      fb.textContent = `✗ ตรวจสอบอีกครั้ง: I(ก) = 12V / 1,500Ω (= 8 mA), I(ข) = 12V / 300,000Ω (= 0.04 mA)`;
      fb.className = 'quiz-feedback err';
    }
  }

  function checkParallelI() {
    const fb = document.getElementById('fb-parallelI');
    const val = Number(state.pq2);
    const exact = (12 / 56 + 12 / 100 + 12 / 220 + 12 / 470) * 1000; // 414.36 mA
    if (state.pq2 === '') {
      fb.textContent = '';
    } else if (Math.abs(val - exact) <= 4) {
      fb.textContent = `✓ ถูกต้อง! I_T = 214.29 + 120.00 + 54.55 + 25.53 = ${exact.toFixed(2)} mA`;
      fb.className = 'quiz-feedback ok';
    } else {
      fb.textContent = `✗ ยังไม่ถูกต้อง — ใช้สูตร I_T = V/56 + V/100 + V/220 + V/470 ที่ V = 12 V (หน่วย mA)`;
      fb.className = 'quiz-feedback err';
    }
  }

  function checkComboI() {
    const fb = document.getElementById('fb-comboI');
    const val = Number(state.cq2);
    const rPar = 1 / (1 / 220 + 1 / 500 + 1 / 1000);
    const exact = (24 / (100 + rPar)) * 1000; // 103.21 mA
    if (state.cq2 === '') {
      fb.textContent = '';
    } else if (Math.abs(val - exact) <= 2) {
      fb.textContent = `✓ ถูกต้อง! R_T = 100 + ${rPar.toFixed(2)} = ${(100 + rPar).toFixed(2)} Ω → I_T = 24 / R_T = ${exact.toFixed(2)} mA`;
      fb.className = 'quiz-feedback ok';
    } else {
      fb.textContent = `✗ ยังไม่ถูกต้อง — ยุบกลุ่มขนาน (220‖500‖1000) แล้วบวก 100 Ω จากนั้นคำนวณ I_T = 24 / R_T`;
      fb.className = 'quiz-feedback err';
    }
  }

  function updateProgress() {
    let score = 0;
    const stuDone = state.student.name.trim() && state.student.id.trim();
    if (stuDone) score += 10;
    document.getElementById('dot-student').classList.toggle('done', Boolean(stuDone));

    const sDone = (state.seriesRows.a ? 1 : 0) + (state.seriesRows.b ? 1 : 0);
    score += Math.round((sDone / 2) * 30);
    document.getElementById('dot-series').classList.toggle('done', sDone === 2);

    const pDone = state.parallelRows.length >= 4 ? 1 : 0;
    score += pDone * 30;
    document.getElementById('dot-parallel').classList.toggle('done', Boolean(pDone));

    const cDone = state.comboRows.length >= 4 ? 1 : 0;
    score += cDone * 30;
    document.getElementById('dot-combo').classList.toggle('done', Boolean(cDone));

    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  // ==================== HELPERS: RECORD & DEMO ====================
  function recordSeriesMode(mode, vs, r1, r2) {
    const rt = r1 + r2;
    const v1Calc = vs * (r1 / rt);
    const v2Calc = vs * (r2 / rt);
    const iMa = (vs / rt) * 1000;
    state.seriesRows[mode] = {
      vs,
      v1Calc: Number(v1Calc.toFixed(2)),
      v1Meas: Number((v1Calc * noiseFactor(state.sNoise)).toFixed(2)),
      v2Calc: Number(v2Calc.toFixed(2)),
      v2Meas: Number((v2Calc * noiseFactor(state.sNoise)).toFixed(2)),
      iMa: Number(iMa.toFixed(4)),
    };
  }

  function recordParallelSnapshot() {
    const vAct = state.pPowerOn ? state.pV : 0;
    state.parallelRows = state.pBranches.map((b) => {
      const iCalc = b.on ? (vAct / b.r) * 1000 : 0;
      const vCalc = b.on ? vAct : 0;
      return {
        r: b.r,
        iCalc: Number(iCalc.toFixed(2)),
        iMeas: Number((iCalc * noiseFactor(true, 0.015)).toFixed(2)),
        vCalc: Number(vCalc.toFixed(2)),
        vMeas: Number((vCalc * noiseFactor(true, 0.008)).toFixed(2)),
      };
    });
  }

  function recordComboSnapshot() {
    const c = calcCombo();
    state.comboRows = c.items.map((item) => ({
      label: item.label,
      iCalc: Number(item.iCalc.toFixed(2)),
      iMeas: Number((item.iCalc * noiseFactor(true, 0.015)).toFixed(2)),
      vCalc: Number(item.vCalc.toFixed(2)),
      vMeas: Number((item.vCalc * noiseFactor(true, 0.01)).toFixed(2)),
    }));
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const key = el.dataset.save;
      if (key.startsWith('student.')) el.value = state.student[key.split('.')[1]] || '';
      else el.value = state[key] ?? '';
    });
  }

  function syncAll() {
    renderSeries();
    renderParallel();
    renderCombo();
    updateProgress();
  }

  function downloadFile(name, text, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ==================== EVENTS ====================
  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });
    document.querySelectorAll('#sectionNav a').forEach((link) => {
      link.addEventListener('click', () => {
        document.querySelectorAll('#sectionNav a').forEach((a) => a.classList.remove('active'));
        link.classList.add('active');
        document.getElementById('sidebar').classList.remove('open');
      });
    });

    // Series events
    document.querySelectorAll('[data-series-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.seriesMode = btn.dataset.seriesMode;
        if (state.seriesMode === 'a') { state.sR1 = 500; state.sR2 = 1000; }
        else { state.sR1 = 100000; state.sR2 = 200000; }
        saveState();
        renderSeries();
      });
    });
    document.getElementById('sPowerSwitch').addEventListener('click', () => {
      state.sPowerOn = !state.sPowerOn;
      saveState(); renderSeries();
    });
    document.getElementById('sVSlider').addEventListener('input', (e) => {
      state.sV = Number(e.target.value);
      saveState(); renderSeries();
    });
    document.querySelectorAll('[data-sv]').forEach((b) => {
      b.addEventListener('click', () => {
        state.sV = Number(b.dataset.sv);
        saveState(); renderSeries();
      });
    });
    document.getElementById('sR1Input').addEventListener('change', (e) => {
      state.sR1 = Math.max(1, Number(e.target.value) || 1);
      saveState(); renderSeries();
    });
    document.getElementById('sR2Input').addEventListener('change', (e) => {
      state.sR2 = Math.max(1, Number(e.target.value) || 1);
      saveState(); renderSeries();
    });
    document.getElementById('sNoiseChk').addEventListener('change', (e) => {
      state.sNoise = e.target.checked;
      saveState();
    });
    document.getElementById('btnRecordSeries').addEventListener('click', () => {
      recordSeriesMode(state.seriesMode, state.sPowerOn ? state.sV : 0, state.sR1, state.sR2);
      saveState(); renderSeriesTable();
      showToast(`บันทึกผลการทดลองวงจร (${state.seriesMode === 'a' ? 'ก' : 'ข'}) แล้ว`);
    });
    document.getElementById('btnSimBothSeries').addEventListener('click', () => {
      recordSeriesMode('a', 12, 500, 1000);
      recordSeriesMode('b', 12, 100000, 200000);
      saveState(); renderSeriesTable();
      showToast('จำลองครบทั้งวงจร (ก) และ (ข) ที่ 12 V แล้ว');
    });

    // Parallel events
    document.getElementById('pPowerSwitch').addEventListener('click', () => {
      state.pPowerOn = !state.pPowerOn;
      saveState(); renderParallel();
    });
    document.getElementById('pVSlider').addEventListener('input', (e) => {
      state.pV = Number(e.target.value);
      saveState(); renderParallel();
    });
    document.getElementById('btnRecordParallel').addEventListener('click', () => {
      recordParallelSnapshot();
      saveState(); renderParallelTable();
      showToast('บันทึกผลการทดลองวงจรขนานครบ 4 สาขาแล้ว');
    });

    // Combo events
    document.getElementById('cPowerSwitch').addEventListener('click', () => {
      state.cPowerOn = !state.cPowerOn;
      saveState(); renderCombo();
    });
    document.getElementById('cVSlider').addEventListener('input', (e) => {
      state.cV = Number(e.target.value);
      saveState(); renderCombo();
    });
    document.getElementById('btnCombo12').addEventListener('click', () => {
      state.cV = 12; saveState(); renderCombo();
    });
    document.getElementById('btnCombo24').addEventListener('click', () => {
      state.cV = 24; saveState(); renderCombo();
    });
    ['cR1', 'cR2', 'cR3', 'cR4'].forEach((id, idx) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state.cR[idx] = Math.max(1, Number(e.target.value) || 1);
        saveState(); renderCombo();
      });
    });
    document.getElementById('btnRecordCombo').addEventListener('click', () => {
      recordComboSnapshot();
      saveState(); renderComboTable();
      showToast('บันทึกผลการทดลองวงจรผสมครบ 4 ตัวแล้ว');
    });

    // Quiz checks
    document.getElementById('btnCheckSeriesI').addEventListener('click', checkSeriesI);
    document.getElementById('btnCheckParallelI').addEventListener('click', checkParallelI);
    document.getElementById('btnCheckComboI').addEventListener('click', checkComboI);

    // Demo all
    document.getElementById('btnDemoAll').addEventListener('click', () => {
      recordSeriesMode('a', 12, 500, 1000);
      recordSeriesMode('b', 12, 100000, 200000);
      state.pPowerOn = true; state.pV = 12;
      state.pBranches.forEach((b) => { b.on = true; });
      recordParallelSnapshot();
      state.cPowerOn = true; state.cV = 12; state.cR = [100, 220, 500, 1000];
      recordComboSnapshot();
      saveState(); syncAll();
      showToast('เติมข้อมูลตัวอย่างครบทั้ง 3 การทดลองแล้ว!');
    });

    // Generic auto-save
    document.querySelectorAll('[data-save]').forEach((el) => {
      el.addEventListener(el.type === 'date' ? 'change' : 'input', () => {
        const key = el.dataset.save;
        if (key.startsWith('student.')) state.student[key.split('.')[1]] = el.value;
        else state[key] = el.value;
        saveState();
      });
    });

    // Topbar export/print/reset
    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = [
        'ตารางที่ 4: วงจรอนุกรม',
        'วงจร,Vs (V),VR1 คำนวณ,VR1 วัดได้,VR2 คำนวณ,VR2 วัดได้,I (mA)',
        ...['a', 'b'].filter((k) => state.seriesRows[k]).map((k) => {
          const r = state.seriesRows[k];
          return `${k},${r.vs},${r.v1Calc},${r.v1Meas},${r.v2Calc},${r.v2Meas},${r.iMa}`;
        }),
        '',
        'ตารางที่ 5: วงจรขนาน',
        'R (ohm),I วัดได้ (mA),I คำนวณ (mA),V วัดได้ (V),V คำนวณ (V)',
        ...state.parallelRows.map((r) => `${r.r},${r.iMeas},${r.iCalc},${r.vMeas},${r.vCalc}`),
        '',
        'ตารางที่ 6: วงจรผสม',
        'รายการ,I คำนวณ (mA),I วัดได้ (mA),V คำนวณ (V),V วัดได้ (V)',
        ...state.comboRows.map((r) => `"${r.label}",${r.iCalc},${r.iMeas},${r.vCalc},${r.vMeas}`),
      ];
      downloadFile('lab2-series-parallel-combo.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnExportJson').addEventListener('click', () => {
      downloadFile('lab2-worksheet-backup.json', JSON.stringify(state, null, 2), 'application/json');
      showToast('ส่งออกไฟล์ JSON เรียบร้อยแล้ว');
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 2 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState();
      syncFormFields();
      syncAll();
      showToast('รีเซ็ตใบงานที่ 2 เรียบร้อยแล้ว');
    });
  }

  initSeriesDots();
  syncFormFields();
  bindEvents();
  syncAll();
  requestAnimationFrame(animateDots);
})();
