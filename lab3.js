(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab3_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      kvlPowerOn: true,
      kvlE: 12,
      kvlR: [100, 220, 470],
      kvlRows: [],
      kvlConclusion: '',
      kclE: 12,
      kclR: [100, 220],
      kclRows: { v5: null, v12: null },
      kclConclusion: '',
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
        kvlRows: Array.isArray(parsed.kvlRows) ? parsed.kvlRows : [],
        kclRows: { v5: null, v12: null, ...(parsed.kclRows || {}) },
      };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const span = document.querySelector('#saveStatus span:last-child');
      if (span) span.textContent = 'บันทึกแล้วเมื่อ ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch { /* ignore */ }
    updateProgress();
  }

  const noise = (amp = 0.014) => 1 + (Math.random() * 2 - 1) * amp;
  const pctErr = (calc, meas) => {
    const m = Number(meas);
    return isFinite(m) && m !== 0 ? (Math.abs(Number(calc) - m) / Math.abs(m)) * 100 : null;
  };
  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(() => t.classList.remove('show'), 2300);
  }

  // ==================== KVL ====================
  function renderKvl() {
    const [r1, r2, r3] = state.kvlR.map((n) => Math.max(1, Number(n) || 1));
    const rt = r1 + r2 + r3;
    const eAct = state.kvlPowerOn ? state.kvlE : 0;
    const v1 = eAct * (r1 / rt);
    const v2 = eAct * (r2 / rt);
    const v3 = eAct * (r3 / rt);
    const iMa = (eAct / rt) * 1000;

    document.getElementById('kvlPowerSwitch').classList.toggle('on', state.kvlPowerOn);
    document.getElementById('kvlPowerText').textContent = state.kvlPowerOn ? 'ON' : 'OFF';
    document.getElementById('kvlEBadge').textContent = `${state.kvlE.toFixed(1)} V`;
    document.getElementById('kvlESlider').value = state.kvlE;
    document.getElementById('kvlSvgE').textContent = `${eAct.toFixed(1)} V`;
    document.getElementById('kvlSvgR1').textContent = `R1: ${r1} Ω`;
    document.getElementById('kvlSvgR2').textContent = `R2: ${r2} Ω`;
    document.getElementById('kvlSvgR3').textContent = `R3: ${r3} Ω`;
    document.getElementById('kvlSvgV1').textContent = `+ V1 = ${v1.toFixed(2)}V −`;
    document.getElementById('kvlSvgV2').textContent = `+ V2 = ${v2.toFixed(2)}V −`;
    document.getElementById('kvlSvgV3').textContent = `+ V3 = ${v3.toFixed(2)}V −`;
    document.getElementById('kvlSvgEq').textContent = `V1+V2+V3 = ${(v1 + v2 + v3).toFixed(2)} V = E (${eAct.toFixed(2)} V)`;

    document.getElementById('kvlM1').textContent = `${v1.toFixed(2)} V`;
    document.getElementById('kvlM2').textContent = `${v2.toFixed(2)} V`;
    document.getElementById('kvlM3').textContent = `${v3.toFixed(2)} V`;
    document.getElementById('kvlMI').textContent = `${iMa.toFixed(1)} mA`;

    renderKvlTable();
  }

  function renderKvlTable() {
    const tbody = document.getElementById('kvlTableBody');
    document.getElementById('statKvl').textContent = `${state.kvlRows.length} จุดวัด`;
    if (!state.kvlRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="10">ยังไม่มีข้อมูล — กด <strong>"＋ บันทึกค่าลงตารางที่ 1 (KVL)"</strong></td></tr>`;
      return;
    }
    tbody.innerHTML = state.kvlRows.map((row, idx) => {
      const sumM = Number(row.v1m) + Number(row.v2m) + Number(row.v3m);
      const err = pctErr(row.e, sumM);
      return `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;">${Number(row.e).toFixed(1)}</td>
          <td><input type="number" step="any" class="table-input" data-ki="${idx}" data-kf="v1m" value="${row.v1m}"></td>
          <td><input type="number" step="any" class="table-input" data-ki="${idx}" data-kf="v2m" value="${row.v2m}"></td>
          <td><input type="number" step="any" class="table-input" data-ki="${idx}" data-kf="v3m" value="${row.v3m}"></td>
          <td style="font-family:var(--font-mono);font-weight:700;">${sumM.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${Number(row.v1c).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${Number(row.v2c).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${Number(row.v3c).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
          <td class="no-print"><button type="button" class="row-del-btn" data-del-kvl="${idx}">✕</button></td>
        </tr>
      `;
    }).join('');
    tbody.querySelectorAll('input[data-ki]').forEach((inp) => {
      inp.addEventListener('change', () => {
        state.kvlRows[Number(inp.dataset.ki)][inp.dataset.kf] = inp.value;
        saveState(); renderKvlTable();
      });
    });
    tbody.querySelectorAll('[data-del-kvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.kvlRows.splice(Number(btn.dataset.delKvl), 1);
        saveState(); renderKvlTable();
      });
    });
  }

  // ==================== KCL ====================
  function renderKcl() {
    const [r1, r2] = state.kclR.map((n) => Math.max(1, Number(n) || 1));
    const e = state.kclE;
    const i2 = (e / r1) * 1000;
    const i3 = (e / r2) * 1000;
    const i1 = i2 + i3;

    document.getElementById('kclEBadge').textContent = `${e.toFixed(1)} V`;
    document.getElementById('kclESlider').value = e;
    document.getElementById('kclSvgE').textContent = `${e.toFixed(1)} V`;
    document.getElementById('kclSvgI1').textContent = `I1 → ${i1.toFixed(1)} mA`;
    document.getElementById('kclSvgR1').textContent = `R1: ${r1} Ω`;
    document.getElementById('kclSvgI2').textContent = `I2: ${i2.toFixed(1)} mA`;
    document.getElementById('kclSvgR2').textContent = `R2: ${r2} Ω`;
    document.getElementById('kclSvgI3').textContent = `I3: ${i3.toFixed(1)} mA`;

    document.getElementById('kclM1').textContent = `${i1.toFixed(1)} mA`;
    document.getElementById('kclM2').textContent = `${i2.toFixed(1)} mA`;
    document.getElementById('kclM3').textContent = `${i3.toFixed(1)} mA`;

    renderKclTable();
  }

  function renderKclTable() {
    const tbody = document.getElementById('kclTableBody');
    const filled = (state.kclRows.v5 ? 1 : 0) + (state.kclRows.v12 ? 1 : 0);
    document.getElementById('statKcl').textContent = `${filled} / 2 ค่าไฟ`;
    tbody.innerHTML = [
      { key: 'v5', label: '5 V' },
      { key: 'v12', label: '12 V' },
    ].map(({ key, label }) => {
      const r = state.kclRows[key];
      if (!r) return `<tr class="empty-row"><td colspan="9">แรงดัน ${label} — ยังไม่มีข้อมูล</td></tr>`;
      const sumOut = Number(r.i2m) + Number(r.i3m);
      const err = pctErr(r.i1m, sumOut);
      return `
        <tr>
          <td style="font-weight:700;">${Number(r.e).toFixed(1)} V</td>
          <td><input type="number" step="any" class="table-input" data-ck="${key}" data-cf="i1m" value="${r.i1m}"></td>
          <td><input type="number" step="any" class="table-input" data-ck="${key}" data-cf="i2m" value="${r.i2m}"></td>
          <td><input type="number" step="any" class="table-input" data-ck="${key}" data-cf="i3m" value="${r.i3m}"></td>
          <td style="font-family:var(--font-mono);font-weight:700;">${sumOut.toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${Number(r.i1c).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${Number(r.i2c).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${Number(r.i3c).toFixed(2)}</td>
          <td style="font-family:var(--font-mono);">${err !== null ? `${err.toFixed(2)}%` : '—'}</td>
        </tr>
      `;
    }).join('');
    tbody.querySelectorAll('input[data-ck]').forEach((inp) => {
      inp.addEventListener('change', () => {
        state.kclRows[inp.dataset.ck][inp.dataset.cf] = inp.value;
        saveState(); renderKclTable();
      });
    });
  }

  function recordKclAt(eVal) {
    const [r1, r2] = state.kclR.map((n) => Math.max(1, Number(n) || 1));
    const i2c = (eVal / r1) * 1000;
    const i3c = (eVal / r2) * 1000;
    const i1c = i2c + i3c;
    const slot = Math.abs(eVal - 5) <= 2 ? 'v5' : 'v12';
    state.kclRows[slot] = {
      e: eVal,
      i1c: Number(i1c.toFixed(2)),
      i2c: Number(i2c.toFixed(2)),
      i3c: Number(i3c.toFixed(2)),
      i1m: Number((i1c * noise()).toFixed(2)),
      i2m: Number((i2c * noise()).toFixed(2)),
      i3m: Number((i3c * noise()).toFixed(2)),
    };
  }

  // ==================== 2-LOOP MATRIX SOLVER ====================
  function solveMesh() {
    const r11 = Number(document.getElementById('mR11').value);
    const r12 = Number(document.getElementById('mR12').value);
    const r21 = Number(document.getElementById('mR21').value);
    const r22 = Number(document.getElementById('mR22').value);
    const v1 = Number(document.getElementById('mV1').value);
    const v2 = Number(document.getElementById('mV2').value);
    const det = r11 * r22 - r12 * r21;
    const out = document.getElementById('meshResult');
    if (Math.abs(det) < 1e-9) {
      out.innerHTML = `<span style="color:var(--danger);">ไม่สามารถแก้สมการได้ (det = 0)</span>`;
      return;
    }
    const i1 = (v1 * r22 - r12 * v2) / det;
    const i2 = (r11 * v2 - v1 * r21) / det;
    out.innerHTML = `
      <div>I<sub>1</sub> = <strong>${i1.toFixed(4)} A</strong> (${(i1 * 1000).toFixed(2)} mA)</div>
      <div>I<sub>2</sub> = <strong>${i2.toFixed(4)} A</strong> (${(i2 * 1000).toFixed(2)} mA)</div>
      <div>I<sub>ร่วม (I₁+I₂)</sub> = <strong>${(i1 + i2).toFixed(4)} A</strong></div>
      <small style="color:var(--text-muted);font-family:var(--font-sans);">หมายเหตุ: ค่าลบแสดงว่าทิศกระแสจริงสวนทางกับที่สมมุติ</small>
    `;
  }

  function updateProgress() {
    let score = 0;
    const stuDone = state.student.name.trim() && state.student.id.trim();
    if (stuDone) score += 20;
    document.getElementById('dot-student').classList.toggle('done', Boolean(stuDone));

    const kvlOk = state.kvlRows.length >= 1;
    if (kvlOk) score += 40;
    document.getElementById('dot-kvl').classList.toggle('done', kvlOk);

    const kclDone = (state.kclRows.v5 ? 1 : 0) + (state.kclRows.v12 ? 1 : 0);
    score += Math.round((kclDone / 2) * 40);
    document.getElementById('dot-kcl').classList.toggle('done', kclDone === 2);

    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function syncFormFields() {
    document.querySelectorAll('[data-save]').forEach((el) => {
      const k = el.dataset.save;
      el.value = k.startsWith('student.') ? (state.student[k.split('.')[1]] || '') : (state[k] ?? '');
    });
  }

  function downloadFile(name, text, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    document.getElementById('kvlPowerSwitch').addEventListener('click', () => { state.kvlPowerOn = !state.kvlPowerOn; saveState(); renderKvl(); });
    document.getElementById('kvlESlider').addEventListener('input', (e) => { state.kvlE = Number(e.target.value); saveState(); renderKvl(); });
    document.querySelectorAll('[data-kvle]').forEach((b) => b.addEventListener('click', () => { state.kvlE = Number(b.dataset.kvle); saveState(); renderKvl(); }));
    ['kvlR1', 'kvlR2', 'kvlR3'].forEach((id, i) => document.getElementById(id).addEventListener('change', (e) => { state.kvlR[i] = Math.max(1, Number(e.target.value) || 1); saveState(); renderKvl(); }));
    document.getElementById('btnRecordKvl').addEventListener('click', () => {
      const [r1, r2, r3] = state.kvlR.map((n) => Math.max(1, Number(n) || 1));
      const rt = r1 + r2 + r3;
      const e = state.kvlPowerOn ? state.kvlE : 0;
      const v1c = e * (r1 / rt), v2c = e * (r2 / rt), v3c = e * (r3 / rt);
      state.kvlRows.push({
        e, v1c: Number(v1c.toFixed(2)), v2c: Number(v2c.toFixed(2)), v3c: Number(v3c.toFixed(2)),
        v1m: Number((v1c * noise()).toFixed(2)), v2m: Number((v2c * noise()).toFixed(2)), v3m: Number((v3c * noise()).toFixed(2)),
      });
      saveState(); renderKvlTable();
      showToast('บันทึกข้อมูล KVL ลงตารางที่ 1 แล้ว');
    });

    document.getElementById('btnKcl5').addEventListener('click', () => { state.kclE = 5; saveState(); renderKcl(); });
    document.getElementById('btnKcl12').addEventListener('click', () => { state.kclE = 12; saveState(); renderKcl(); });
    document.getElementById('kclESlider').addEventListener('input', (e) => { state.kclE = Number(e.target.value); saveState(); renderKcl(); });
    ['kclR1', 'kclR2'].forEach((id, i) => document.getElementById(id).addEventListener('change', (e) => { state.kclR[i] = Math.max(1, Number(e.target.value) || 1); saveState(); renderKcl(); }));
    document.getElementById('btnRecordKcl').addEventListener('click', () => { recordKclAt(state.kclE); saveState(); renderKclTable(); showToast(`บันทึกข้อมูล KCL ที่ ${state.kclE} V แล้ว`); });
    document.getElementById('btnSimKclBoth').addEventListener('click', () => { recordKclAt(5); recordKclAt(12); saveState(); renderKclTable(); showToast('จำลอง KCL ทั้ง 5 V และ 12 V แล้ว'); });

    document.getElementById('btnSolveMesh').addEventListener('click', solveMesh);

    document.getElementById('btnDemoAll').addEventListener('click', () => {
      state.kvlRows = [5, 12].map((e) => {
        const [r1, r2, r3] = state.kvlR;
        const rt = r1 + r2 + r3;
        const v1c = e * (r1 / rt), v2c = e * (r2 / rt), v3c = e * (r3 / rt);
        return { e, v1c: Number(v1c.toFixed(2)), v2c: Number(v2c.toFixed(2)), v3c: Number(v3c.toFixed(2)), v1m: Number((v1c * noise()).toFixed(2)), v2m: Number((v2c * noise()).toFixed(2)), v3m: Number((v3c * noise()).toFixed(2)) };
      });
      recordKclAt(5); recordKclAt(12);
      saveState(); renderKvl(); renderKcl();
      showToast('เติมข้อมูลตัวอย่าง KVL & KCL ครบแล้ว!');
    });

    document.querySelectorAll('[data-save]').forEach((el) => {
      el.addEventListener(el.type === 'date' ? 'change' : 'input', () => {
        const k = el.dataset.save;
        if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value;
        else state[k] = el.value;
        saveState();
      });
    });

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = [
        'ตารางที่ 1: KVL',
        'E (V),V1 ทดลอง,V2 ทดลอง,V3 ทดลอง,V1 คำนวณ,V2 คำนวณ,V3 คำนวณ',
        ...state.kvlRows.map((r) => `${r.e},${r.v1m},${r.v2m},${r.v3m},${r.v1c},${r.v2c},${r.v3c}`),
        '',
        'ตารางที่ 6.2: KCL',
        'E (V),I1 ทดลอง,I2 ทดลอง,I3 ทดลอง,I1 คำนวณ,I2 คำนวณ,I3 คำนวณ',
        ...['v5', 'v12'].filter((k) => state.kclRows[k]).map((k) => { const r = state.kclRows[k]; return `${r.e},${r.i1m},${r.i2m},${r.i3m},${r.i1c},${r.i2c},${r.i3c}`; }),
      ];
      downloadFile('lab3-kvl-kcl.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnExportJson').addEventListener('click', () => downloadFile('lab3-kvl-kcl.json', JSON.stringify(state, null, 2), 'application/json'));
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 3 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderKvl(); renderKcl(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderKvl();
  renderKcl();
  solveMesh();
  updateProgress();
})();
