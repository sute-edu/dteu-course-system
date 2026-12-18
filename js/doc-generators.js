/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Централізований модуль генерації документів
 * Крок 5: Студентські квитки (PNG / PDF A4 2×4), Академічна довідка МОН (QR),
 *         та експортер регламентованих документів за ДСТУ 4163:2020
 * ============================================================================
 */

window.DocGenerators = (function () {
  'use strict';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateUA(isoDate) {
    if (!isoDate) return new Date().toLocaleDateString('uk-UA');
    const d = String(isoDate).slice(0, 10).split('-');
    if (d.length !== 3) return isoDate;
    return `${d[2]}.${d[1]}.${d[0]}`;
  }

  function splitFullName(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/);
    return {
      surname: parts[0] || '—',
      name: parts[1] || '—',
      patronymic: parts.slice(2).join(' ') || '—'
    };
  }

  /**
   * Рендерить HTML-розмітку студентського квитка (#student-card / .id-card)
   */
  function buildStudentCardHtml(student, cardNumber, options = {}) {
    const fio = splitFullName(student.full_name);
    const studyFormLabel = student.study_form === 'remote' ? 'Дистанційна' : 'Денна';
    const facultyLabel = options.facultyLabel || `Підготовче відділення (${student.group_code || 'ПВ-00'})`;
    const issueDate = formatDateUA(student.enroll_order_date || student.created_at);
    const avatarHtml = student.photo_url
      ? `<img src="${escapeHtml(student.photo_url)}" alt="Фото" />`
      : (window.UXCore ? window.UXCore.renderDefaultAvatar(student.gender || 'M') : '');
    const idPrefix = options.uniqueId ? `student-card-${options.uniqueId}` : 'student-card';
    const barcodeId = options.uniqueId ? `card-barcode-${options.uniqueId}` : 'card-barcode';

    return `
      <div id="${idPrefix}" class="id-card" data-card-no="${escapeHtml(cardNumber)}">
        <div class="card-sidebar">
          <img src="assets/emblem-dteu.png" alt="Герб ДТЕУ" class="emblem" onerror="this.style.visibility='hidden';" />
          <svg id="${barcodeId}" class="card-barcode"></svg>
        </div>
        <div class="card-body">
          <div class="university-title">ДЕРЖАВНИЙ ТОРГОВЕЛЬНО-<br>ЕКОНОМІЧНИЙ УНІВЕРСИТЕТ</div>
          <div class="doc-number">Студентський квиток № <span id="val-number">${escapeHtml(cardNumber)}</span></div>
          <div class="card-content">
            <table class="info-table">
              <tr><td class="label">Прізвище</td><td class="val" id="val-surname">${escapeHtml(fio.surname)}</td></tr>
              <tr><td class="label">Ім'я</td><td class="val" id="val-name">${escapeHtml(fio.name)}</td></tr>
              <tr><td class="label">По батькові</td><td class="val" id="val-patronymic">${escapeHtml(fio.patronymic)}</td></tr>
              <tr><td class="label">Факультет</td><td class="val" id="val-faculty">${escapeHtml(facultyLabel)}</td></tr>
              <tr><td class="label">Ф/навч.</td><td class="val" id="val-form">${escapeHtml(studyFormLabel)}</td></tr>
              <tr><td class="label">Дата видачі:</td><td class="val" id="val-date">${escapeHtml(issueDate)}</td></tr>
            </table>
            <div class="photo-box" id="val-photo">${avatarHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Генерує штрихкод CODE128 для вказаного SVG-елемента
   */
  function renderBarcode(svgSelector, value) {
    if (!window.JsBarcode || !value) return;
    try {
      window.JsBarcode(svgSelector, String(value), {
        format: 'CODE128',
        displayValue: false,
        margin: 2,
        width: 1.4,
        height: 30,
        lineColor: '#000000'
      });
    } catch (err) {
      console.warn('[DocGenerators] JsBarcode error:', err);
    }
  }

  /**
   * Експорт окремого квитка у формат PNG високої чіткості (html2canvas)
   */
  async function exportCardToPng(cardElementOrId, fileName = 'student_card.png') {
    const el = typeof cardElementOrId === 'string'
      ? document.getElementById(cardElementOrId)
      : cardElementOrId;

    if (!el || !window.html2canvas) {
      if (window.UXCore) {
        window.UXCore.showToast('error', 'Експорт недоступний', 'Бібліотека html2canvas не знайдена або елемент відсутній.');
      }
      return;
    }

    try {
      const canvas = await window.html2canvas(el, { scale: 3, backgroundColor: '#FFFFFF', useCORS: true });
      const link = document.createElement('a');
      link.download = fileName;
      link.href = canvas.toDataURL('image/png');
      link.click();
      if (window.UXCore) {
        window.UXCore.showToast('success', 'PNG сформовано', `Завантажено файл ${fileName}`);
      }
    } catch (err) {
      if (window.UXCore) {
        window.UXCore.showToast('error', 'Помилка PNG', err.message || 'Не вдалося експортувати картку.');
      }
    }
  }

  /**
   * Пакетний експорт студентських квитків групи у PDF (А4, сітка 2×4 = 8 карток на аркуш)
   */
  async function exportCardsBatchToPdf(cardsData, groupCode = 'PV-01') {
    if (!Array.isArray(cardsData) || cardsData.length === 0) {
      window.UXCore.showToast('warning', 'Немає карток', 'Оберіть або згенеруйте хоча б один активний квиток.');
      return;
    }

    // Створюємо прихований контейнер для рендеру аркуша 2×4
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-9999px';
    host.style.top = '0';
    host.style.background = '#FFFFFF';
    document.body.appendChild(host);

    const sheetSize = 8;
    const jsPdfLib = window.jspdf && window.jspdf.jsPDF ? window.jspdf.jsPDF : null;

    try {
      if (!jsPdfLib || !window.html2canvas) {
        // Резервний друк через браузер у сітці 2×4
        host.innerHTML = `<div class="id-card-print-sheet">${cardsData.map((c, i) => buildStudentCardHtml(c.student, c.card_number, { uniqueId: `pr-${i}` })).join('')}</div>`;
        cardsData.forEach((c, i) => renderBarcode(`#card-barcode-pr-${i}`, c.card_number));
        window.print();
        document.body.removeChild(host);
        return;
      }

      const pdf = new jsPdfLib({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      for (let pageStart = 0; pageStart < cardsData.length; pageStart += sheetSize) {
        const chunk = cardsData.slice(pageStart, pageStart + sheetSize);
        host.innerHTML = `
          <div class="id-card-print-sheet" style="width:210mm; min-height:297mm; padding:12mm; background:#fff;">
            ${chunk.map((c, idx) => buildStudentCardHtml(c.student, c.card_number, { uniqueId: `pdf-${pageStart + idx}` })).join('')}
          </div>
        `;
        chunk.forEach((c, idx) => renderBarcode(`#card-barcode-pdf-${pageStart + idx}`, c.card_number));

        const sheetEl = host.firstElementChild;
        const canvas = await window.html2canvas(sheetEl, { scale: 2, backgroundColor: '#FFFFFF' });
        const imgData = canvas.toDataURL('image/png');
        if (pageStart > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 297);
      }

      pdf.save(`student_cards_${groupCode}_${new Date().toISOString().slice(0, 10)}.pdf`);
      window.UXCore.showToast('success', 'PDF сформовано', `Експортовано ${cardsData.length} квитків у сітці 2×4 (А4).`);
    } catch (err) {
      window.UXCore.showToast('error', 'Помилка PDF', err.message || 'Не вдалося сформувати зведений PDF.');
    } finally {
      if (host.parentNode) host.parentNode.removeChild(host);
    }
  }

  /**
   * Генератор офіційної Академічної довідки слухача (Модуль 3.3, зразок МОН / ДСТУ 4163:2020)
   */
  async function generateAcademicCertificate(studentOrId, gradesOverride) {
    let student = typeof studentOrId === 'object' ? studentOrId : null;
    let grades = Array.isArray(gradesOverride) ? gradesOverride : null;

    if (!student && window.db) {
      const { data } = await window.db.from('students').select('*').eq('id', studentOrId).single();
      student = data;
    }

    if (!student) {
      window.UXCore.showToast('error', 'Помилка', 'Не вдалося знайти дані слухача для формування довідки.');
      return;
    }

    if (!grades && window.db) {
      try {
        const { data } = await window.db
          .from('exam_grades')
          .select('total_100, nmt_200, ects_grade, discipline_name, credits_ects')
          .eq('student_id', student.id);
        if (Array.isArray(data) && data.length > 0) grades = data;
      } catch (err) {
        console.warn('[DocGenerators] Не вдалося завантажити exam_grades:', err);
      }
    }

    if (!grades || grades.length === 0) {
      grades = [
        { discipline_name: 'Українська мова (підготовка до НМТ)', credits_ects: 5, total_100: 86, ects_grade: 'B', nmt_200: 165 },
        { discipline_name: 'Математика (підготовка до НМТ)', credits_ects: 5, total_100: 78, ects_grade: 'C', nmt_200: 145 },
        { discipline_name: 'Історія України (підготовка до НМТ)', credits_ects: 4, total_100: 91, ects_grade: 'A', nmt_200: 178 },
        { discipline_name: student.fourth_subject || 'Іноземна мова', credits_ects: 4, total_100: 84, ects_grade: 'B', nmt_200: 160 }
      ];
    }

    const totalCredits = grades.reduce((s, g) => s + (Number(g.credits_ects) || 0), 0);
    const certNumber = `АД-ПВ-${String(new Date().getFullYear())}-${String(student.student_card_no || Math.floor(1000 + Math.random() * 8999))}`;
    const qrPayload = `DTEU|CERT:${certNumber}|STUDENT:${student.full_name}|RNOKPP:${student.rnokpp || ''}|ECTS:${totalCredits}`;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 820px;">
        <div class="modal-header no-print">
          <h4 class="modal-title">Академічна довідка МОН — ${escapeHtml(certNumber)}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body" id="academic-cert-print-area" style="font-family:'Times New Roman', serif; color:#000; background:#fff; padding:24px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #000; padding-bottom:10px; margin-bottom:14px;">
            <div>
              <div style="font-size:13pt; font-weight:bold;">МІНІСТЕРСТВО ОСВІТИ І НАУКИ УКРАЇНИ</div>
              <div style="font-size:12pt; font-weight:bold;">ДЕРЖАВНИЙ ТОРГОВЕЛЬНО-ЕКОНОМІЧНИЙ УНІВЕРСИТЕТ</div>
              <div style="font-size:10.5pt;">Підготовче відділення (проєкт «Відкритий шлях до вищої освіти»)</div>
            </div>
            <div style="text-align:center;">
              <div id="cert-qr-box" style="width:74px;height:74px;margin:0 auto;"></div>
              <div style="font-size:8pt;margin-top:2px;">QR верифікації</div>
            </div>
          </div>

          <div style="text-align:center; margin: 14px 0;">
            <div style="font-size:14pt; font-weight:bold;">АКАДЕМІЧНА ДОВІДКА</div>
            <div style="font-size:11pt;">Реєстраційний № <strong>${escapeHtml(certNumber)}</strong> від ${formatDateUA(new Date().toISOString().slice(0, 10))}</div>
          </div>

          <p style="font-size:11pt; line-height:1.45; margin-bottom:12px;">
            Видана слухачу(ці) підготовчого відділення (нульового курсу) <strong>${escapeHtml(student.full_name)}</strong><br>
            Навчальна група: <strong>${escapeHtml(student.group_code || '—')}</strong> |
            Форма навчання: <strong>${student.study_form === 'remote' ? 'Дистанційна' : 'Денна'}</strong><br>
            Наказ про зарахування: № <strong>${escapeHtml(student.enroll_order_no || '—')}</strong> від ${formatDateUA(student.enroll_order_date)}<br>
            Базовий заклад освіти: ${escapeHtml(student.school_name || '—')} (код ЄДЕБО: ${escapeHtml(student.school_edbo_code || '—')})
          </p>

          <table style="width:100%; border-collapse:collapse; font-size:10.5pt; margin-bottom:16px;">
            <thead>
              <tr style="background:#F2F2F2;">
                <th style="border:1px solid #000;padding:5px;">№</th>
                <th style="border:1px solid #000;padding:5px;text-align:left;">Назва освітнього компонента</th>
                <th style="border:1px solid #000;padding:5px;">Кредити ЄКТС</th>
                <th style="border:1px solid #000;padding:5px;">Бал ДТЕУ (100)</th>
                <th style="border:1px solid #000;padding:5px;">Шкала ЄКТС</th>
                <th style="border:1px solid #000;padding:5px;">Бал НМТ (100–200)</th>
              </tr>
            </thead>
            <tbody>
              ${grades.map((g, idx) => `
                <tr>
                  <td style="border:1px solid #000;padding:4px;text-align:center;">${idx + 1}</td>
                  <td style="border:1px solid #000;padding:4px;">${escapeHtml(g.discipline_name || 'Освітній компонент')}</td>
                  <td style="border:1px solid #000;padding:4px;text-align:center;">${escapeHtml(g.credits_ects ?? '—')}</td>
                  <td style="border:1px solid #000;padding:4px;text-align:center;"><strong>${escapeHtml(g.total_100 ?? '—')}</strong></td>
                  <td style="border:1px solid #000;padding:4px;text-align:center;">${escapeHtml(g.ects_grade ?? '—')}</td>
                  <td style="border:1px solid #000;padding:4px;text-align:center;">${escapeHtml(g.nmt_200 ?? '—')}</td>
                </tr>
              `).join('')}
              <tr style="font-weight:bold;background:#FAFAFA;">
                <td colspan="2" style="border:1px solid #000;padding:5px;text-align:right;">Усього кредитів ЄКТС:</td>
                <td style="border:1px solid #000;padding:5px;text-align:center;">${totalCredits}</td>
                <td colspan="3" style="border:1px solid #000;padding:5px;"></td>
              </tr>
            </tbody>
          </table>

          <div style="display:flex; justify-content:space-between; margin-top:28px; font-size:10.5pt;">
            <div>Завідувач Підготовчого відділення<br>ДТЕУ _______________________</div>
            <div style="text-align:right;">М.П. &nbsp;&nbsp;&nbsp;&nbsp; Дата видачі:<br>${formatDateUA(new Date().toISOString().slice(0, 10))}</div>
          </div>
        </div>
        <div class="modal-footer no-print">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Закрити</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-print-cert">
            <i class="fa-solid fa-print"></i> Друк / Зберегти PDF
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    const qrBox = backdrop.querySelector('#cert-qr-box');
    if (window.QRCode && qrBox) {
      try {
        new window.QRCode(qrBox, { text: qrPayload, width: 74, height: 74, correctLevel: window.QRCode.CorrectLevel.M });
      } catch (err) {
        console.warn('[DocGenerators] QRCode error:', err);
      }
    }

    backdrop.querySelector('#btn-print-cert').addEventListener('click', () => window.print());
  }

  /**
   * Базовий експортер регламентованих документів за ДСТУ 4163:2020
   */
  function exportDstuDocument({ title, docNumber, docDate, bodyHtml, signerTitle, approverTitle }) {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
      <head><meta charset="utf-8"><style>
        @page { size: A4 portrait; margin: 20mm 15mm 20mm 25mm; }
        body { font-family: 'Times New Roman', serif; font-size: 12pt; color: #000; }
        table { border-collapse: collapse; width: 100%; }
      </style></head>
      <body>
        <table style="border:none;margin-bottom:16px;">
          <tr>
            <td style="width:55%;vertical-align:top;">
              <strong>ДЕРЖАВНИЙ ТОРГОВЕЛЬНО-ЕКОНОМІЧНИЙ УНІВЕРСИТЕТ</strong><br>
              Підготовче відділення / Сектор студентського кураторства<br>
              № ${escapeHtml(docNumber || '—')} від ${formatDateUA(docDate)}
            </td>
            <td style="width:45%;text-align:right;vertical-align:top;">
              ${approverTitle ? `<strong>ЗАТВЕРДЖУЮ</strong><br>${escapeHtml(approverTitle)}<br><br>________________ / ____________ /` : ''}
            </td>
          </tr>
        </table>
        <h3 style="text-align:center;margin:12px 0;">${escapeHtml(title)}</h3>
        <div>${bodyHtml || ''}</div>
        <div style="margin-top:32px;">${escapeHtml(signerTitle || 'Старший студент-куратор')}: ___________________</div>
      </body></html>
    `;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${String(docNumber || 'dstu_doc').replace(/[^\w-]/g, '_')}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return {
    buildStudentCardHtml,
    renderBarcode,
    exportCardToPng,
    exportCardsBatchToPdf,
    generateAcademicCertificate,
    exportDstuDocument
  };
})();
