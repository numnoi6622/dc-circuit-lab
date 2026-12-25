(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab6_v1';
  const LAB1_KEY = 'online_lab_workbook_lab1_v1';

  const defaultState = () => {
    let sharedStudent = { name: '', id: '', group: '', date: new Date().toISOString().slice(0, 10), instructor: '', partner: '' };
    try {
      const l1 = JSON.parse(localStorage.getItem(LAB1_KEY) || '{}');
      if (l1.student) sharedStudent = { ...sharedStudent, ...l1.student };
    } catch { /* ignore */ }
    return {
      student: sharedStudent,
      probeForward: true,
      diodeRows: [],
      diodeAnsA: '', diodeAnsB: '',
      topo: 'half', rVp: 12, rFreq: 50, rCap: 0, rLoad: 1000, vf: 0.7,
      rectRows: [],
      zVin: 12, zRs: 220, zVz: 5.1, zRL: 1000, zExtra500: false,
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
        diodeRows: Array.isArray(parsed.diodeRows) ? parsed.diodeRows : [],
        rectRows: Array.isArray(parsed.rectRows) ? parsed.rectRows : [],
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

  // ==================== EXP 3.1: DIODE POLARITY ====================
  function renderDiode() {
    const fwd = state.probeForward;
    document.getElementById('probeDotA').setAttribute('fill', fwd ? '#ef4444' : '#0f172a');
    document.getElementById('probeDotB').setAttribute('fill', fwd ? '#0f172a' : '#ef4444');
    document.getElementById('probeLblA').textContent = fwd ? 'สายแดง (+)' : 'สายดำ (−)';
    document.getElementById('probeLblA').setAttribute('fill', fwd ? '#dc2626' : '#0f172a');
    document.getElementById('probeLblB').textContent = fwd ? 'สายดำ (−)' : 'สายแดง (+)';
    document.getElementById('probeLblB').setAttribute('fill', fwd ? '#0f172a' : '#dc2626');
    document.getElementById('diodeMeterVal').textContent = fwd ? '24 Ω (ไบอัสตรง — นำกระแส)' : '∞ OL (ไบอัสกลับ — ไม่นำกระแส)';

    const tbody = document.getElementById('diodeTableBody');
    if (!state.diodeRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="4">กดบันทึกผลทั้งแบบตรงและแบบกลับ</td></tr>`;
      return;
    }
    tbody.innerHTML = state.diodeRows.map((r) => `
      <tr><td>${r.red}</td><td>${r.black}</td><td style="font-family:var(--font-mono);">${r.ohm}</td><td>${r.status}</td></tr>
    `).join('');
  }

  // ==================== EXP 3.2 - 3.4: RECTIFIER ====================
  function renderRectTopologySvg() {
    const g = document.getElementById('rectSvgTopoGroup');
    if (state.topo === 'half') {
      g.innerHTML = `
        <line x1="260" y1="78" x2="320" y2="78" stroke="#334155" stroke-width="4"/>
        <polygon points="320,62 320,94 352,78" fill="#0f172a"/>
        <line x1="352" y1="62" x2="352" y2="94" stroke="#0f172a" stroke-width="4"/>
        <line x1="352" y1="78" x2="470" y2="78" stroke="#334155" stroke-width="4"/>
        <line x1="260" y1="140" x2="260" y2="158" stroke="#334155" stroke-width="4"/>
        <line x1="260" y1="158" x2="470" y2="158" stroke="#334155" stroke-width="4"/>
        <text x="340" y="48" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="700">D1 (ครึ่งคลื่น)</text>
      `;
    } else if (state.topo === 'ct') {
      g.innerHTML = `
        <line x1="260" y1="78" x2="315" y2="68" stroke="#334155" stroke-width="4"/>
        <polygon points="315,54 315,82 344,68" fill="#0f172a"/>
        <line x1="344" y1="54" x2="344" y2="82" stroke="#0f172a" stroke-width="4"/>
        <line x1="344" y1="68" x2="470" y2="68" stroke="#334155" stroke-width="4"/>
        <line x1="260" y1="140" x2="315" y2="140" stroke="#334155" stroke-width="4"/>
        <polygon points="315,126 315,154 344,140" fill="#0f172a"/>
        <line x1="344" y1="126" x2="344" y2="154" stroke="#0f172a" stroke-width="4"/>
        <path d="M 344 140 L 405 140 L 405 68" fill="none" stroke="#334155" stroke-width="4"/>
        <line x1="194" y1="109" x2="470" y2="158" stroke="#16a34a" stroke-width="3" stroke-dasharray="5,4"/>
        <text x="340" y="42" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">D1, D2 (Center-Tap)</text>
      `;
    } else {
      g.innerHTML = `
        <polygon points="365,58 430,109 365,160 300,109" fill="#f1f5f9" stroke="#0284c7" stroke-width="3.5"/>
        <text x="365" y="106" text-anchor="middle" fill="#0c4a6e" font-size="11.5" font-weight="700">BRIDGE</text>
        <text x="365" y="121" text-anchor="middle" fill="#0369a1" font-size="10">4 Diodes</text>
        <path d="M 260 78 L 300 109 M 260 140 L 300 109" stroke="#334155" stroke-width="3.5"/>
        <path d="M 365 58 L 470 68 M 365 160 L 470 158" stroke="#334155" stroke-width="4"/>
      `;
    }
  }

  function simulateRectifier() {
    const vp = Math.max(0.5, Number(state.rVp) || 12);
    const f = Math.max(10, Number(state.rFreq) || 50);
    const cFarad = Math.max(0, Number(state.rCap) || 0) * 1e-6;
    const rl = Math.max(10, Number(state.rLoad) || 1000);
    const vfDrop = state.topo === 'bridge' ? state.vf * 2 : state.vf;
    const vOutPeak = Math.max(0, vp - vfDrop);
    const isFull = state.topo !== 'half';
    const fr = isFull ? 2 * f : f;

    const totalT = 2 / f; // show 2 full input cycles
    const N = 400;
    const dt = totalT / N;
    const vinArr = [];
    const voutArr = [];
    let vCap = 0;

    for (let i = 0; i <= N; i++) {
      const t = i * dt;
      const vin = vp * Math.sin(2 * Math.PI * f * t);
      const rawRect = isFull ? Math.max(0, Math.abs(vin) - vfDrop) : Math.max(0, vin - vfDrop);
      if (cFarad <= 0) {
        voutArr.push(rawRect);
      } else {
        const tau = rl * cFarad;
        vCap = vCap * Math.exp(-dt / tau);
        if (rawRect > vCap) vCap = rawRect;
        voutArr.push(vCap);
      }
      vinArr.push(vin);
    }

    // Use second cycle (steady-state) for DC & ripple calculation
    const halfIdx = Math.floor(N / 2);
    const steady = voutArr.slice(halfIdx);
    const vMin = Math.min(...steady);
    const vMax = Math.max(...steady);
    const vdc = steady.reduce((s, v) => s + v, 0) / steady.length;
    const vRipple = vMax - vMin;
    const vRmsTotal = Math.sqrt(steady.reduce((s, v) => s + v * v, 0) / steady.length);
    const vAcRms = Math.sqrt(Math.max(0, vRmsTotal * vRmsTotal - vdc * vdc));
    const rfPct = vdc > 0.01 ? (vAcRms / vdc) * 100 : 0;

    return { vp, f, fr, vOutPeak, vdc, vRipple, rfPct, vinArr, voutArr, totalT };
  }

  function renderRect() {
    document.querySelectorAll('[data-topo]').forEach((b) => b.classList.toggle('active', b.dataset.topo === state.topo));
    document.querySelectorAll('.chip[data-set-c]').forEach((ch) => ch.classList.toggle('active', Number(ch.dataset.setC) === Number(state.rCap)));
    const topoName = { half: 'ครึ่งคลื่น', ct: 'แทปกลาง', bridge: 'บริดจ์' }[state.topo];
    document.getElementById('statTopo').textContent = topoName;
    document.getElementById('rCap').value = state.rCap;

    renderRectTopologySvg();
    const sim = simulateRectifier();

    document.getElementById('rHudVin').textContent = `${sim.vp.toFixed(1)} Vp`;
    document.getElementById('rHudVout').textContent = `${sim.vOutPeak.toFixed(2)} Vp`;
    document.getElementById('rHudVdc').textContent = `${sim.vdc.toFixed(2)} V`;
    document.getElementById('rHudFr').textContent = `${sim.fr} Hz`;

    document.getElementById('mRectVp').textContent = `${sim.vOutPeak.toFixed(2)} V`;
    document.getElementById('mRectVdc').textContent = `${sim.vdc.toFixed(2)} V`;
    document.getElementById('mRectRipple').textContent = `${sim.vRipple.toFixed(2)} V`;
    document.getElementById('mRectRF').textContent = `${sim.rfPct.toFixed(1)}%`;

    document.getElementById('statVdc').textContent = `${sim.vdc.toFixed(2)} V`;
    document.getElementById('statRipple').textContent = `${sim.vRipple.toFixed(2)} V`;

    // Draw Oscilloscope
    const canvas = document.getElementById('rectScopeCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#041713';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) { const x = (W * i) / 10; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let j = 1; j < 8; j++) { const y = (H * j) / 8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.45)';
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();

    const midY = H / 2;
    const scaleY = (H * 0.42) / Math.max(sim.vp, 1);

    // CH1: Vin (yellow)
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    sim.vinArr.forEach((v, i) => {
      const x = (i / (sim.vinArr.length - 1)) * W;
      const y = midY - v * scaleY;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // CH2: Vout (cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    sim.voutArr.forEach((v, i) => {
      const x = (i / (sim.voutArr.length - 1)) * W;
      const y = midY - v * scaleY;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // VDC dashed green line
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(0, midY - sim.vdc * scaleY);
    ctx.lineTo(W, midY - sim.vdc * scaleY);
    ctx.stroke();
    ctx.setLineDash([]);

    renderRectTable();
  }

  function renderRectTable() {
    const tbody = document.getElementById('rectTableBody');
    if (!state.rectRows.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7">ยังไม่มีข้อมูล — ลองเลือก C = 0, 10, 100 µF แล้วกดบันทึก</td></tr>`;
      return;
    }
    tbody.innerHTML = state.rectRows.map((r, i) => `
      <tr>
        <td style="font-weight:600;">${r.topo}</td>
        <td style="font-family:var(--font-mono);">${r.cap} µF</td>
        <td style="font-family:var(--font-mono);">${r.vp.toFixed(2)} V</td>
        <td style="font-family:var(--font-mono);font-weight:700;">${r.vdc.toFixed(2)} V</td>
        <td style="font-family:var(--font-mono);">${r.ripple.toFixed(2)} V</td>
        <td style="font-family:var(--font-mono);">${r.rf.toFixed(1)}%</td>
        <td class="no-print"><button type="button" class="row-del-btn" data-del-rr="${i}">✕</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-del-rr]').forEach((b) => b.addEventListener('click', () => { state.rectRows.splice(Number(b.dataset.delRr), 1); saveState(); renderRectTable(); }));
  }

  // ==================== EXP 3.5: ZENER REGULATOR ====================
  function renderZener() {
    const vin = Math.max(0, Number(state.zVin) || 0);
    const rs = Math.max(1, Number(state.zRs) || 220);
    const vz = Math.max(1, Number(state.zVz) || 5.1);
    const rlBase = Math.max(1, Number(state.zRL) || 1000);
    const rl = state.zExtra500 ? (rlBase * 500) / (rlBase + 500) : rlBase;

    const vTh = vin * (rl / (rs + rl));
    let vOut = vTh;
    let iZ = 0;
    let regulating = false;
    if (vTh >= vz) {
      regulating = true;
      vOut = vz;
      const iS = (vin - vz) / rs;
      const iL = vz / rl;
      iZ = Math.max(0, iS - iL);
    }
    const iL = vOut / rl;
    const pZ = vOut * iZ;

    document.getElementById('zExtra500').checked = state.zExtra500;
    document.getElementById('zMVout').textContent = `${vOut.toFixed(2)} V`;
    document.getElementById('zMIl').textContent = `${(iL * 1000).toFixed(1)} mA`;
    document.getElementById('zMIz').textContent = `${(iZ * 1000).toFixed(1)} mA`;
    document.getElementById('zMPz').textContent = `${(pZ * 1000).toFixed(0)} mW`;

    const st = document.getElementById('zSvgStatus');
    st.textContent = regulating
      ? `สถานะ: ✓ ซีเนอร์กำลังรักษาระดับแรงดันคงที่ที่ ${vz.toFixed(1)} V (โหลดรวม = ${rl.toFixed(0)} Ω)`
      : `สถานะ: ✗ แรงดันตกคร่อมต่ำกว่า Vz (${vTh.toFixed(2)} V < ${vz.toFixed(1)} V) — ซีเนอร์ยังไม่ทำงาน`;
    st.setAttribute('fill', regulating ? '#15803d' : '#b45309');
  }

  function checkQuiz() {
    const fb = document.getElementById('fb-q2');
    if (!state.q2) { fb.textContent = ''; return; }
    const ok = state.q2 === 'rev';
    fb.textContent = ok ? '✓ ถูกต้อง! ซีเนอร์ไดโอดทำงานรักษาระดับแรงดันในย่านไบอัสกลับ (Reverse Breakdown)' : '✗ ยังไม่ถูกต้อง ซีเนอร์ไดโอดจะรักษาแรงดันคงที่ Vz เมื่อได้รับไบอัสกลับ';
    fb.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 15; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.diodeRows.length >= 2) score += 20; document.getElementById('dot-diode').classList.toggle('done', state.diodeRows.length >= 2);
    if (state.rectRows.length >= 3) score += 35; document.getElementById('dot-rect').classList.toggle('done', state.rectRows.length >= 3);
    document.getElementById('dot-zener').classList.add('done');
    const qOk = state.q1.trim().length > 3 && state.q2 && state.conclusion.trim().length > 5;
    if (qOk) score += 30; document.getElementById('dot-quiz').classList.toggle('done', qOk);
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
    document.getElementById('rVp').value = state.rVp;
    document.getElementById('rFreq').value = state.rFreq;
    document.getElementById('rCap').value = state.rCap;
    document.getElementById('rLoad').value = state.rLoad;
    document.getElementById('diodeTypeSel').value = String(state.vf);
    document.getElementById('zVin').value = state.zVin;
    document.getElementById('zRs').value = state.zRs;
    document.getElementById('zVz').value = state.zVz;
    document.getElementById('zRL').value = state.zRL;
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    document.getElementById('btnSwapProbe').addEventListener('click', () => { state.probeForward = !state.probeForward; saveState(); renderDiode(); });
    document.getElementById('btnRecordDiode').addEventListener('click', () => {
      state.diodeRows.push(state.probeForward
        ? { red: 'ก', black: 'ข', ohm: '24 Ω', status: 'นำกระแส (Forward)' }
        : { red: 'ข', black: 'ก', ohm: '∞ (OL)', status: 'ไม่นำกระแส (Reverse)' });
      saveState(); renderDiode(); showToast('บันทึกผลทดสอบขั้วไดโอดแล้ว');
    });

    document.querySelectorAll('[data-topo]').forEach((b) => b.addEventListener('click', () => { state.topo = b.dataset.topo; saveState(); renderRect(); }));
    document.querySelectorAll('.chip[data-set-c]').forEach((ch) => ch.addEventListener('click', () => { state.rCap = Number(ch.dataset.setC); saveState(); renderRect(); }));
    ['rVp', 'rFreq', 'rCap', 'rLoad'].forEach((id) => document.getElementById(id).addEventListener('input', (e) => { state[id] = Number(e.target.value); saveState(); renderRect(); }));
    document.getElementById('diodeTypeSel').addEventListener('change', (e) => { state.vf = Number(e.target.value); saveState(); renderRect(); });

    document.getElementById('btnRecordRect').addEventListener('click', () => {
      const sim = simulateRectifier();
      const topoName = { half: 'ครึ่งคลื่น', ct: 'แทปกลาง', bridge: 'บริดจ์' }[state.topo];
      state.rectRows.push({ topo: topoName, cap: state.rCap, vp: sim.vOutPeak, vdc: sim.vdc, ripple: sim.vRipple, rf: sim.rfPct });
      saveState(); renderRectTable(); showToast('บันทึกผลการทดลองวงจรเรียงกระแสแล้ว');
    });

    ['zVin', 'zRs', 'zVz', 'zRL'].forEach((id) => document.getElementById(id).addEventListener('input', (e) => { state[id] = Number(e.target.value); saveState(); renderZener(); }));
    document.getElementById('zExtra500').addEventListener('change', (e) => { state.zExtra500 = e.target.checked; saveState(); renderZener(); });

    document.getElementById('btnCheckQuiz').addEventListener('click', () => {
      checkQuiz();
      const fb = document.getElementById('fb-diode');
      if (state.diodeAnsA && state.diodeAnsB) {
        const ok = state.diodeAnsA === 'anode' && state.diodeAnsB === 'cathode';
        fb.textContent = ok ? '✓ ถูกต้อง! ขั้ว ก = แอโนด (P), ขั้ว ข = แคโทด (N)' : '✗ ลองสลับอีกครั้ง เมื่อสายแดงต่อ ก และสายดำต่อ ข จะนำกระแส';
        fb.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
      }
    });

    document.getElementById('btnDemoAll').addEventListener('click', () => {
      state.diodeRows = [
        { red: 'ก', black: 'ข', ohm: '24 Ω', status: 'นำกระแส (Forward)' },
        { red: 'ข', black: 'ก', ohm: '∞ (OL)', status: 'ไม่นำกระแส (Reverse)' },
      ];
      state.rectRows = [];
      ['half', 'bridge'].forEach((tp) => {
        [0, 10, 100].forEach((c) => {
          const prevT = state.topo, prevC = state.rCap;
          state.topo = tp; state.rCap = c;
          const sim = simulateRectifier();
          state.rectRows.push({ topo: tp === 'half' ? 'ครึ่งคลื่น' : 'บริดจ์', cap: c, vp: sim.vOutPeak, vdc: sim.vdc, ripple: sim.vRipple, rf: sim.rfPct });
          state.topo = prevT; state.rCap = prevC;
        });
      });
      saveState(); renderDiode(); renderRect(); showToast('เติมข้อมูลตัวอย่างครบทั้งใบงานที่ 6 แล้ว!');
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'radio' || el.type === 'date' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = ['วงจร,C (µF),Vout(peak),VDC,Vripple,Ripple(%)', ...state.rectRows.map((r) => `${r.topo},${r.cap},${r.vp.toFixed(2)},${r.vdc.toFixed(2)},${r.ripple.toFixed(2)},${r.rf.toFixed(1)}`)];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab6-rectifier.csv'; document.body.appendChild(a); a.click(); a.remove();
      showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 6 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); syncFormFields(); renderDiode(); renderRect(); renderZener(); updateProgress();
    });
  }

  syncFormFields();
  bindEvents();
  renderDiode();
  renderRect();
  renderZener();
  updateProgress();
})();
