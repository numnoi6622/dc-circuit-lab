(() => {
  'use strict';

  const STORAGE_KEY = 'online_lab_workbook_lab10_v1';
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
      km1: false,
      km2: false,
      tripped: false,
      logs: [],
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
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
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
  function setMsg(msg, color = '#b45309') {
    const el = document.getElementById('interlockMsg');
    el.textContent = msg;
    el.style.color = color;
  }
  function logEvent(action) {
    const dir = state.tripped ? 'TRIP (หยุด)' : state.km1 ? 'FWD ↻ (หมุนขวา)' : state.km2 ? 'REV ↺ (หมุนซ้าย)' : 'STOP';
    state.logs.push({
      action,
      q1: state.cbOn ? 'ON' : 'OFF',
      km1: state.km1 ? 'ON' : 'OFF',
      km2: state.km2 ? 'ON' : 'OFF',
      lamps: `${state.km1 ? 'H1' : '-'}/${state.km2 ? 'H2' : '-'}/${state.tripped ? 'H3' : '-'}`,
      dir,
    });
    if (state.logs.length > 20) state.logs.shift();
  }

  // ==================== MOTOR ROTATION ANIMATION ====================
  let rotorAngle = 0;
  let lastTs = 0;
  function animateMotor(ts) {
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (state.cbOn && !state.tripped) {
      if (state.km1) rotorAngle += dt * 240; // CW
      else if (state.km2) rotorAngle -= dt * 240; // CCW
    }
    const r = document.getElementById('motorRotor');
    if (r) r.setAttribute('transform', `translate(140,356) rotate(${rotorAngle})`);
    requestAnimationFrame(animateMotor);
  }

  // ==================== RENDER SCHEMATICS ====================
  function renderPowerSvg() {
    const pwr = state.cbOn;
    const c1 = pwr ? '#dc2626' : '#94a3b8';
    const c2 = pwr ? '#eab308' : '#94a3b8';
    const c3 = pwr ? '#0284c7' : '#94a3b8';
    const m1 = state.km1 && pwr && !state.tripped;
    const m2 = state.km2 && pwr && !state.tripped;

    const lines = document.getElementById('pwrLinesGroup');
    lines.innerHTML = `
      <!-- Top feed to Q1 -->
      <line x1="80" y1="26" x2="80" y2="54" stroke="${c1}" stroke-width="3.5"/>
      <line x1="140" y1="26" x2="140" y2="54" stroke="${c2}" stroke-width="3.5"/>
      <line x1="200" y1="26" x2="200" y2="54" stroke="${c3}" stroke-width="3.5"/>
      <!-- Q1 to KM1 -->
      <line x1="80" y1="86" x2="80" y2="138" stroke="${pwr ? '#dc2626' : '#cbd5e1'}" stroke-width="3.5"/>
      <line x1="140" y1="86" x2="140" y2="138" stroke="${pwr ? '#eab308' : '#cbd5e1'}" stroke-width="3.5"/>
      <line x1="200" y1="86" x2="200" y2="138" stroke="${pwr ? '#0284c7' : '#cbd5e1'}" stroke-width="3.5"/>
      <!-- Feed branch to KM2 (top) -->
      <path d="M 80 104 L 256 104 L 256 138" fill="none" stroke="${pwr ? '#dc2626' : '#cbd5e1'}" stroke-width="2.5"/>
      <path d="M 140 112 L 295 112 L 295 138" fill="none" stroke="${pwr ? '#eab308' : '#cbd5e1'}" stroke-width="2.5"/>
      <path d="M 200 120 L 334 120 L 334 138" fill="none" stroke="${pwr ? '#0284c7' : '#cbd5e1'}" stroke-width="2.5"/>
      <!-- KM1 to FR1 & Motor -->
      <line x1="80" y1="178" x2="80" y2="308" stroke="${m1 || m2 ? '#dc2626' : '#cbd5e1'}" stroke-width="3.5"/>
      <line x1="140" y1="178" x2="140" y2="308" stroke="${m1 || m2 ? '#eab308' : '#cbd5e1'}" stroke-width="3.5"/>
      <line x1="200" y1="178" x2="200" y2="308" stroke="${m1 || m2 ? '#0284c7' : '#cbd5e1'}" stroke-width="3.5"/>
      <!-- KM2 Phase Swap Output (L1 -> W1, L2 -> V1, L3 -> U1) -->
      <path d="M 256 178 L 256 226 L 200 226" fill="none" stroke="${m2 ? '#dc2626' : '#cbd5e1'}" stroke-width="2.5"/>
      <path d="M 295 178 L 295 232 L 140 232" fill="none" stroke="${m2 ? '#eab308' : '#cbd5e1'}" stroke-width="2.5"/>
      <path d="M 334 178 L 334 238 L 80 238" fill="none" stroke="${m2 ? '#0284c7' : '#cbd5e1'}" stroke-width="2.5"/>
    `;

    // Contact bars
    document.getElementById('pwrQ1Contacts').innerHTML = [80, 140, 200].map((x) =>
      `<line x1="${x}" y1="84" x2="${state.cbOn ? x : x - 12}" y2="58" stroke="${state.cbOn ? '#0284c7' : '#64748b'}" stroke-width="3.5" stroke-linecap="round"/>`
    ).join('');
    document.getElementById('pwrKM1Contacts').innerHTML = [80, 140, 200].map((x) =>
      `<line x1="${x}" y1="174" x2="${state.km1 ? x : x - 11}" y2="144" stroke="${state.km1 ? '#16a34a' : '#64748b'}" stroke-width="3.5" stroke-linecap="round"/>`
    ).join('');
    document.getElementById('pwrKM2Contacts').innerHTML = [256, 295, 334].map((x) =>
      `<line x1="${x}" y1="174" x2="${state.km2 ? x : x - 10}" y2="144" stroke="${state.km2 ? '#d97706' : '#64748b'}" stroke-width="3.5" stroke-linecap="round"/>`
    ).join('');
  }

  function renderControlSvg() {
    const live = state.cbOn;
    const afterFR = live && !state.tripped;
    const km1Active = afterFR && state.km1;
    const km2Active = afterFR && state.km2;

    const col = (on) => (on ? '#dc2626' : '#94a3b8');
    document.getElementById('ctlDynamicGroup').innerHTML = `
      <!-- FR1 95-96 NC -->
      <line x1="90" y1="28" x2="90" y2="54" stroke="${col(live)}" stroke-width="3"/>
      <line x1="90" y1="86" x2="${state.tripped ? 76 : 90}" y2="54" stroke="${state.tripped ? '#dc2626' : '#15803d'}" stroke-width="3.5"/>
      <text x="108" y="74" font-size="10.5" font-weight="700" fill="#991b1b">FR1 (95-96)</text>
      <!-- S0 Stop NC -->
      <line x1="90" y1="86" x2="90" y2="112" stroke="${col(afterFR)}" stroke-width="3"/>
      <line x1="90" y1="142" x2="90" y2="112" stroke="#15803d" stroke-width="3.5"/>
      <text x="108" y="130" font-size="10.5" font-weight="700" fill="#b91c1c">S0 STOP (NC)</text>
      <!-- Branch bus -->
      <line x1="90" y1="142" x2="290" y2="142" stroke="${col(afterFR)}" stroke-width="3"/>

      <!-- FWD Branch (KM1) -->
      <line x1="90" y1="142" x2="90" y2="176" stroke="${col(afterFR)}" stroke-width="3"/>
      <rect x="66" y="176" width="48" height="28" rx="5" fill="${km1Active ? '#dcfce7' : '#fff'}" stroke="#16a34a" stroke-width="2"/>
      <text x="90" y="194" text-anchor="middle" font-size="10" font-weight="700">S1 NO</text>
      <!-- Self-holding KM1 13-14 -->
      <path d="M 90 162 L 154 162 L 154 176 M 154 204 L 154 218 L 90 218" fill="none" stroke="${col(km1Active)}" stroke-width="2.5"/>
      <rect x="130" y="176" width="48" height="28" rx="5" fill="${state.km1 ? '#dcfce7' : '#fff'}" stroke="#16a34a" stroke-width="2"/>
      <text x="154" y="194" text-anchor="middle" font-size="9.5" font-weight="700">KM1 13-14</text>
      <!-- Interlock KM2 21-22 NC -->
      <line x1="90" y1="204" x2="90" y2="250" stroke="${col(km1Active)}" stroke-width="3"/>
      <rect x="62" y="250" width="56" height="28" rx="5" fill="${state.km2 ? '#fee2e2' : '#fff'}" stroke="#d97706" stroke-width="2"/>
      <text x="90" y="268" text-anchor="middle" font-size="9.5" font-weight="700">KM2 21-22</text>
      <!-- KM1 Coil -->
      <line x1="90" y1="278" x2="90" y2="322" stroke="${col(km1Active)}" stroke-width="3"/>
      <rect x="62" y="322" width="56" height="36" rx="6" fill="${km1Active ? '#22c55e' : '#e2e8f0'}" stroke="#15803d" stroke-width="2.5"/>
      <text x="90" y="344" text-anchor="middle" font-size="11" font-weight="700" fill="${km1Active ? '#fff' : '#0f172a'}">KM1</text>
      <line x1="90" y1="358" x2="90" y2="402" stroke="${col(km1Active)}" stroke-width="3"/>

      <!-- REV Branch (KM2) -->
      <line x1="250" y1="142" x2="250" y2="176" stroke="${col(afterFR)}" stroke-width="3"/>
      <rect x="226" y="176" width="48" height="28" rx="5" fill="${km2Active ? '#fef3c7' : '#fff'}" stroke="#d97706" stroke-width="2"/>
      <text x="250" y="194" text-anchor="middle" font-size="10" font-weight="700">S2 NO</text>
      <!-- Self-holding KM2 13-14 -->
      <path d="M 250 162 L 314 162 L 314 176 M 314 204 L 314 218 L 250 218" fill="none" stroke="${col(km2Active)}" stroke-width="2.5"/>
      <rect x="290" y="176" width="48" height="28" rx="5" fill="${state.km2 ? '#fef3c7' : '#fff'}" stroke="#d97706" stroke-width="2"/>
      <text x="314" y="194" text-anchor="middle" font-size="9.5" font-weight="700">KM2 13-14</text>
      <!-- Interlock KM1 21-22 NC -->
      <line x1="250" y1="204" x2="250" y2="250" stroke="${col(km2Active)}" stroke-width="3"/>
      <rect x="222" y="250" width="56" height="28" rx="5" fill="${state.km1 ? '#fee2e2' : '#fff'}" stroke="#16a34a" stroke-width="2"/>
      <text x="250" y="268" text-anchor="middle" font-size="9.5" font-weight="700">KM1 21-22</text>
      <!-- KM2 Coil -->
      <line x1="250" y1="278" x2="250" y2="322" stroke="${col(km2Active)}" stroke-width="3"/>
      <rect x="222" y="322" width="56" height="36" rx="6" fill="${km2Active ? '#f59e0b' : '#e2e8f0'}" stroke="#b45309" stroke-width="2.5"/>
      <text x="250" y="344" text-anchor="middle" font-size="11" font-weight="700" fill="${km2Active ? '#fff' : '#0f172a'}">KM2</text>
      <line x1="250" y1="358" x2="250" y2="402" stroke="${col(km2Active)}" stroke-width="3"/>

      <!-- Fault Lamp H3 (FR1 97-98 NO) -->
      <line x1="378" y1="28" x2="378" y2="112" stroke="${col(live)}" stroke-width="2.5"/>
      <rect x="350" y="112" width="56" height="26" rx="5" fill="${state.tripped ? '#fee2e2' : '#fff'}" stroke="#dc2626" stroke-width="2"/>
      <text x="378" y="129" text-anchor="middle" font-size="9.5" font-weight="700">97-98 NO</text>
      <line x1="378" y1="138" x2="378" y2="322" stroke="${col(state.tripped && live)}" stroke-width="2.5"/>
      <circle cx="378" cy="340" r="18" fill="${state.tripped && live ? '#ef4444' : '#e2e8f0'}" stroke="#991b1b" stroke-width="2"/>
      <text x="378" y="344" text-anchor="middle" font-size="10.5" font-weight="700" fill="${state.tripped && live ? '#fff' : '#0f172a'}">H3</text>
      <line x1="378" y1="358" x2="378" y2="402" stroke="${col(state.tripped && live)}" stroke-width="2.5"/>
    `;
  }

  function renderAll() {
    document.getElementById('btnCB').textContent = `Q1: ${state.cbOn ? 'ON' : 'OFF'}`;
    document.getElementById('btnCB').classList.toggle('on', state.cbOn);
    document.getElementById('bulbH1').classList.toggle('on', state.cbOn && state.km1 && !state.tripped);
    document.getElementById('bulbH2').classList.toggle('on', state.cbOn && state.km2 && !state.tripped);
    document.getElementById('bulbH3').classList.toggle('on', state.cbOn && state.tripped);

    const status = state.tripped ? 'TRIP (FAULT)' : state.km1 ? 'FWD ↻' : state.km2 ? 'REV ↺' : 'STOP';
    document.getElementById('statMotor').textContent = status;
    document.getElementById('motorDirText').textContent = `M 3~ : ${status}`;
    document.getElementById('statKm').textContent = `${state.km1 ? 'ON' : 'OFF'} / ${state.km2 ? 'ON' : 'OFF'}`;
    document.getElementById('pwrBadge').textContent = state.cbOn ? '380V ON' : 'OFF';
    document.getElementById('ctlBadge').textContent = state.tripped ? 'TRIPPED' : state.km1 ? 'FWD ACTIVE' : state.km2 ? 'REV ACTIVE' : 'STANDBY';
    document.getElementById('statLog').textContent = `${state.logs.length} ครั้ง`;

    renderPowerSvg();
    renderControlSvg();

    const tbody = document.getElementById('logTableBody');
    if (!state.logs.length) { tbody.innerHTML = `<tr class="empty-row"><td colspan="7">ยังไม่มีเหตุการณ์ — ลองกดปุ่มควบคุมด้านบน</td></tr>`; }
    else {
      tbody.innerHTML = state.logs.map((l, i) => `
        <tr>
          <td>${i + 1}</td>
          <td style="text-align:left;font-weight:600;">${l.action}</td>
          <td>${l.q1}</td><td>${l.km1}</td><td>${l.km2}</td>
          <td style="font-family:var(--font-mono);">${l.lamps}</td>
          <td style="font-weight:700;">${l.dir}</td>
        </tr>
      `).join('');
    }
  }

  function updateProgress() {
    let score = 0;
    const stu = state.student.name.trim() && state.student.id.trim();
    if (stu) score += 15; document.getElementById('dot-student').classList.toggle('done', Boolean(stu));
    if (state.logs.length >= 4) score += 55;
    document.getElementById('dot-sim').classList.toggle('done', state.logs.length >= 4);
    document.getElementById('dot-table').classList.toggle('done', state.logs.length >= 4);
    const qOk = state.q1 && state.q2.trim().length > 5 && state.conclusion.trim().length > 5;
    if (qOk) score += 30; document.getElementById('dot-quiz').classList.toggle('done', qOk);
    document.getElementById('progressPct').textContent = `${score}%`;
    document.getElementById('progressFill').style.width = `${score}%`;
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

    document.getElementById('btnCB').addEventListener('click', () => {
      state.cbOn = !state.cbOn;
      if (!state.cbOn) { state.km1 = false; state.km2 = false; setMsg('ตัดเบรกเกอร์ Q1 — ไม่มีไฟเลี้ยงวงจร', '#64748b'); }
      else setMsg('จ่ายไฟ Q1 ON — พร้อมกด S1 (FWD) หรือ S2 (REV)', '#15803d');
      logEvent(state.cbOn ? 'เปิดเบรกเกอร์ Q1 (ON)' : 'ปิดเบรกเกอร์ Q1 (OFF)');
      saveState(); renderAll();
    });

    document.getElementById('btnS0').addEventListener('click', () => {
      state.km1 = false; state.km2 = false;
      setMsg('กด S0 (STOP) — ตัดคอยล์ KM1 / KM2 มอเตอร์หยุดหมุน', '#0369a1');
      logEvent('กดปุ่ม S0 (STOP)');
      saveState(); renderAll();
    });

    document.getElementById('btnS1').addEventListener('click', () => {
      if (!state.cbOn) return setMsg('กรุณาเปิดเบรกเกอร์ Q1 ก่อน!', '#dc2626');
      if (state.tripped) return setMsg('FR1 ตัดวงจรอยู่! กรุณากด RESET FR1 ก่อน', '#dc2626');
      if (state.km2) { setMsg('⚠ Interlock KM2(21-22) เปิดอยู่! ต้องกด S0 หยุดก่อนกลับทาง', '#d97706'); logEvent('ลองกด S1 ขณะหมุนซ้าย (ถูก Interlock ป้องกัน)'); saveState(); renderAll(); return; }
      state.km1 = true;
      setMsg('KM1 ทำงาน (Self-holding 13–14) — มอเตอร์หมุนขวา FWD ↻', '#15803d');
      logEvent('กดปุ่ม S1 (FORWARD)');
      saveState(); renderAll();
    });

    document.getElementById('btnS2').addEventListener('click', () => {
      if (!state.cbOn) return setMsg('กรุณาเปิดเบรกเกอร์ Q1 ก่อน!', '#dc2626');
      if (state.tripped) return setMsg('FR1 ตัดวงจรอยู่! กรุณากด RESET FR1 ก่อน', '#dc2626');
      if (state.km1) { setMsg('⚠ Interlock KM1(21-22) เปิดอยู่! ต้องกด S0 หยุดก่อนกลับทาง', '#d97706'); logEvent('ลองกด S2 ขณะหมุนขวา (ถูก Interlock ป้องกัน)'); saveState(); renderAll(); return; }
      state.km2 = true;
      setMsg('KM2 ทำงาน (สลับเฟส L1↔L3) — มอเตอร์หมุนซ้าย REV ↺', '#b45309');
      logEvent('กดปุ่ม S2 (REVERSE)');
      saveState(); renderAll();
    });

    document.getElementById('btnTrip').addEventListener('click', () => {
      state.tripped = true; state.km1 = false; state.km2 = false;
      setMsg('⚡ OVERLOAD! FR1 (95-96) ตัดวงจรควบคุม ไฟแดง H3 ติด', '#dc2626');
      logEvent('จำลอง Overload Trip (FR1)');
      saveState(); renderAll();
    });

    document.getElementById('btnResetFR').addEventListener('click', () => {
      state.tripped = false;
      setMsg('รีเซ็ต FR1 เรียบร้อยแล้ว — สามารถเริ่มสั่งงานใหม่ได้', '#0f766e');
      logEvent('กด RESET FR1');
      saveState(); renderAll();
    });

    document.getElementById('btnClearLog').addEventListener('click', () => { state.logs = []; saveState(); renderAll(); });

    document.getElementById('btnCheckQuiz').addEventListener('click', () => {
      const fb = document.getElementById('fb-q1');
      if (!state.q1) return;
      const ok = state.q1 === 'interlock';
      fb.textContent = ok ? '✓ ถูกต้อง! ป้องกัน KM1 และ KM2 ทำงานพร้อมกันซึ่งจะทำให้เกิดการลัดวงจรระหว่างเฟส' : '✗ ยังไม่ถูกต้อง — หน้าสัมผัส NC 21-22 ใช้ทำ Electrical Interlock';
      fb.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    });

    document.querySelectorAll('[data-save]').forEach((el) => el.addEventListener(el.type === 'radio' || el.type === 'date' ? 'change' : 'input', () => {
      const k = el.dataset.save;
      if (k.startsWith('student.')) state.student[k.split('.')[1]] = el.value; else state[k] = el.value;
      saveState();
    }));

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const lines = ['ลำดับ,เหตุการณ์,Q1,KM1,KM2,Lamps,ทิศทางการหมุน', ...state.logs.map((l, i) => `${i + 1},"${l.action}",${l.q1},${l.km1},${l.km2},${l.lamps},"${l.dir}"`)];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'lab10-motor-fwd-rev.csv'; document.body.appendChild(a); a.click(); a.remove();
    });
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!confirm('ต้องการล้างข้อมูลใบงานที่ 10 ทั้งหมดใช่หรือไม่?')) return;
      localStorage.removeItem(STORAGE_KEY); state = defaultState(); renderAll(); updateProgress();
    });
  }

  document.querySelectorAll('[data-save]').forEach((el) => {
    const k = el.dataset.save;
    if (k.startsWith('student.')) el.value = state.student[k.split('.')[1]] || '';
    else if (el.type === 'radio') el.checked = state[k] === el.value;
    else el.value = state[k] ?? '';
  });

  bindEvents();
  renderAll();
  updateProgress();
  requestAnimationFrame(animateMotor);
})();
