/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Наскрізне поведінкове ядро (UXCore)
 * Крок 0: Глобальні утиліти для Підсистем 1–6
 * ============================================================================
 */

window.UXCore = (function () {
  'use strict';

  /**
   * 1. Спливаючі сповіщення (Toast) у правому верхньому куті
   * @param {'success'|'warning'|'error'|'info'} type
   * @param {string} title
   * @param {string} message
   * @param {number} [duration=4000]
   */
  function showToast(type, title, message, duration = 4000) {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type || 'info'}`;

    const content = document.createElement('div');
    const titleEl = document.createElement('div');
    titleEl.className = 'toast-title';
    titleEl.textContent = title || '';

    const msgEl = document.createElement('div');
    msgEl.className = 'toast-message';
    msgEl.textContent = message || '';

    content.appendChild(titleEl);
    content.appendChild(msgEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Закрити');

    const removeToast = () => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    };

    closeBtn.addEventListener('click', removeToast);
    toast.appendChild(content);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    if (duration > 0) {
      setTimeout(removeToast, duration);
    }
  }

  /**
   * 2. Уніфіковане модальне підтвердження (без нативного window.confirm)
   * @param {string} message
   * @param {string} [title='Підтвердження дії']
   * @returns {Promise<boolean>}
   */
  function confirmAction(message, title = 'Підтвердження дії') {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';

      const dialog = document.createElement('div');
      dialog.className = 'modal-dialog modal-sm';

      const header = document.createElement('div');
      header.className = 'modal-header';
      const titleEl = document.createElement('h4');
      titleEl.className = 'modal-title';
      titleEl.textContent = title;
      const closeX = document.createElement('button');
      closeX.type = 'button';
      closeX.className = 'modal-close';
      closeX.innerHTML = '&times;';
      header.appendChild(titleEl);
      header.appendChild(closeX);

      const body = document.createElement('div');
      body.className = 'modal-body';
      body.textContent = message;

      const footer = document.createElement('div');
      footer.className = 'modal-footer';
      const btnCancel = document.createElement('button');
      btnCancel.type = 'button';
      btnCancel.className = 'btn btn-default btn-sm';
      btnCancel.textContent = 'Скасувати';
      const btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.className = 'btn btn-primary btn-sm';
      btnOk.textContent = 'Підтвердити';
      footer.appendChild(btnCancel);
      footer.appendChild(btnOk);

      dialog.appendChild(header);
      dialog.appendChild(body);
      dialog.appendChild(footer);
      backdrop.appendChild(dialog);
      document.body.appendChild(backdrop);

      const cleanup = (result) => {
        if (backdrop.parentNode) {
          backdrop.parentNode.removeChild(backdrop);
        }
        resolve(result);
      };

      btnOk.addEventListener('click', () => cleanup(true));
      btnCancel.addEventListener('click', () => cleanup(false));
      closeX.addEventListener('click', () => cleanup(false));
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(false);
      });
    });
  }

  /**
   * 3. Патерн Gatekeeping: блокування / розблокування таблиці чи форми
   * @param {string|HTMLElement} containerSelector
   * @param {boolean} isUnlocked
   */
  function applyGatekeeping(containerSelector, isUnlocked) {
    const container =
      typeof containerSelector === 'string'
        ? document.querySelector(containerSelector)
        : containerSelector;

    if (!container) return;

    const controls = container.querySelectorAll('input, select, textarea, button[data-gate="true"]');
    controls.forEach((el) => {
      el.disabled = !isUnlocked;
    });

    if (isUnlocked) {
      container.classList.remove('gate-locked');
      container.style.opacity = '1';
    } else {
      container.classList.add('gate-locked');
      container.style.opacity = '0.85';
    }
  }

  /**
   * 4. Інлайн-автозбереження (onBlur) зі спінером, ✓ / ✕ та Toast
   * @param {HTMLInputElement} inputElement
   * @param {Function} validateFn - (val) => { valid: boolean, error?: string } або boolean
   * @param {Function} saveAsyncFn - async (val) => { editedAt?: string } | void
   * @param {HTMLElement} [editedDateElement] - елемент для оновлення дати редагування
   */
  function bindInlineAutoSave(inputElement, validateFn, saveAsyncFn, editedDateElement) {
    if (!inputElement) return;

    let indicator = inputElement.parentElement.querySelector('.save-indicator');
    if (!indicator) {
      indicator = document.createElement('span');
      indicator.className = 'save-indicator';
      inputElement.insertAdjacentElement('afterend', indicator);
    }

    inputElement.addEventListener('blur', async () => {
      if (inputElement.disabled) return;

      const value = inputElement.value.trim();
      const validation = typeof validateFn === 'function' ? validateFn(value) : { valid: true };
      const isValid = typeof validation === 'boolean' ? validation : validation.valid;
      const errorMsg = typeof validation === 'object' && validation.error ? validation.error : 'Некоректне значення';

      if (!isValid) {
        indicator.className = 'save-indicator error';
        indicator.textContent = '✕';
        showToast('error', 'Помилка валідації', errorMsg);
        return;
      }

      indicator.className = 'save-indicator saving';
      indicator.textContent = '';

      try {
        const result = typeof saveAsyncFn === 'function' ? await saveAsyncFn(value) : null;
        indicator.className = 'save-indicator saved';
        indicator.textContent = '✓';

        if (editedDateElement) {
          const nowStr = (result && result.editedAt) || formatShortDateTime(new Date());
          editedDateElement.textContent = nowStr;
        }
      } catch (err) {
        indicator.className = 'save-indicator error';
        indicator.textContent = '✕';
        showToast('error', 'Помилка збереження', err && err.message ? err.message : 'Не вдалося зберегти дані.');
      }
    });
  }

  /**
   * 5. Валідація: дата не може перевищувати поточну календарну дату
   * @param {string} dateString - YYYY-MM-DD
   * @returns {boolean}
   */
  function validateDateNotFuture(dateString) {
    if (!dateString) return false;
    const inputDate = new Date(dateString + 'T00:00:00');
    if (Number.isNaN(inputDate.getTime())) return false;

    const today = new Date();
    today.setHours(23, 59, 59, 999);
    return inputDate.getTime() <= today.getTime();
  }

  /**
   * 6. Точний конвертер оцінок для Підсистеми 6 (ДТЕУ 100 / НМТ 100-200 / ЄКТС)
   * @param {number|string} currentScore
   * @param {number|string} examScore
   * @param {string|null} statusFlag - 'Н/Я', 'Н/Д' або null
   * @returns {{ total: number|null, nmt: number|null, ects: string, blocked: boolean }}
   */
  function convertGrades(currentScore, examScore, statusFlag) {
    const flag = (statusFlag || '').toUpperCase().trim();
    if (flag === 'Н/Я' || flag === 'Н/Д' || flag === 'Н/З') {
      return { total: null, nmt: null, ects: flag, blocked: true };
    }

    const curr = Math.max(0, Number(currentScore) || 0);
    const exam = Math.max(0, Number(examScore) || 0);
    const total = Math.min(100, Math.round((curr + exam) * 100) / 100);

    // Рейтингова шкала НМТ (100–200 при балі >= 60)
    let nmt = null;
    if (total >= 60) {
      nmt = Math.round(100 + ((total - 60) / 40) * 100);
    }

    // Шкала ЄКТС (A, B, C, D, E, FX, F)
    let ects = 'F';
    if (total >= 90) ects = 'A';
    else if (total >= 82) ects = 'B';
    else if (total >= 75) ects = 'C';
    else if (total >= 64) ects = 'D';
    else if (total >= 60) ects = 'E';
    else if (total >= 35) ects = 'FX';
    else ects = 'F';

    return { total, nmt, ects, blocked: false };
  }

  /**
   * 7. Генерація охайної векторної SVG-аватарки (M / F) для слухачів без фото
   * @param {'M'|'F'|string} gender
   * @returns {string} SVG markup
   */
  function renderDefaultAvatar(gender) {
    const isFemale = String(gender || '').toUpperCase() === 'F' || String(gender || '').toUpperCase() === 'Ж';
    if (isFemale) {
      return `
        <svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Аватарка">
          <rect width="100" height="120" fill="#F4F6F9"/>
          <path d="M22 120c2-24 14-36 28-36s26 12 28 36H22z" fill="#4E73DF"/>
          <path d="M28 50c0-18 10-30 22-30s22 12 22 30v14c0 8-4 14-8 16v-8c-4-4-24-4-28 0v8c-4-2-8-8-8-16V50z" fill="#5A6778"/>
          <circle cx="50" cy="48" r="18" fill="#E8D5C4"/>
        </svg>
      `.trim();
    }

    return `
      <svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Аватарка">
        <rect width="100" height="120" fill="#F4F6F9"/>
        <path d="M18 120c2-26 16-38 32-38s30 12 32 38H18z" fill="#3C8DBC"/>
        <circle cx="50" cy="46" r="19" fill="#E8D5C4"/>
        <path d="M31 44c0-14 9-23 19-23s19 9 19 23c-6-6-32-6-38 0z" fill="#4A5568"/>
      </svg>
    `.trim();
  }

  /**
   * 8. Живий годинник у нижній частині сайдбара (GMT+2)
   * Формат: 18 ГРУДНЯ 2026 Р. О 19:52:22 GMT+2
   * @param {string} elementId
   */
  function startLiveClock(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const months = [
      'СІЧНЯ', 'ЛЮТОГО', 'БЕРЕЗНЯ', 'КВІТНЯ', 'ТРАВНЯ', 'ЧЕРВНЯ',
      'ЛИПНЯ', 'СЕРПНЯ', 'ВЕРЕСНЯ', 'ЖОВТНЯ', 'ЛИСТОПАДА', 'ГРУДНЯ'
    ];

    const pad = (n) => String(n).padStart(2, '0');

    const update = () => {
      const now = new Date();
      const day = pad(now.getDate());
      const month = months[now.getMonth()];
      const year = now.getFullYear();
      const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      el.textContent = `${day} ${month} ${year} Р. О ${time} GMT+2`;
    };

    update();
    return setInterval(update, 1000);
  }

  /**
   * Допоміжне форматування дати/часу
   */
  function formatShortDateTime(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  return {
    showToast,
    confirmAction,
    applyGatekeeping,
    bindInlineAutoSave,
    validateDateNotFuture,
    convertGrades,
    renderDefaultAvatar,
    startLiveClock
  };
})();
/* ==========================================================================
 * Імітація природного відгуку сервера АСУ ЗВО (без спінерів та анімацій)
 * ========================================================================== */
(function () {
  const ORIGINAL_NAVIGATE = window.navigateTo;

  if (typeof ORIGINAL_NAVIGATE === 'function') {
    window.navigateTo = async function (route, ...args) {
      const viewport = document.getElementById('module-viewport');
      document.body.style.cursor = 'wait';
      if (viewport) {
        viewport.style.opacity = '0.6';
        viewport.style.pointerEvents = 'none';
      }

      // Природна затримка відгуку сервера (220–340 мс)
      const delay = 220 + Math.floor(Math.random() * 120);
      await new Promise((resolve) => setTimeout(resolve, delay));

      try {
        return await ORIGINAL_NAVIGATE.call(this, route, ...args);
      } finally {
        document.body.style.cursor = '';
        if (viewport) {
          viewport.style.opacity = '1';
          viewport.style.pointerEvents = '';
        }
      }
    };
  }
})();
