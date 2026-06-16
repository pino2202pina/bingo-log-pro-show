const STORAGE_KEY = 'bingoLogProStateV2';
const CACHE_VERSION = 'v2';

const defaultState = {
  maxNumber: 75,
  numbers: [],
  historyMode: 'draw',
};

let state = loadState();
let activePage = 'home';
let modalOkHandler = null;
let toastTimer = null;

const pageIds = ['home', 'record', 'select', 'history', 'settings'];

const els = {
  pages: pageIds.reduce((acc, page) => {
    acc[page] = document.querySelector(`[data-page="${page}"]`);
    return acc;
  }, {}),
  navButtons: document.querySelectorAll('.nav-btn'),
  pageButtons: document.querySelectorAll('[data-go]'),
  homeCount: document.getElementById('home-count'),
  homeCountBig: document.getElementById('home-count-big'),
  recordCount: document.getElementById('record-count'),
  recordCountBig: document.getElementById('record-count-big'),
  lastNumber: document.getElementById('last-number'),
  numberGrid: document.getElementById('number-grid'),
  gridMaxLabel: document.getElementById('grid-max-label'),
  historyList: document.getElementById('history-list'),
  emptyHistory: document.getElementById('empty-history'),
  historyTotal: document.getElementById('history-total'),
  tabDraw: document.getElementById('tab-draw'),
  tabAsc: document.getElementById('tab-asc'),
  settingsRadios: document.querySelectorAll('input[name="max-number"]'),
  saveSettingsBtn: document.getElementById('save-settings-btn'),
  resetOpenBtn: document.getElementById('reset-open-btn'),
  modal: document.getElementById('modal'),
  modalTitle: document.getElementById('modal-title'),
  modalMessage: document.getElementById('modal-message'),
  modalOk: document.getElementById('modal-ok'),
  modalCancel: document.getElementById('modal-cancel'),
  toast: document.getElementById('toast'),
};

init();

function init() {
  bindEvents();
  renderAll();
  registerServiceWorker();
}

function bindEvents() {
  els.pageButtons.forEach((btn) => {
    btn.addEventListener('click', () => showPage(btn.dataset.go));
  });

  els.navButtons.forEach((btn) => {
    btn.addEventListener('click', () => showPage(btn.dataset.go));
  });

  els.tabDraw.addEventListener('click', () => setHistoryMode('draw'));
  els.tabAsc.addEventListener('click', () => setHistoryMode('asc'));

  els.resetOpenBtn.addEventListener('click', () => {
    openModal({
      title: 'リセット確認',
      message: 'すべての記録を削除します。よろしいですか？',
      okText: 'リセットする',
      onOk: () => {
        state.numbers = [];
        saveState();
        renderAll();
        showToast('記録をリセットしました');
        showPage('home');
      },
    });
  });

  els.saveSettingsBtn.addEventListener('click', saveSettings);
  els.modalCancel.addEventListener('click', closeModal);
  els.modalOk.addEventListener('click', () => {
    const handler = modalOkHandler;
    closeModal();
    if (typeof handler === 'function') handler();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.modal.classList.contains('hidden')) {
      closeModal();
    }
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultState };
    const parsed = JSON.parse(raw);
    const maxNumber = parsed.maxNumber === 90 ? 90 : 75;
    const numbers = Array.isArray(parsed.numbers)
      ? parsed.numbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= maxNumber)
      : [];
    const historyMode = parsed.historyMode === 'asc' ? 'asc' : 'draw';
    return { maxNumber, numbers, historyMode };
  } catch (error) {
    console.warn('Failed to load state:', error);
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function renderAll() {
  renderHome();
  renderRecord();
  renderSelect();
  renderHistory();
  renderSettings();
  updateNav();
}

function showPage(pageName) {
  if (!pageIds.includes(pageName)) return;
  activePage = pageName;
  pageIds.forEach((page) => {
    els.pages[page].classList.toggle('active', page === pageName);
  });
  updateNav();

  if (pageName === 'select') renderSelect();
  if (pageName === 'history') renderHistory();
  if (pageName === 'settings') renderSettings();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateNav() {
  const navPage = activePage === 'record' || activePage === 'select' ? 'home' : activePage;
  els.navButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.go === navPage);
  });
}

function renderHome() {
  els.homeCount.textContent = state.numbers.length;
  els.homeCountBig.textContent = state.numbers.length;
}

function renderRecord() {
  els.recordCount.textContent = state.numbers.length;
  els.recordCountBig.textContent = state.numbers.length;
  els.lastNumber.textContent = state.numbers.length ? state.numbers[state.numbers.length - 1] : '-';
}

function renderSelect() {
  els.gridMaxLabel.textContent = state.maxNumber;
  els.numberGrid.innerHTML = '';
  const selected = new Set(state.numbers);

  for (let i = 1; i <= state.maxNumber; i += 1) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `number-btn${selected.has(i) ? ' active' : ''}`;
    button.textContent = i;
    button.setAttribute('aria-pressed', selected.has(i) ? 'true' : 'false');
    button.addEventListener('click', () => toggleNumber(i));
    els.numberGrid.appendChild(button);
  }
}

function toggleNumber(number) {
  const index = state.numbers.indexOf(number);
  if (index === -1) {
    state.numbers.push(number);
    showToast(`${number} を記録しました`);
  } else {
    state.numbers.splice(index, 1);
    showToast(`${number} を取り消しました`);
  }
  saveState();
  renderHome();
  renderRecord();
  renderSelect();
  renderHistory();
}

function renderHistory() {
  const numbers = state.historyMode === 'asc'
    ? [...state.numbers].sort((a, b) => a - b)
    : state.numbers;

  els.historyTotal.textContent = state.numbers.length;
  els.historyList.innerHTML = '';
  els.emptyHistory.classList.toggle('hidden-empty', numbers.length > 0);

  if (!numbers.length) return;

  numbers.forEach((number, index) => {
    const item = document.createElement('div');
    item.className = 'history-pill';
    if (state.historyMode === 'draw') {
      item.innerHTML = `${number}<small>${index + 1}番目</small>`;
    } else {
      item.innerHTML = `${number}<small>昇順</small>`;
    }
    els.historyList.appendChild(item);
  });

  els.tabDraw.classList.toggle('active', state.historyMode === 'draw');
  els.tabAsc.classList.toggle('active', state.historyMode === 'asc');
  els.tabDraw.setAttribute('aria-selected', String(state.historyMode === 'draw'));
  els.tabAsc.setAttribute('aria-selected', String(state.historyMode === 'asc'));
}

function setHistoryMode(mode) {
  state.historyMode = mode === 'asc' ? 'asc' : 'draw';
  saveState();
  renderHistory();
}

function renderSettings() {
  els.settingsRadios.forEach((radio) => {
    radio.checked = Number(radio.value) === state.maxNumber;
  });
}

function saveSettings() {
  const selectedRadio = [...els.settingsRadios].find((radio) => radio.checked);
  const nextMax = selectedRadio ? Number(selectedRadio.value) : 75;

  if (nextMax === state.maxNumber) {
    showToast('設定を保存しました');
    showPage('home');
    return;
  }

  const outOfRange = state.numbers.filter((n) => n > nextMax);
  const applyChange = () => {
    state.maxNumber = nextMax;
    if (outOfRange.length) {
      state.numbers = state.numbers.filter((n) => n <= nextMax);
    }
    saveState();
    renderAll();
    showToast('設定を保存しました');
    showPage('home');
  };

  if (outOfRange.length) {
    openModal({
      title: '設定変更',
      message: `1〜${nextMax} に変更すると、${outOfRange.join(', ')} の記録は削除されます。続けますか？`,
      okText: '変更する',
      onOk: applyChange,
    });
    return;
  }

  applyChange();
}

function openModal({ title, message, okText = 'OK', onOk }) {
  els.modalTitle.textContent = title;
  els.modalMessage.textContent = message;
  els.modalOk.textContent = okText;
  modalOkHandler = onOk;
  els.modal.classList.remove('hidden');
}

function closeModal() {
  els.modal.classList.add('hidden');
  modalOkHandler = null;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('show');
  }, 1800);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((error) => {
        console.warn('Service worker registration failed:', error);
      });
    });
  }
}
