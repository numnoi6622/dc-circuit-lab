(() => {
  'use strict';

  const ASSIGNMENTS = {
    'index.html': { title: 'ใบงานที่ 1: รหัสสีตัวต้านทานและกฎของโอห์ม', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11839' },
    'lab2.html':  { title: 'ใบงานที่ 2: วงจรอนุกรม วงจรขนาน และวงจรผสม', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11840' },
    'lab3.html':  { title: 'ใบงานที่ 3: กฎของเคอร์ชอฟฟ์ (KVL / KCL)', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11841' },
    'lab4.html':  { title: 'ใบงานที่ 4: การแบ่งแรงดันไฟฟ้า (Loading Effect) และกระแสไฟฟ้า', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11842' },
    'lab5.html':  { title: 'ใบงานที่ 5: การวัดไฟฟ้ากระแสสลับ (AC Measurement)', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11843' },
    'lab6.html':  { title: 'ใบงานที่ 6: วงจรแปลงไฟฟ้ากระแสสลับเป็นไฟตรง (Rectifier Circuits)', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11844' },
    'lab7.html':  { title: 'ใบงานที่ 7: การวัดในวงจร AC 1 เฟส และการปรับปรุง Power Factor', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11845' },
    'lab8.html':  { title: 'ใบงานที่ 8: หม้อแปลงไฟฟ้า (Transformer)', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11846' },
    'lab9.html':  { title: 'ใบงานที่ 9: ระบบไฟฟ้ากระแสสลับ 3 เฟส (Wye / Delta)', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11847' },
    'lab10.html': { title: 'ใบงานที่ 10: การควบคุมทิศทางการหมุนมอเตอร์เหนี่ยวนำ 3 เฟส', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11848' },
    'lab11.html': { title: 'ใบงานที่ 11: การสตาร์ทมอเตอร์ 3 เฟสแบบ Star–Delta (Y–Δ)', url: 'https://moodle.rmutl.ac.th/mod/assign/view.php?id=11850' },
  };

  const pageName = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const info = ASSIGNMENTS[pageName] || ASSIGNMENTS['index.html'];

  // Inject button into topbar-actions
  const actions = document.querySelector('.topbar-actions');
  if (actions && !document.getElementById('btnSubmitMoodle')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnSubmitMoodle';
    btn.className = 'btn btn-moodle btn-sm';
    btn.textContent = '📤 ส่งใบงาน Moodle';
    btn.title = 'บันทึก PDF และเปิดหน้าส่งงานใน RMUTL Moodle';
    actions.appendChild(btn);
  }

  // Create modal
  const backdrop = document.createElement('div');
  backdrop.className = 'moodle-modal-backdrop no-print';
  backdrop.id = 'moodleModal';
  backdrop.innerHTML = `
    <div class="moodle-modal" role="dialog" aria-modal="true" aria-labelledby="moodleModalTitle">
      <h3 id="moodleModalTitle">📤 ส่งใบงานเข้า RMUTL Moodle</h3>
      <p><strong>${info.title}</strong><br>ทำตาม 3 ขั้นตอนสั้น ๆ เพื่ออัปโหลดไฟล์ส่งอาจารย์ในระบบ Moodle</p>

      <div class="moodle-step-card">
        <div>
          <strong>ขั้นตอนที่ 1: บันทึกเป็นไฟล์ PDF</strong>
          <small>ในหน้าพิมพ์ให้เลือกปลายทางเป็น "Save as PDF"</small>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="mdlBtnPdf">🖨️ Save PDF</button>
      </div>

      <div class="moodle-step-card" id="mdlCsvCard">
        <div>
          <strong>ขั้นตอนที่ 2: ดาวน์โหลดข้อมูล CSV (ตัวเลือก)</strong>
          <small>สำหรับแนบตารางผลการทดลองเพิ่มเติม</small>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="mdlBtnCsv">📊 CSV</button>
      </div>

      <div class="moodle-step-card" style="border-color:#fdba74;background:#fff7ed;">
        <div>
          <strong>ขั้นตอนที่ 3: อัปโหลดไฟล์ใน Moodle</strong>
          <small>เปิดหน้า Assignment ของใบงานนี้โดยตรง</small>
        </div>
        <a href="${info.url}" target="_blank" rel="noopener noreferrer" class="btn btn-moodle btn-sm">เปิด Moodle ↗</a>
      </div>

      <div style="text-align:right;margin-top:12px;">
        <button type="button" class="btn btn-ghost btn-sm" id="mdlBtnClose">ปิดหน้าต่าง</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const hasCsv = Boolean(document.getElementById('btnExportCsv'));
  if (!hasCsv) {
    const csvCard = document.getElementById('mdlCsvCard');
    if (csvCard) csvCard.style.display = 'none';
  }

  const openModal = () => backdrop.classList.add('open');
  const closeModal = () => backdrop.classList.remove('open');

  document.getElementById('btnSubmitMoodle')?.addEventListener('click', openModal);
  document.getElementById('mdlBtnClose')?.addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
  document.getElementById('mdlBtnPdf')?.addEventListener('click', () => window.print());
  document.getElementById('mdlBtnCsv')?.addEventListener('click', () => document.getElementById('btnExportCsv')?.click());
})();
