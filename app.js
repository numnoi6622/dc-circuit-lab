(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab1_v1';

  // ==================== COLOR CODE DATA ====================
  const COLORS = [
    { id: 'black',  th: 'ดำ',    en: 'Black',  hex: '#1e293b', digit: 0,    mult: 1,        multLabel: '×1',      tol: null },
    { id: 'brown',  th: 'น้ำตาล', en: 'Brown',  hex: '#78350f', digit: 1,    mult: 10,       multLabel: '×10',     tol: 1 },
    { id: 'red',    th: 'แดง',   en: 'Red',    hex: '#dc2626', digit: 2,    mult: 100,      multLabel: '×100',    tol: 2 },
    { id: 'orange', th: 'ส้ม',   en: 'Orange', hex: '#ea580c', digit: 3,    mult: 1000,     multLabel: '×1k',     tol: null },
    { id: 'yellow', th: 'เหลือง', en: 'Yellow', hex: '#eab308', digit: 4,    mult: 10000,    multLabel: '×10k',    tol: null },
    { id: 'green',  th: 'เขียว',  en: 'Green',  hex: '#16a34a', digit: 5,    mult: 100000,   multLabel: '×100k',   tol: 0.5 },
    { id: 'blue',   th: 'น้ำเงิน', en: 'Blue',   hex: '#2563eb', digit: 6,    mult: 1000000,  multLabel: '×1M',     tol: 0.25 },
    { id: 'violet', th: 'ม่วง',   en: 'Violet', hex: '#7c3aed', digit: 7,    mult: 10000000, multLabel: '×10M',    tol: 0.1 },
    { id: 'gray',   th: 'เทา',   en: 'Gray',   hex: '#64748b', digit: 8,    mult: 100000000,multLabel: '×100M',   tol: 0.05 },
    { id: 'white',  th: 'ขาว',   en: 'White',  hex: '#f8fafc', digit: 9,    mult: 1000000000,multLabel:'×1G',     tol: null },
    { id: 'gold',   th: 'ทอง',   en: 'Gold',   hex: '#d4a017', digit: null, mult: 0.1,      multLabel: '×0.1',    tol: 5 },
    { id: 'silver', th: 'เงิน',   en: 'Silver', hex: '#cbd5e1', digit: null, mult: 0.01,     multLabel: '×0.01',   tol: 10 },
  ];

  const colorById = (id) => COLORS.find((c) => c.id === id) || COLORS[0];
  const digitColors = COLORS.filter((c) => c.digit !== null);
  const firstDigitColors = digitColors.filter((c) => c.digit > 0);
  const multColors = COLORS;
  const tolColors = COLORS.filter((c) => c.tol !== null);

  // ==================== DEFAULT STATE ====================
  const defaultState = () => ({
    bandCount: 4,
    bands: ['brown', 'black', 'black', 'red', 'gold'], // 4-band uses [0,1,3,4]; 5-band uses [0,1,2,3,4]
    voltage: 5,
    wattage: 0.25,
    powerOn: true,
    useNoise: true,
    rToleranceRatio: 0.012, // deterministic simulated deviation factor
    meterNoiseRatio: 0.004,
    student: {
      name: '',
      id: '',
      group: '',
      date: new Date().toISOString().slice(0, 10),
      instructor: '',
      partner: '',
    },
    colorRows: [],
    ohmRows: [],
    varRRows: [],
    powerRows: [],
    conclusion: '',
    q1: '',
    q2: '',
    q3: '',
    q4: '',
    q5: '',
  });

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
        colorRows: Array.isArray(parsed.colorRows) ? parsed.colorRows : [],
        ohmRows: Array.isArray(parsed.ohmRows) ? parsed.ohmRows : [],
        varRRows: Array.isArray(parsed.varRRows) ? parsed.varRRows : [],
        powerRows: Array.isArray(parsed.powerRows) ? parsed.powerRows : [],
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
    } catch {
      // ignore storage errors
    }
    updateProgress();
  }

  // ==================== HELPERS ====================
  function formatResistance(ohms) {
    if (!isFinite(ohms) || ohms < 0) return '—';
    if (ohms >= 1e6) return `${trimNum(ohms / 1e6, 2)} MΩ`;
    if (ohms >= 1e3) return `${trimNum(ohms / 1e3, 2)} kΩ`;
    return `${trimNum(ohms, ohms < 10 ? 2 : 1)} Ω`;
  }

  function formatPlainOhm(ohms) {
    if (!isFinite(ohms)) return '—';
    return ohms >= 100
      ? Math.round(ohms).toLocaleString('en-US')
      : Number(ohms.toFixed(2)).toLocaleString('en-US');
  }

  function trimNum(n, digits = 2) {
    return parseFloat(n.toFixed(digits)).toString();
  }

  function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function getActiveBands() {
    if (state.bandCount === 4) {
      return [
        colorById(state.bands[0]),
        colorById(state.bands[1]),
        colorById(state.bands[3]),
        colorById(state.bands[4]),
      ];
    }
    return state.bands.map(colorById);
  }

  function calcResistor() {
    const active = getActiveBands();
    let nominal = 0;
    let tol = 5;
    if (state.bandCount === 4) {
      nominal = (active[0].digit * 10 + active[1].digit) * active[2].mult;
      tol = active[3].tol ?? 5;
    } else {
      nominal = (active[0].digit * 100 + active[1].digit * 10 + active[2].digit) * active[3].mult;
      tol = active[4].tol ?? 1;
    }
    const min = nominal * (1 - tol / 100);
    const max = nominal * (1 + tol / 100);
    const actual = state.useNoise
      ? nominal * (1 + state.rToleranceRatio * (tol / 5))
      : nominal;
    const clampedActual = Math.max(min, Math.min(max, actual));
    return { nominal, tol, min, max, actual: clampedActual, active };
  }

  function setResistanceFromValue(value) {
    const v = Number(value);
    if (!isFinite(v) || v <= 0) return;

    const sigDigits = state.bandCount === 4 ? 2 : 3;
    const exp = Math.floor(Math.log10(v)) - (sigDigits - 1);
    let mantissa = Math.round(v / Math.pow(10, exp));
    let actualExp = exp;

    const maxMantissa = Math.pow(10, sigDigits) - 1;
    if (mantissa > maxMantissa) {
      mantissa = Math.pow(10, sigDigits - 1);
      actualExp += 1;
    }
    if (mantissa < Math.pow(10, sigDigits - 1)) {
      mantissa = Math.pow(10, sigDigits - 1);
    }

    const multVal = Math.pow(10, actualExp);
    const multObj =
      multColors.find((c) => Math.abs(c.mult - multVal) / multVal < 0.01) ||
      multColors.reduce((best, cur) =>
        Math.abs(Math.log10(cur.mult) - Math.log10(multVal)) <
        Math.abs(Math.log10(best.mult) - Math.log10(multVal))
          ? cur
          : best
      );

    const digitsStr = String(mantissa).padStart(sigDigits, '0');
    state.bands[0] = (digitColors.find((c) => c.digit === Number(digitsStr[0])) || firstDigitColors[0]).id;
    state.bands[1] = (digitColors.find((c) => c.digit === Number(digitsStr[1])) || digitColors[0]).id;
    if (state.bandCount === 5) {
      state.bands[2] = (digitColors.find((c) => c.digit === Number(digitsStr[2])) || digitColors[0]).id;
    }
    state.bands[3] = multObj.id;

    resampleToleranceFactor(true);
    syncAll();
    saveState();
  }

  function resampleToleranceFactor(silent = false) {
    // Random value within roughly ±0.85 * tolerance
    state.rToleranceRatio = (Math.random() * 2 - 1) * 0.042;
    state.meterNoiseRatio = (Math.random() * 2 - 1) * 0.008;
    if (!silent) {
      syncAll();
      saveState();
      showToast('สุ่มค่าความต้านทานจริงภายในช่วง Tolerance แล้ว');
    }
  }

  // ==================== REFERENCE TABLE ====================
  function renderColorRefTable() {
    const tbody = document.getElementById('colorRefBody');
    if (!tbody) return;
    tbody.innerHTML = COLORS.map((c) => `
      <tr>
        <td style="text-align:left;">
          <span style="display:inline-flex;align-items:center;gap:7px;">
            <span class="color-chip" style="background:${c.hex};"></span>
            <strong>${c.th}</strong> <span style="color:#64748b;">(${c.en})</span>
          </span>
        </td>
        <td>${c.digit !== null ? c.digit : '—'}</td>
        <td>${c.digit !== null ? c.digit : '—'}</td>
        <td>${c.digit !== null ? c.digit : '—'}</td>
        <td><code>${c.multLabel}</code></td>
        <td>${c.tol !== null ? `±${c.tol}%` : '—'}</td>
      </tr>
    `).join('');
  }

  // ==================== RESISTOR SIMULATOR RENDER ====================
  function renderResistorPickers() {
    const wrap = document.getElementById('bandPickers');
    if (!wrap) return;

    const defs = state.bandCount === 4
      ? [
          { idx: 0, title: 'แถบที่ 1', sub: 'หลักสิบ', list: firstDigitColors, fmt: (c) => c.digit },
          { idx: 1, title: 'แถบที่ 2', sub: 'หลักหน่วย', list: digitColors, fmt: (c) => c.digit },
          { idx: 3, title: 'แถบที่ 3', sub: 'ตัวคูณ', list: multColors, fmt: (c) => c.multLabel },
          { idx: 4, title: 'แถบที่ 4', sub: 'ความคลาดเคลื่อน', list: tolColors, fmt: (c) => `±${c.tol}%` },
        ]
      : [
          { idx: 0, title: 'แถบที่ 1', sub: 'หลักร้อย', list: firstDigitColors, fmt: (c) => c.digit },
          { idx: 1, title: 'แถบที่ 2', sub: 'หลักสิบ', list: digitColors, fmt: (c) => c.digit },
          { idx: 2, title: 'แถบที่ 3', sub: 'หลักหน่วย', list: digitColors, fmt: (c) => c.digit },
          { idx: 3, title: 'แถบที่ 4', sub: 'ตัวคูณ', list: multColors, fmt: (c) => c.multLabel },
          { idx: 4, title: 'แถบที่ 5', sub: 'ความคลาดเคลื่อน', list: tolColors, fmt: (c) => `±${c.tol}%` },
        ];

    wrap.innerHTML = defs.map((col) => `
      <div class="band-col">
        <div class="band-col-title">${col.title} <span>${col.sub}</span></div>
        <div class="swatch-list">
          ${col.list.map((c) => `
            <button type="button" class="swatch-btn ${state.bands[col.idx] === c.id ? 'selected' : ''}"
              data-band-idx="${col.idx}" data-color-id="${c.id}">
              <span class="swatch-left">
                <span class="color-chip" style="background:${c.hex};"></span>
                <span>${c.th}</span>
              </span>
              <span class="swatch-val">${col.fmt(c)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `).join('');

    wrap.querySelectorAll('.swatch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.bandIdx);
        state.bands[idx] = btn.dataset.colorId;
        resampleToleranceFactor(true);
        syncAll();
        saveState();
      });
    });
  }

  function renderResistorSvg() {
    const info = calcResistor();
    const body = document.getElementById('resistorBody');
    const bandsGroup = document.getElementById('svgBandsGroup');
    const labelsGroup = document.getElementById('svgBandLabels');
    if (!body || !bandsGroup || !labelsGroup) return;

    body.setAttribute('fill', state.bandCount === 5 ? 'url(#bodyGrad5)' : 'url(#bodyGrad4)');

    const xs = state.bandCount === 4 ? [205, 260, 315, 425] : [188, 236, 284, 334, 430];
    const lbls = state.bandCount === 4
      ? ['หลักที่ 1', 'หลักที่ 2', 'ตัวคูณ', 'Tolerance']
      : ['หลักที่ 1', 'หลักที่ 2', 'หลักที่ 3', 'ตัวคูณ', 'Tolerance'];

    bandsGroup.innerHTML = info.active.map((c, i) => `
      <rect x="${xs[i]}" y="36" width="24" height="88" fill="${c.hex}"
        stroke="rgba(0,0,0,0.18)" stroke-width="0.8"/>
      <rect x="${xs[i]}" y="44" width="24" height="10" fill="rgba(255,255,255,0.25)"/>
    `).join('');

    labelsGroup.innerHTML = info.active.map((c, i) => `
      <text x="${xs[i] + 12}" y="148">${lbls[i]}</text>
    `).join('');

    document.getElementById('resNominalDisplay').textContent = `${formatResistance(info.nominal)} ±${info.tol}%`;
    document.getElementById('resRangeDisplay').textContent =
      `ช่วงค่าที่ยอมรับได้: ${formatPlainOhm(info.min)} Ω – ${formatPlainOhm(info.max)} Ω`;
    document.getElementById('resActualDisplay').textContent = `${formatPlainOhm(info.actual)} Ω`;
    document.getElementById('bandSummaryText').textContent =
      `แถบสี: ${info.active.map((c) => c.th).join(' • ')}`;

    // Sync direct input & preset chips
    const directInput = document.getElementById('directRInput');
    if (directInput && document.activeElement !== directInput) {
      directInput.value = Number(info.nominal.toFixed(2));
    }
    document.querySelectorAll('.chip[data-preset-r]').forEach((chip) => {
      const target = Number(chip.dataset.presetR);
      chip.classList.toggle('active', Math.abs(target - info.nominal) / Math.max(target, 1) < 0.005);
    });
  }

  // ==================== CIRCUIT SIMULATOR ====================
  let dotAnimOffset = 0;
  let lastFrameTs = 0;
  const DOT_COUNT = 18;
  const currentDots = [];

  function initCurrentDots() {
    const group = document.getElementById('currentDotsGroup');
    if (!group) return;
    group.innerHTML = '';
    currentDots.length = 0;
    for (let i = 0; i < DOT_COUNT; i++) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', '4.2');
      c.setAttribute('fill', '#f59e0b');
      c.setAttribute('stroke', '#ffffff');
      c.setAttribute('stroke-width', '1.2');
      group.appendChild(c);
      currentDots.push(c);
    }
  }

  function animateCurrentDots(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = (ts - lastFrameTs) / 1000;
    lastFrameTs = ts;

    const path = document.getElementById('currentAnimPath');
    if (path && currentDots.length) {
      const totalLen = path.getTotalLength();
      const res = calcResistor();
      const vActive = state.powerOn ? state.voltage : 0;
      const iAmps = res.actual > 0 ? vActive / res.actual : 0;
      const iMa = iAmps * 1000;

      // Map current visually so both small (0.5mA) and large (50mA+) currents are clearly visible
      const speed = iMa <= 0.01 ? 0 : Math.min(240, 22 + Math.sqrt(iMa) * 28);
      dotAnimOffset = (dotAnimOffset + speed * dt) % totalLen;

      currentDots.forEach((dot, idx) => {
        if (speed === 0) {
          dot.setAttribute('opacity', '0');
          return;
        }
        const dist = (dotAnimOffset + (idx * totalLen) / DOT_COUNT) % totalLen;
        const pt = path.getPointAtLength(dist);
        dot.setAttribute('cx', pt.x);
        dot.setAttribute('cy', pt.y);
        dot.setAttribute('opacity', '0.92');
      });
    }
    requestAnimationFrame(animateCurrentDots);
  }

  function renderCircuit() {
    const info = calcResistor();
    const vSource = state.voltage;
    const vActive = state.powerOn ? vSource : 0;
    const iCalcA = info.nominal > 0 ? vActive / info.nominal : 0;
    const iTrueA = info.actual > 0 ? vActive / info.actual : 0;
    const iMeasA = state.useNoise ? iTrueA * (1 + state.meterNoiseRatio) : iTrueA;
    const powerW = vActive * iMeasA;
    const powerPct = (powerW / state.wattage) * 100;
    const isOverload = powerW > state.wattage;

    const iCalcMa = iCalcA * 1000;
    const iMeasMa = iMeasA * 1000;
    const powerMw = powerW * 1000;

    // Power switch visual
    const sw = document.getElementById('btnPowerSwitch');
    sw.classList.toggle('on', state.powerOn);
    sw.setAttribute('aria-pressed', String(state.powerOn));
    document.getElementById('powerSwitchText').textContent = state.powerOn ? 'ON' : 'OFF';
    document.getElementById('svgPowerLed').setAttribute('fill', state.powerOn ? '#22c55e' : '#ef4444');

    // SVG texts
    document.getElementById('svgVoltSourceText').textContent = `${vSource.toFixed(1)} V`;
    document.getElementById('svgVoltmeterText').textContent = `${vActive.toFixed(2)}V`;
    document.getElementById('svgAmmeterText').textContent =
      iMeasMa >= 1000 ? `${(iMeasMa / 1000).toFixed(2)}A` : `${iMeasMa.toFixed(iMeasMa < 10 ? 2 : 1)}mA`;
    document.getElementById('svgResistorLabel').textContent = `R = ${formatResistance(info.nominal)}`;
    document.getElementById('svgPowerLabel').textContent =
      powerMw >= 1000 ? `P = ${(powerMw / 1000).toFixed(2)} W` : `P = ${powerMw.toFixed(1)} mW`;

    // Mini resistor color bands inside circuit SVG
    const miniBody = document.getElementById('svgCircuitResistorBody');
    miniBody.setAttribute('fill', state.bandCount === 5 ? '#569be6' : '#e7c694');
    miniBody.setAttribute('stroke', state.bandCount === 5 ? '#1e4b82' : '#9e743c');
    const miniYs = state.bandCount === 4 ? [18, 38, 58, 92] : [14, 30, 46, 62, 94];
    document.getElementById('svgCircuitBands').innerHTML = info.active
      .map((c, i) => `<rect x="0" y="${miniYs[i]}" width="40" height="9" fill="${c.hex}" opacity="0.95"/>`)
      .join('');

    // Overload visuals
    document.getElementById('svgHeatGlow').setAttribute('opacity', isOverload ? Math.min(0.85, (powerPct - 100) / 180 + 0.35) : '0');
    document.getElementById('svgOverloadBadge').setAttribute('opacity', isOverload ? '1' : '0');
    document.getElementById('powerAlert').style.display = isOverload ? 'block' : 'none';

    // Digital meter boxes
    document.getElementById('meterV').textContent = `${vActive.toFixed(2)} V`;
    document.getElementById('meterVSub').textContent = `แหล่งจ่าย: ${vSource.toFixed(1)} V`;
    document.getElementById('meterI').textContent =
      iMeasMa >= 1000 ? `${(iMeasMa / 1000).toFixed(3)} A` : `${iMeasMa.toFixed(2)} mA`;
    document.getElementById('meterICalc').textContent =
      `ทฤษฎี: ${iCalcMa >= 1000 ? `${(iCalcMa / 1000).toFixed(3)} A` : `${iCalcMa.toFixed(2)} mA`}`;
    document.getElementById('meterP').textContent =
      powerMw >= 1000 ? `${(powerMw / 1000).toFixed(2)} W` : `${powerMw.toFixed(1)} mW`;
    document.getElementById('meterPRating').textContent =
      `${powerPct.toFixed(0)}% ของพิกัด ${state.wattage} W`;

    // Sync controls
    document.getElementById('statLiveV').textContent = `${vActive.toFixed(1)} V`;
    document.getElementById('circuitRDisplay').textContent = `${formatPlainOhm(info.nominal)} Ω`;
    const vSlider = document.getElementById('voltageSlider');
    const vInput = document.getElementById('voltageInput');
    if (document.activeElement !== vSlider) vSlider.value = vSource;
    if (document.activeElement !== vInput) vInput.value = vSource;

    // Log scale 10Ω -> 100kΩ
    const rSlider = document.getElementById('resSimSlider');
    if (document.activeElement !== rSlider) {
      const clampedR = Math.max(10, Math.min(100000, info.nominal));
      const pos = ((Math.log10(clampedR) - 1) / 4) * 100;
      rSlider.value = Math.round(pos);
    }

    document.getElementById('wattageSelect').value = String(state.wattage);
    document.getElementById('chkNoise').checked = Boolean(state.useNoise);
  }

  // ==================== TABLES ====================
  function renderColorTable() {
    const tbody = document.getElementById('colorTableBody');
    document.getElementById('statColorCount').textContent = `${state.colorRows.length} / 5 แถว`;
    if (!state.colorRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">ยังไม่มีข้อมูล — เลือกสีตัวต้านทานด้านบนแล้วกด <strong>"บันทึกค่านี้ลงตารางที่ 1"</strong></td></tr>`;
      return;
    }

    tbody.innerHTML = state.colorRows.map((row, idx) => {
      const err = row.nominal > 0 && row.actual !== ''
        ? Math.abs(Number(row.actual) - Number(row.nominal)) / Number(row.nominal) * 100
        : null;
      let statusHtml = `<span class="badge-wait">รอคำตอบ</span>`;
      if (row.studentAns !== '' && row.studentAns !== null && row.studentAns !== undefined) {
        const diff = Math.abs(Number(row.studentAns) - Number(row.nominal)) / Math.max(Number(row.nominal), 1);
        statusHtml = diff <= 0.01
          ? `<span class="badge-ok">✓ ถูกต้อง</span>`
          : `<span class="badge-err">✗ ลองใหม่</span>`;
      }
      const dots = (row.bandHexes || []).map((hex) => `<span class="dot-chip" style="background:${hex};"></span>`).join('');
      const tolPct = Number(row.tol) || 5;
      const minR = Number(row.nominal) * (1 - tolPct / 100);
      const maxR = Number(row.nominal) * (1 + tolPct / 100);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td>
            <div class="band-dots" title="${row.bandNames || ''}">${dots}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${row.bandNames || ''} (±${tolPct}%)</div>
          </td>
          <td><input type="number" step="any" class="table-input" data-ct-idx="${idx}" data-ct-field="studentAns" value="${row.studentAns ?? ''}" placeholder="กรอกค่า Ω"></td>
          <td style="font-family:var(--font-mono);">${formatPlainOhm(Number(row.nominal))}</td>
          <td style="font-family:var(--font-mono);font-size:11.5px;">${formatPlainOhm(minR)}–${formatPlainOhm(maxR)}</td>
          <td style="font-family:var(--font-mono);">${row.actual !== '' ? formatPlainOhm(Number(row.actual)) : '—'}</td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td>${statusHtml}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-color="${idx}" title="ลบแถว">✕</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('input[data-ct-idx]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.ctIdx);
        state.colorRows[i][inp.dataset.ctField] = inp.value;
        saveState();
        renderColorTable();
      });
    });

    tbody.querySelectorAll('button[data-del-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.colorRows.splice(Number(btn.dataset.delColor), 1);
        saveState();
        renderColorTable();
      });
    });
  }

  function renderOhmTable() {
    const tbody = document.getElementById('ohmTableBody');
    document.getElementById('statOhmCount').textContent = `${state.ohmRows.length} จุดวัด`;
    if (!state.ohmRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">ยังไม่มีข้อมูล — ปรับแรงดันในวงจรแล้วกด <strong>"บันทึกจุดวัดลงตาราง 1.2"</strong> หรือกดจำลองอัตโนมัติ</td></tr>`;
      renderGraph();
      return;
    }

    tbody.innerHTML = state.ohmRows.map((row, idx) => {
      const v = Number(row.v) || 0;
      const r = Number(row.r) || 0;
      const iCalc = r > 0 ? (v / r) * 1000 : 0;
      const iMeas = row.iMeas === '' || row.iMeas === null ? null : Number(row.iMeas);
      const rFromVI = iMeas !== null && iMeas > 0 && v > 0 ? (v / (iMeas / 1000)) : null;
      const powerMw = iMeas !== null ? v * iMeas : v * iCalc;
      const err = iMeas !== null && iCalc > 0 ? (Math.abs(iMeas - iCalc) / iCalc) * 100 : null;
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><input type="number" step="any" class="table-input" data-ot-idx="${idx}" data-ot-field="v" value="${row.v}"></td>
          <td><input type="number" step="any" class="table-input" data-ot-idx="${idx}" data-ot-field="r" value="${row.r}"></td>
          <td style="font-family:var(--font-mono);">${iCalc.toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-ot-idx="${idx}" data-ot-field="iMeas" value="${row.iMeas ?? ''}" placeholder="${iCalc.toFixed(2)}"></td>
          <td style="font-family:var(--font-mono);">${rFromVI !== null ? formatPlainOhm(rFromVI) : '—'}</td>
          <td style="font-family:var(--font-mono);">${powerMw.toFixed(1)}</td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-ohm="${idx}" title="ลบแถว">✕</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('input[data-ot-idx]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.otIdx);
        state.ohmRows[i][inp.dataset.otField] = inp.value;
        saveState();
        renderOhmTable();
      });
    });

    tbody.querySelectorAll('button[data-del-ohm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ohmRows.splice(Number(btn.dataset.delOhm), 1);
        saveState();
        renderOhmTable();
      });
    });

    renderGraph();
  }

  // ==================== V-I CHART ====================
  function renderGraph() {
    const canvas = document.getElementById('viChartCanvas');
    const statsEl = document.getElementById('graphStats');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const pad = { top: 28, right: 32, bottom: 48, left: 68 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const pts = state.ohmRows
      .map((row) => ({
        v: Number(row.v),
        i: row.iMeas !== '' && row.iMeas !== null ? Number(row.iMeas) : null,
        r: Number(row.r),
      }))
      .filter((p) => isFinite(p.v) && p.i !== null && isFinite(p.i));

    const maxV = Math.max(12, ...pts.map((p) => p.v)) * 1.1;
    const maxI = Math.max(10, ...pts.map((p) => p.i)) * 1.2;

    const xOf = (v) => pad.left + (v / maxV) * plotW;
    const yOf = (i) => pad.top + plotH - (i / maxI) * plotH;

    // Grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillStyle = '#64748b';
    for (let k = 0; k <= 5; k++) {
      const y = pad.top + (plotH * k) / 5;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      const valI = maxI * (1 - k / 5);
      ctx.textAlign = 'right';
      ctx.fillText(valI.toFixed(1), pad.left - 10, y + 4);
    }
    for (let k = 0; k <= 6; k++) {
      const x = pad.left + (plotW * k) / 6;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      const valV = (maxV * k) / 6;
      ctx.textAlign = 'center';
      ctx.fillText(valV.toFixed(1), x, pad.top + plotH + 20);
    }

    // Axes
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    // Axis titles
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 13px IBM Plex Sans Thai, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('แรงดันไฟฟ้า V (โวลต์)', pad.left + plotW / 2, H - 10);
    ctx.save();
    ctx.translate(18, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('กระแสไฟฟ้า I (mA)', 0, 0);
    ctx.restore();

    if (pts.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px IBM Plex Sans Thai, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('บันทึกข้อมูลในตารางที่ 2 เพื่อพล็อตกราฟความสัมพันธ์ V–I', pad.left + plotW / 2, pad.top + plotH / 2);
      statsEl.innerHTML = 'ความชัน (Slope): <strong>—</strong> &nbsp;|&nbsp; R จากกราฟ: <strong>—</strong>';
      return;
    }

    // Linear regression (ordinary least squares)
    const n = pts.length;
    const sumX = pts.reduce((s, p) => s + p.v, 0);
    const sumY = pts.reduce((s, p) => s + p.i, 0);
    const sumXY = pts.reduce((s, p) => s + p.v * p.i, 0);
    const sumXX = pts.reduce((s, p) => s + p.v * p.v, 0);
    const denom = n * sumXX - sumX * sumX;

    if (n >= 2 && Math.abs(denom) > 1e-9) {
      const slope = (n * sumXY - sumX * sumY) / denom; // mA / V
      const intercept = (sumY - slope * sumX) / n;
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(Math.max(0, intercept)));
      ctx.lineTo(xOf(maxV), yOf(slope * maxV + intercept));
      ctx.stroke();
      ctx.setLineDash([]);

      const rFromGraph = slope > 0 ? 1000 / slope : Infinity;
      statsEl.innerHTML = `ความชัน (Slope): <strong>${slope.toFixed(3)} mA/V</strong> &nbsp;|&nbsp; R จากกราฟ: <strong>${isFinite(rFromGraph) ? formatResistance(rFromGraph) : '—'}</strong>`;
    } else {
      statsEl.innerHTML = 'ความชัน (Slope): <strong>ต้องมี ≥ 2 จุด</strong> &nbsp;|&nbsp; R จากกราฟ: <strong>—</strong>';
    }

    // Plot measured points
    const sorted = [...pts].sort((a, b) => a.v - b.v);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    sorted.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(xOf(p.v), yOf(p.i));
      else ctx.lineTo(xOf(p.v), yOf(p.i));
    });
    ctx.stroke();

    sorted.forEach((p) => {
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.arc(xOf(p.v), yOf(p.i), 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
  }

  // ==================== TABLE 1.3 (VARY R, FIXED V) ====================
  function renderVarRTable() {
    const tbody = document.getElementById('varRTableBody');
    const statEl = document.getElementById('statVarRCount');
    if (statEl) statEl.textContent = `${state.varRRows.length} จุดวัด`;
    if (!tbody) return;
    if (!state.varRRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">ยังไม่มีข้อมูล — กด <strong>"＋ ตาราง 1.3 (เปลี่ยน R)"</strong> หรือ <strong>"⚡ จำลองชุด R"</strong></td></tr>`;
      renderIrGraph();
      return;
    }

    tbody.innerHTML = state.varRRows.map((row, idx) => {
      const v = Number(row.v) || 0;
      const r = Number(row.r) || 0;
      const iCalc = r > 0 ? (v / r) * 1000 : 0;
      const iMeas = row.iMeas === '' || row.iMeas === null ? null : Number(row.iMeas);
      const powerMw = iMeas !== null ? v * iMeas : v * iCalc;
      const err = iMeas !== null && iCalc > 0 ? (Math.abs(iMeas - iCalc) / iCalc) * 100 : null;
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><input type="number" step="any" class="table-input" data-vr-idx="${idx}" data-vr-field="v" value="${row.v}"></td>
          <td><input type="number" step="any" class="table-input" data-vr-idx="${idx}" data-vr-field="r" value="${row.r}"></td>
          <td style="font-family:var(--font-mono);">${iCalc.toFixed(2)}</td>
          <td><input type="number" step="any" class="table-input" data-vr-idx="${idx}" data-vr-field="iMeas" value="${row.iMeas ?? ''}" placeholder="${iCalc.toFixed(2)}"></td>
          <td style="font-family:var(--font-mono);">${powerMw.toFixed(1)}</td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-vr="${idx}" title="ลบแถว">✕</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('input[data-vr-idx]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.vrIdx);
        state.varRRows[i][inp.dataset.vrField] = inp.value;
        saveState();
        renderVarRTable();
      });
    });

    tbody.querySelectorAll('button[data-del-vr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.varRRows.splice(Number(btn.dataset.delVr), 1);
        saveState();
        renderVarRTable();
      });
    });

    renderIrGraph();
  }

  function renderIrGraph() {
    const canvas = document.getElementById('irChartCanvas');
    const statsEl = document.getElementById('irGraphStats');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const pad = { top: 28, right: 32, bottom: 48, left: 68 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const pts = state.varRRows
      .map((row) => ({
        v: Number(row.v),
        r: Number(row.r),
        i: row.iMeas !== '' && row.iMeas !== null ? Number(row.iMeas) : null,
      }))
      .filter((p) => isFinite(p.r) && p.r > 0 && p.i !== null && isFinite(p.i));

    const maxR = Math.max(5000, ...pts.map((p) => p.r)) * 1.08;
    const maxI = Math.max(20, ...pts.map((p) => p.i)) * 1.18;

    const xOf = (r) => pad.left + (r / maxR) * plotW;
    const yOf = (i) => pad.top + plotH - (i / maxI) * plotH;

    // Grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillStyle = '#64748b';
    for (let k = 0; k <= 5; k++) {
      const y = pad.top + (plotH * k) / 5;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText((maxI * (1 - k / 5)).toFixed(1), pad.left - 10, y + 4);
    }
    for (let k = 0; k <= 5; k++) {
      const x = pad.left + (plotW * k) / 5;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(Math.round((maxR * k) / 5).toLocaleString('en-US'), x, pad.top + plotH + 20);
    }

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
    ctx.fillText('ความต้านทาน R (Ω)', pad.left + plotW / 2, H - 10);
    ctx.save();
    ctx.translate(18, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('กระแสไฟฟ้า I (mA)', 0, 0);
    ctx.restore();

    if (!pts.length) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px IBM Plex Sans Thai, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('บันทึกข้อมูลในตารางที่ 1.3 เพื่อพล็อตกราฟความสัมพันธ์ I–R', pad.left + plotW / 2, pad.top + plotH / 2);
      if (statsEl) statsEl.innerHTML = 'แรงดันอ้างอิง V: <strong>—</strong> &nbsp;|&nbsp; ค่า I สูงสุด: <strong>—</strong>';
      return;
    }

    const avgV = pts.reduce((s, p) => s + p.v, 0) / pts.length;
    const maxObsI = Math.max(...pts.map((p) => p.i));
    if (statsEl) statsEl.innerHTML = `แรงดันอ้างอิง V: <strong>${avgV.toFixed(1)} V</strong> &nbsp;|&nbsp; ค่า I สูงสุด: <strong>${maxObsI.toFixed(2)} mA</strong>`;

    // Theoretical hyperbolic curve I = V / R
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    let started = false;
    const rStart = Math.max(50, Math.min(...pts.map((p) => p.r)) * 0.8);
    for (let step = 0; step <= 80; step++) {
      const rVal = rStart + ((maxR - rStart) * step) / 80;
      const iVal = (avgV / rVal) * 1000;
      if (iVal > maxI * 1.05) continue;
      if (!started) {
        ctx.moveTo(xOf(rVal), yOf(iVal));
        started = true;
      } else {
        ctx.lineTo(xOf(rVal), yOf(iVal));
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Measured points
    const sorted = [...pts].sort((a, b) => a.r - b.r);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    sorted.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(xOf(p.r), yOf(p.i));
      else ctx.lineTo(xOf(p.r), yOf(p.i));
    });
    ctx.stroke();

    sorted.forEach((p) => {
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(xOf(p.r), yOf(p.i), 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
  }

  // ==================== TABLE 1.4 (POWER & WATTAGE) ====================
  function renderPowerTable() {
    const tbody = document.getElementById('powerTableBody');
    const statEl = document.getElementById('statPowerCount');
    if (statEl) statEl.textContent = `${state.powerRows.length} จุดวัด`;
    if (!tbody) return;
    if (!state.powerRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="10">ยังไม่มีข้อมูล — กด <strong>"＋ ตาราง 1.4 (กำลัง P)"</strong> หรือ <strong>"⚡ จำลองทดสอบพิกัดกำลัง"</strong></td></tr>`;
      return;
    }

    tbody.innerHTML = state.powerRows.map((row, idx) => {
      const v = Number(row.v) || 0;
      const r = Number(row.r) || 0;
      const iMeas = row.iMeas !== '' && row.iMeas !== null ? Number(row.iMeas) : (r > 0 ? (v / r) * 1000 : 0);
      const ratingW = Number(row.rating) || 0.25;
      const pVI = v * iMeas; // mW
      const pV2R = r > 0 ? ((v * v) / r) * 1000 : 0; // mW
      const loadPct = ratingW > 0 ? (pVI / (ratingW * 1000)) * 100 : 0;

      let statusBadge = `<span class="badge-ok">✓ ปลอดภัย</span>`;
      if (loadPct > 100) statusBadge = `<span class="badge-err">⚠ เกินพิกัด!</span>`;
      else if (loadPct >= 80) statusBadge = `<span class="badge-warn">! เฝ้าระวัง</span>`;

      return `
        <tr>
          <td>${idx + 1}</td>
          <td><input type="number" step="any" class="table-input" data-pw-idx="${idx}" data-pw-field="v" value="${row.v}"></td>
          <td><input type="number" step="any" class="table-input" data-pw-idx="${idx}" data-pw-field="r" value="${row.r}"></td>
          <td style="font-family:var(--font-mono);">${iMeas.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${pVI.toFixed(1)}</td>
          <td style="font-family:var(--font-mono);">${pV2R.toFixed(1)}</td>
          <td>
            <select class="select-sm" data-pw-idx="${idx}" data-pw-field="rating">
              <option value="0.25" ${ratingW === 0.25 ? 'selected' : ''}>0.25 W</option>
              <option value="0.5" ${ratingW === 0.5 ? 'selected' : ''}>0.5 W</option>
              <option value="1" ${ratingW === 1 ? 'selected' : ''}>1 W</option>
              <option value="2" ${ratingW === 2 ? 'selected' : ''}>2 W</option>
            </select>
          </td>
          <td style="font-family:var(--font-mono);">${loadPct.toFixed(1)}%</td>
          <td>${statusBadge}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-pw="${idx}" title="ลบแถว">✕</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-pw-idx]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.pwIdx);
        state.powerRows[i][inp.dataset.pwField] = inp.value;
        saveState();
        renderPowerTable();
      });
    });

    tbody.querySelectorAll('button[data-del-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.powerRows.splice(Number(btn.dataset.delPw), 1);
        saveState();
        renderPowerTable();
      });
    });
  }

  // ==================== PROGRESS & QUIZ ====================
  function updateProgress() {
    let score = 0;
    const stuDone = state.student.name.trim() && state.student.id.trim();
    if (stuDone) score += 15;
    document.getElementById('dot-student').classList.toggle('done', Boolean(stuDone));

    const t1Pct = Math.min(1, state.colorRows.length / 5);
    const t2Pct = Math.min(1, state.ohmRows.length / 5);
    const t3Pct = Math.min(1, state.varRRows.length / 5);
    const t4Pct = Math.min(1, state.powerRows.length / 3);
    score += Math.round((t1Pct * 15) + (t2Pct * 15) + (t3Pct * 15) + (t4Pct * 10));
    document.getElementById('dot-tables').classList.toggle('done', t1Pct >= 1 && t2Pct >= 1 && t3Pct >= 1 && t4Pct >= 1);

    let qDone = 0;
    if (state.conclusion.trim().length > 10) qDone++;
    if (state.q1) qDone++;
    if (state.q2 !== '') qDone++;
    if (state.q3.trim().length > 5) qDone++;
    if (state.q4) qDone++;
    if (state.q5 !== '') qDone++;
    score += Math.round((qDone / 6) * 30);
    document.getElementById('dot-questions').classList.toggle('done', qDone === 6);

    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function checkQuiz() {
    const fb1 = document.getElementById('fb-q1');
    const fb2 = document.getElementById('fb-q2');
    const fb4 = document.getElementById('fb-q4');
    const fb5 = document.getElementById('fb-q5');

    if (state.q1 === '270') {
      fb1.textContent = '✓ ถูกต้อง! แดง(2) ม่วง(7) น้ำตาล(×10) ทอง(±5%) = 270 Ω ±5%';
      fb1.className = 'quiz-feedback ok';
    } else if (state.q1) {
      fb1.textContent = '✗ ยังไม่ถูกต้อง ลองตรวจสอบหลักที่ 1 = แดง(2), หลักที่ 2 = ม่วง(7), ตัวคูณ = น้ำตาล(×10)';
      fb1.className = 'quiz-feedback err';
    } else {
      fb1.textContent = '';
    }

    const q2Val = Number(state.q2);
    if (state.q2 === '') {
      fb2.textContent = '';
    } else if (Math.abs(q2Val - 12) < 0.05) {
      fb2.textContent = '✓ ถูกต้อง! I = V / R = 12 V / 1,000 Ω = 0.012 A = 12 mA';
      fb2.className = 'quiz-feedback ok';
    } else {
      fb2.textContent = '✗ ยังไม่ถูกต้อง ใช้สูตร I = V / R แล้วแปลงหน่วยเป็น mA (คูณ 1,000)';
      fb2.className = 'quiz-feedback err';
    }

    if (fb4) {
      if (state.q4 === 'dec') {
        fb4.textContent = '✓ ถูกต้อง! เมื่อ V คงที่ กระแส I จะแปรผกผันกับความต้านทาน R (I = V/R)';
        fb4.className = 'quiz-feedback ok';
      } else if (state.q4) {
        fb4.textContent = '✗ ยังไม่ถูกต้อง ลองดูแนวโน้มของกราฟที่ 2 เมื่อค่า R เพิ่มขึ้น';
        fb4.className = 'quiz-feedback err';
      } else {
        fb4.textContent = '';
      }
    }

    if (fb5) {
      const q5Val = Number(state.q5);
      if (state.q5 === '') {
        fb5.textContent = '';
      } else if (Math.abs(q5Val - 1) < 0.05) {
        fb5.textContent = '✓ ถูกต้อง! P = V²/R = 10² / 100 = 1 W (ควรเลือกพิกัด 1 W หรือ 2 W เพื่อความปลอดภัย)';
        fb5.className = 'quiz-feedback ok';
      } else {
        fb5.textContent = '✗ ยังไม่ถูกต้อง ใช้สูตร P = V² / R = 10² / 100';
        fb5.className = 'quiz-feedback err';
      }
    }
  }

  // ==================== EXPORT ====================
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const lines = [
      'ตารางที่ 1.1: รหัสสีตัวต้านทาน',
      'ข้อ,แถบสี,ค่าที่อ่านได้ (ohm),ค่าทฤษฎี (ohm),Tolerance (%),ค่าที่วัดได้ (ohm)',
      ...state.colorRows.map((r, i) => `${i + 1},"${r.bandNames}",${r.studentAns},${r.nominal},${r.tol},${r.actual}`),
      '',
      'ตารางที่ 1.2: กฎของโอห์ม (เปลี่ยน V คงที่ R)',
      'ครั้งที่,V (V),R (ohm),I วัดได้ (mA)',
      ...state.ohmRows.map((r, i) => `${i + 1},${r.v},${r.r},${r.iMeas}`),
      '',
      'ตารางที่ 1.3: กฎของโอห์ม (เปลี่ยน R คงที่ V)',
      'ครั้งที่,V (V),R (ohm),I วัดได้ (mA)',
      ...state.varRRows.map((r, i) => `${i + 1},${r.v},${r.r},${r.iMeas}`),
      '',
      'ตารางที่ 1.4: กำลังไฟฟ้าและพิกัดตัวต้านทาน',
      'ข้อ,V (V),R (ohm),I วัดได้ (mA),พิกัด (W)',
      ...state.powerRows.map((r, i) => `${i + 1},${r.v},${r.r},${r.iMeas},${r.rating}`),
    ];
    downloadFile('lab1-worksheet-data.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
    showToast('ส่งออกไฟล์ CSV ครบทั้ง 4 ตารางเรียบร้อยแล้ว');
  }

  function exportJson() {
    downloadFile('lab1-worksheet-backup.json', JSON.stringify(state, null, 2), 'application/json');
    showToast('ส่งออกไฟล์ JSON เรียบร้อยแล้ว');
  }

  // ==================== SYNC & EVENTS ====================
  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const key = el.dataset.save;
      if (key.startsWith('student.')) {
        const sub = key.split('.')[1];
        el.value = state.student[sub] || '';
      } else if (el.type === 'radio') {
        el.checked = state[key] === el.value;
      } else {
        el.value = state[key] ?? '';
      }
    });
  }

  function syncAll() {
    document.getElementById('btn4Band').classList.toggle('active', state.bandCount === 4);
    document.getElementById('btn5Band').classList.toggle('active', state.bandCount === 5);
    renderResistorPickers();
    renderResistorSvg();
    renderCircuit();
    renderColorTable();
    renderOhmTable();
    renderVarRTable();
    renderPowerTable();
    updateProgress();
  }

  function makeColorRowFromOhm(ohmVal, tolId = 'gold', prefillAns = false) {
    const sig = 2;
    const exp = Math.floor(Math.log10(ohmVal)) - (sig - 1);
    const mantissa = Math.round(ohmVal / Math.pow(10, exp));
    const dStr = String(mantissa).padStart(2, '0');
    const c1 = digitColors.find((c) => c.digit === Number(dStr[0])) || firstDigitColors[0];
    const c2 = digitColors.find((c) => c.digit === Number(dStr[1])) || digitColors[0];
    const multVal = Math.pow(10, exp);
    const cMult = multColors.find((c) => Math.abs(c.mult - multVal) / multVal < 0.01) || multColors[2];
    const cTol = colorById(tolId);
    const tol = cTol.tol ?? 5;
    const dev = 1 + (Math.random() * 2 - 1) * (tol / 100) * 0.7;
    return {
      bandNames: [c1, c2, cMult, cTol].map((c) => c.th).join(' - '),
      bandHexes: [c1, c2, cMult, cTol].map((c) => c.hex),
      nominal: ohmVal,
      tol,
      actual: Number((ohmVal * dev).toFixed(1)),
      studentAns: prefillAns ? ohmVal : '',
    };
  }

  function populateVarRSweep(vFixed = null) {
    const vUse = vFixed !== null ? vFixed : (state.powerOn && state.voltage > 0 ? state.voltage : 10);
    const values = [100, 220, 330, 470, 1000, 2200, 4700];
    state.varRRows = values.map((r) => {
      const noise = state.useNoise ? 1 + (Math.random() * 2 - 1) * 0.025 : 1;
      return {
        v: Number(vUse.toFixed(1)),
        r,
        iMeas: Number((((vUse / r) * 1000) * noise).toFixed(2)),
      };
    });
  }

  function populatePowerSweep() {
    const cases = [
      { v: 5,  r: 1000, rating: 0.25 },
      { v: 10, r: 470,  rating: 0.25 },
      { v: 10, r: 220,  rating: 0.5  },
      { v: 12, r: 330,  rating: 0.5  },
      { v: 12, r: 100,  rating: 1    },
    ];
    state.powerRows = cases.map((c) => {
      const noise = state.useNoise ? 1 + (Math.random() * 2 - 1) * 0.015 : 1;
      return {
        v: c.v,
        r: c.r,
        iMeas: Number((((c.v / c.r) * 1000) * noise).toFixed(2)),
        rating: c.rating,
      };
    });
  }

  function bindEvents() {
    // Mobile sidebar toggle
    document.getElementById('btnMenuToggle').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });

    // Smooth nav active state
    document.querySelectorAll('#sectionNav a').forEach((link) => {
      link.addEventListener('click', () => {
        document.querySelectorAll('#sectionNav a').forEach((a) => a.classList.remove('active'));
        link.classList.add('active');
        document.getElementById('sidebar').classList.remove('open');
      });
    });

    // 4-band / 5-band toggle
    document.querySelectorAll('[data-bands]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bandCount = Number(btn.dataset.bands);
        syncAll();
        saveState();
      });
    });

    // Preset chips
    document.querySelectorAll('.chip[data-preset-r]').forEach((chip) => {
      chip.addEventListener('click', () => {
        setResistanceFromValue(Number(chip.dataset.presetR));
        showToast(`ตั้งค่าความต้านทานเป็น ${chip.textContent} แล้ว`);
      });
    });

    // Direct R input
    const applyDirect = () => {
      const val = Number(document.getElementById('directRInput').value);
      if (!isFinite(val) || val <= 0) {
        showToast('กรุณากรอกค่าความต้านทานมากกว่า 0 Ω');
        return;
      }
      setResistanceFromValue(val);
      showToast(`แปลงค่าเป็นแถบสีเรียบร้อย (${formatResistance(val)})`);
    };
    document.getElementById('btnApplyDirectR').addEventListener('click', applyDirect);
    document.getElementById('directRInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyDirect();
    });

    // Resample actual resistance
    document.getElementById('btnResampleR').addEventListener('click', () => resampleToleranceFactor(false));

    // Record color code row
    document.getElementById('btnRecordColor').addEventListener('click', () => {
      const info = calcResistor();
      state.colorRows.push({
        bandNames: info.active.map((c) => c.th).join(' - '),
        bandHexes: info.active.map((c) => c.hex),
        nominal: Number(info.nominal.toFixed(2)),
        tol: info.tol,
        actual: Number(info.actual.toFixed(2)),
        studentAns: '',
      });
      saveState();
      renderColorTable();
      showToast('บันทึกแถบสีลงตารางที่ 1 แล้ว — ลองกรอกค่าที่อ่านได้เอง!');
      document.getElementById('sec-tables').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Circuit controls
    document.getElementById('btnPowerSwitch').addEventListener('click', () => {
      state.powerOn = !state.powerOn;
      renderCircuit();
      saveState();
    });

    const setV = (val) => {
      state.voltage = Math.max(0, Math.min(30, Number(val) || 0));
      renderCircuit();
      saveState();
    };
    document.getElementById('voltageSlider').addEventListener('input', (e) => setV(e.target.value));
    document.getElementById('voltageInput').addEventListener('input', (e) => setV(e.target.value));
    document.querySelectorAll('.mini-chip[data-set-v]').forEach((btn) => {
      btn.addEventListener('click', () => setV(btn.dataset.setV));
    });

    document.getElementById('resSimSlider').addEventListener('input', (e) => {
      const pos = Number(e.target.value);
      const val = Math.pow(10, 1 + (pos / 100) * 4); // 10 Ω .. 100 kΩ
      setResistanceFromValue(val);
    });

    document.getElementById('wattageSelect').addEventListener('change', (e) => {
      state.wattage = Number(e.target.value);
      renderCircuit();
      saveState();
    });

    document.getElementById('chkNoise').addEventListener('change', (e) => {
      state.useNoise = e.target.checked;
      syncAll();
      saveState();
    });

    // Record Ohm's law point
    document.getElementById('btnRecordOhm').addEventListener('click', () => {
      const info = calcResistor();
      const vActive = state.powerOn ? state.voltage : 0;
      const iTrueMa = info.actual > 0 ? (vActive / info.actual) * 1000 : 0;
      const iMeasMa = state.useNoise ? iTrueMa * (1 + state.meterNoiseRatio) : iTrueMa;
      state.ohmRows.push({
        v: Number(vActive.toFixed(2)),
        r: Number(info.nominal.toFixed(2)),
        iMeas: Number(iMeasMa.toFixed(2)),
      });
      saveState();
      renderOhmTable();
      showToast(`บันทึกจุดวัด V=${vActive.toFixed(1)}V, I=${iMeasMa.toFixed(2)}mA แล้ว`);
    });

    // Auto sweep 0-12V
    document.getElementById('btnAutoSweep').addEventListener('click', () => {
      const info = calcResistor();
      const voltages = [0, 2, 4, 6, 8, 10, 12];
      state.ohmRows = voltages.map((v) => {
        const noise = state.useNoise ? 1 + (Math.random() * 2 - 1) * 0.015 : 1;
        const iTrueMa = info.actual > 0 ? (v / info.actual) * 1000 : 0;
        return {
          v,
          r: Number(info.nominal.toFixed(2)),
          iMeas: Number((iTrueMa * noise).toFixed(2)),
        };
      });
      saveState();
      renderOhmTable();
      showToast(`จำลองชุดทดลอง 0–12V ที่ R=${formatResistance(info.nominal)} เรียบร้อยแล้ว`);
    });

    // Manual table buttons
    document.getElementById('btnAddColorRow').addEventListener('click', () => {
      const info = calcResistor();
      state.colorRows.push({
        bandNames: info.active.map((c) => c.th).join(' - '),
        bandHexes: info.active.map((c) => c.hex),
        nominal: Number(info.nominal.toFixed(2)),
        tol: info.tol,
        actual: Number(info.actual.toFixed(2)),
        studentAns: '',
      });
      saveState();
      renderColorTable();
    });

    document.getElementById('btnClearColorTable').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลตารางที่ 1 ทั้งหมดใช่หรือไม่?')) return;
      state.colorRows = [];
      saveState();
      renderColorTable();
    });

    document.getElementById('btnAddOhmRow').addEventListener('click', () => {
      const info = calcResistor();
      state.ohmRows.push({ v: '', r: Number(info.nominal.toFixed(2)), iMeas: '' });
      saveState();
      renderOhmTable();
    });

    document.getElementById('btnClearOhmTable').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลตารางที่ 2 ทั้งหมดใช่หรือไม่?')) return;
      state.ohmRows = [];
      saveState();
      renderOhmTable();
    });

    // Generic auto-save fields
    document.querySelectorAll('[data-save]').forEach((el) => {
      const evt = el.type === 'radio' || el.type === 'date' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const key = el.dataset.save;
        if (key.startsWith('student.')) {
          state.student[key.split('.')[1]] = el.value;
        } else {
          state[key] = el.value;
        }
        saveState();
      });
    });

    // Random resistor challenge
    document.getElementById('btnRandomResistor').addEventListener('click', () => {
      const pool = [100, 150, 220, 270, 330, 470, 680, 1000, 1500, 2200, 3300, 4700, 6800, 10000, 47000];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      state.bandCount = 4;
      setResistanceFromValue(pick);
      showToast('สุ่มโจทย์แถบสีใหม่แล้ว ลองอ่านค่าและบันทึกลงตาราง 1.1');
    });

    // Load 5 standard color resistors into Table 1.1
    document.getElementById('btnLoadColorSet').addEventListener('click', () => {
      state.colorRows = [
        makeColorRowFromOhm(220, 'gold', false),
        makeColorRowFromOhm(470, 'gold', false),
        makeColorRowFromOhm(1000, 'gold', false),
        makeColorRowFromOhm(2200, 'silver', false),
        makeColorRowFromOhm(10000, 'brown', false),
      ];
      saveState();
      renderColorTable();
      showToast('โหลดตัวต้านทานมาตรฐาน 5 ค่าลงตาราง 1.1 แล้ว');
      document.getElementById('sec-tables').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Record to Table 1.3 (Vary R)
    document.getElementById('btnRecordVarR').addEventListener('click', () => {
      const info = calcResistor();
      const vActive = state.powerOn ? state.voltage : 0;
      const iTrueMa = info.actual > 0 ? (vActive / info.actual) * 1000 : 0;
      const iMeasMa = state.useNoise ? iTrueMa * (1 + state.meterNoiseRatio) : iTrueMa;
      state.varRRows.push({
        v: Number(vActive.toFixed(2)),
        r: Number(info.nominal.toFixed(2)),
        iMeas: Number(iMeasMa.toFixed(2)),
      });
      saveState();
      renderVarRTable();
      showToast(`บันทึกจุดวัดลงตาราง 1.3 แล้ว (R=${formatResistance(info.nominal)})`);
    });

    // Record to Table 1.4 (Power)
    document.getElementById('btnRecordPower').addEventListener('click', () => {
      const info = calcResistor();
      const vActive = state.powerOn ? state.voltage : 0;
      const iTrueMa = info.actual > 0 ? (vActive / info.actual) * 1000 : 0;
      const iMeasMa = state.useNoise ? iTrueMa * (1 + state.meterNoiseRatio) : iTrueMa;
      state.powerRows.push({
        v: Number(vActive.toFixed(2)),
        r: Number(info.nominal.toFixed(2)),
        iMeas: Number(iMeasMa.toFixed(2)),
        rating: state.wattage,
      });
      saveState();
      renderPowerTable();
      showToast('บันทึกข้อมูลกำลังไฟฟ้าลงตาราง 1.4 แล้ว');
    });

    // Demo all 4 tables at once
    document.getElementById('btnDemoAll').addEventListener('click', () => {
      state.colorRows = [
        makeColorRowFromOhm(220, 'gold', true),
        makeColorRowFromOhm(470, 'gold', true),
        makeColorRowFromOhm(1000, 'gold', true),
        makeColorRowFromOhm(2200, 'silver', true),
        makeColorRowFromOhm(10000, 'brown', true),
      ];
      const rFixed = 1000;
      state.ohmRows = [0, 2, 4, 6, 8, 10, 12].map((v) => ({
        v,
        r: rFixed,
        iMeas: Number((((v / rFixed) * 1000) * (1 + (Math.random() * 2 - 1) * 0.015)).toFixed(2)),
      }));
      populateVarRSweep(10);
      populatePowerSweep();
      saveState();
      syncAll();
      showToast('โหลดข้อมูลตัวอย่างครบทั้ง 4 การทดลองแล้ว!');
      document.getElementById('sec-tables').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Auto sweep & manual controls for Table 1.3
    document.getElementById('btnAutoSweepR').addEventListener('click', () => {
      populateVarRSweep(state.voltage > 0 ? state.voltage : 10);
      saveState();
      renderVarRTable();
      showToast('จำลองชุดทดลองเปลี่ยนค่า R (100Ω–4.7kΩ) เรียบร้อยแล้ว');
    });
    document.getElementById('btnAddVarRRow').addEventListener('click', () => {
      const info = calcResistor();
      state.varRRows.push({ v: state.voltage, r: Number(info.nominal.toFixed(2)), iMeas: '' });
      saveState();
      renderVarRTable();
    });
    document.getElementById('btnClearVarRTable').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลตารางที่ 1.3 ทั้งหมดใช่หรือไม่?')) return;
      state.varRRows = [];
      saveState();
      renderVarRTable();
    });

    // Auto sweep & manual controls for Table 1.4
    document.getElementById('btnAutoSweepPower').addEventListener('click', () => {
      populatePowerSweep();
      saveState();
      renderPowerTable();
      showToast('จำลองข้อมูลทดสอบพิกัดกำลังไฟฟ้าเรียบร้อยแล้ว');
    });
    document.getElementById('btnAddPowerRow').addEventListener('click', () => {
      const info = calcResistor();
      state.powerRows.push({ v: state.voltage, r: Number(info.nominal.toFixed(2)), iMeas: '', rating: state.wattage });
      saveState();
      renderPowerTable();
    });
    document.getElementById('btnClearPowerTable').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลตารางที่ 1.4 ทั้งหมดใช่หรือไม่?')) return;
      state.powerRows = [];
      saveState();
      renderPowerTable();
    });

    // Quiz check
    document.getElementById('btnCheckQuiz').addEventListener('click', checkQuiz);
    const btnCheck2 = document.getElementById('btnCheckQuiz2');
    if (btnCheck2) btnCheck2.addEventListener('click', checkQuiz);

    // Topbar actions
    document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
    document.getElementById('btnExportJson').addEventListener('click', exportJson);
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 1 ทั้งหมดและเริ่มต้นใหม่ใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState();
      syncFormFields();
      syncAll();
      checkQuiz();
      showToast('รีเซ็ตข้อมูลใบงานเรียบร้อยแล้ว');
    });
  }

  // ==================== INIT ====================
  renderColorRefTable();
  initCurrentDots();
  syncFormFields();
  bindEvents();
  syncAll();
  requestAnimationFrame(animateCurrentDots);
})();
