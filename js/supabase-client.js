/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Клієнт бази даних Supabase та менеджер ролей
 * Пряме підключення до PostgreSQL + Storage (без демо/офлайн режиму)
 * ============================================================================
 */

const SUPABASE_URL = 'https://ordeaqeqnnaitnnjmdof.supabase.co';
const SUPABASE_KEY = 'sb_publishable_kjsLhQ2aFhPkyKDUvaZD1Q_EoSSZPfe';

const SYSTEM_ROLES = {
  senior_curator: {
    code: 'senior_curator',
    label: 'Старший студент-куратор — Повний доступ',
    shortLabel: 'Старший студент-куратор',
    userName: 'Ісіков Я. А.',
    fullAccess: true
  },
  head_sector: {
    code: 'head_sector',
    label: 'Завідувач Сектору / ПВ',
    shortLabel: 'Завідувач Сектору / ПВ',
    userName: 'Іваненко О. П.',
    fullAccess: true
  },
  line_curator: {
    code: 'line_curator',
    label: 'Лінійний куратор',
    shortLabel: 'Лінійний куратор',
    userName: 'Коваленко Д. С.',
    fullAccess: false
  },
  teacher: {
    code: 'teacher',
    label: 'Викладач',
    shortLabel: 'Викладач',
    userName: 'Петренко М. І.',
    fullAccess: false
  },
  student: {
    code: 'student',
    label: 'Слухач 0 курсу',
    shortLabel: 'Слухач 0 курсу',
    userName: 'Слухач',
    fullAccess: false
  }
};

window.currentRole = localStorage.getItem('dteu_ias_role') || 'senior_curator';
if (!SYSTEM_ROLES[window.currentRole]) {
  window.currentRole = 'senior_curator';
}

window.SYSTEM_ROLES = SYSTEM_ROLES;
window.db = null;

function initSupabaseClient() {
  try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window.db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    } else {
      window.db = null;
    }
  } catch (err) {
    console.error('[Supabase] Помилка ініціалізації клієнта:', err);
    window.db = null;
  }
  return window.db;
}

function updateConnectionIndicator(status, tooltipText) {
  const dot = document.getElementById('db-status-dot');
  const label = document.getElementById('db-status-text');
  const wrapper = document.getElementById('db-status-indicator');
  if (!dot || !wrapper) return;

  if (status === 'online') {
    dot.style.backgroundColor = '#1CC88A';
    dot.style.boxShadow = '0 0 0 3px rgba(28, 200, 138, 0.25)';
    dot.classList.add('status-dot-pulse');
    if (label) label.textContent = "Зворотній зв'язок";
    wrapper.title = tooltipText || "З'єднання із Supabase встановлено";
  } else if (status === 'offline') {
    dot.style.backgroundColor = '#E74A3B';
    dot.style.boxShadow = '0 0 0 3px rgba(231, 74, 59, 0.25)';
    dot.classList.remove('status-dot-pulse');
    if (label) label.textContent = "Помилка з'єднання";
    wrapper.title = tooltipText || 'Не вдалося виконати запит до Supabase';
  } else {
    dot.style.backgroundColor = '#F6C23E';
    dot.style.boxShadow = 'none';
    dot.classList.remove('status-dot-pulse');
    if (label) label.textContent = "Перевірка зв'язку...";
    wrapper.title = 'Перевірка підключення до бази даних...';
  }
}

async function checkSupabaseConnection() {
  updateConnectionIndicator('checking');

  if (!window.db) {
    initSupabaseClient();
  }

  if (!window.db) {
    updateConnectionIndicator('offline', 'Бібліотека Supabase не завантажена.');
    return false;
  }

  try {
    const { error } = await window.db.from('disciplines').select('id').limit(1);

    if (error) {
      // Якщо disciplines ще не створена або інша помилка, перевіряємо curators
      const fallback = await window.db.from('curators').select('id').limit(1);
      if (fallback.error) {
        console.warn('[Supabase] Помилка пінгу:', error.message, fallback.error.message);
        updateConnectionIndicator('offline', `Помилка БД: ${fallback.error.message}`);
        return false;
      }
    }

    updateConnectionIndicator('online', 'Supabase PostgreSQL підключено успішно');
    return true;
  } catch (err) {
    console.error('[Supabase] Мережева помилка:', err);
    updateConnectionIndicator('offline', `Мережева помилка: ${err.message || err}`);
    return false;
  }
}

function setCurrentRole(roleCode) {
  if (!SYSTEM_ROLES[roleCode]) return;
  window.currentRole = roleCode;
  localStorage.setItem('dteu_ias_role', roleCode);

  const role = SYSTEM_ROLES[roleCode];
  const userEl = document.getElementById('header-user-name');
  const roleEl = document.getElementById('header-user-role');
  const roleSelect = document.getElementById('header-role-select');

  if (userEl) userEl.textContent = role.userName;
  if (roleEl) roleEl.textContent = role.shortLabel;
  if (roleSelect && roleSelect.value !== roleCode) roleSelect.value = roleCode;

  if (window.UXCore && typeof window.UXCore.showToast === 'function') {
    window.UXCore.showToast('info', 'Роль змінено', `Активовано профіль: ${role.label}`);
  }

  window.dispatchEvent(new CustomEvent('dteu:role-changed', { detail: role }));
}

window.initSupabaseClient = initSupabaseClient;
window.checkSupabaseConnection = checkSupabaseConnection;
window.setCurrentRole = setCurrentRole;

document.addEventListener('DOMContentLoaded', () => {
  initSupabaseClient();
  checkSupabaseConnection();
  setCurrentRole(window.currentRole);
});
