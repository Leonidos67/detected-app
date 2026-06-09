const USD_RUB = 73.26;
const STAKE_APY = 0.60;
const STAKE_START = new Date(2026, 5, 5);
const STAKE_END = new Date(2026, 7, 10);
const STAKE_END_LABEL = '10.08.2026';
const TON_PRICE_USD = 5.42;
const STORAGE_KEY = 'ton_wallet_sim_v5';

const TX_ICONS = {
  send: 'arrow-up-right',
  receive: 'arrow-down-left',
  stake: 'layers',
  unstake: 'unlock',
  reward: 'gift',
};

const PRESET_RUB_TX = [
  { date: '2026-06-09', amount: 1000 },
  { date: '2026-06-08', amount: 1500 },
  { date: '2026-06-07', amount: 1000 },
  { date: '2026-06-05', amount: 1475, time: '14:30' },
  { date: '2026-06-05', amount: 1000, time: '10:15' },
];

function generateAddress() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789_-';
  let addr = 'UQ';
  for (let i = 0; i < 46; i++) {
    addr += chars[Math.floor(Math.random() * chars.length)];
  }
  return addr;
}

function dateToTimestamp(dateStr, time = '12:00') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).getTime();
}

function buildPresetTransactions() {
  return PRESET_RUB_TX.map((item) => ({
    id: crypto.randomUUID(),
    type: 'receive',
    amount: item.amount,
    currency: 'RUB',
    address: 'Пополнение',
    timestamp: dateToTimestamp(item.date, item.time || '12:00'),
    status: 'completed',
  })).sort((a, b) => b.timestamp - a.timestamp);
}

function getStakePrincipalRub() {
  return PRESET_RUB_TX.reduce((sum, tx) => sum + tx.amount, 0);
}

function getStakeInfo() {
  const principalRub = getStakePrincipalRub();
  const principalUsd = principalRub / USD_RUB;
  const days = Math.round((STAKE_END - STAKE_START) / 86400000);
  const profitUsd = principalUsd * STAKE_APY * (days / 365);
  const payoutUsd = principalUsd + profitUsd;
  const profitRub = profitUsd * USD_RUB;
  const payoutRub = payoutUsd * USD_RUB;

  return {
    principalRub,
    principalUsd,
    profitUsd,
    payoutUsd,
    profitRub,
    payoutRub,
    days,
  };
}

function defaultWallet() {
  return {
    address: generateAddress(),
    balance: 0,
    staked: getStakePrincipalRub(),
    transactions: buildPresetTransactions(),
  };
}

function loadWallet() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) return JSON.parse(data);
  } catch {}
  return defaultWallet();
}

function saveWallet() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(wallet));
}

let wallet = loadWallet();

function refreshIcons(root = document) {
  initIcons(root);
}

function formatUSD(amount) {
  return '$' + amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatRUB(amount) {
  return amount.toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }) + ' ₽';
}

function formatTxDate(ts) {
  const d = new Date(ts);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

function formatTxTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function shortenAddress(addr) {
  if (addr.length <= 16) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function addTransaction(type, amount, address, currency = 'TON') {
  wallet.transactions.unshift({
    id: crypto.randomUUID(),
    type,
    amount,
    currency,
    address,
    timestamp: Date.now(),
    status: 'completed',
  });
  if (wallet.transactions.length > 50) {
    wallet.transactions = wallet.transactions.slice(0, 50);
  }
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function renderBalance() {
  const s = getStakeInfo();

  document.getElementById('totalBalance').textContent = formatUSD(s.principalUsd);
  document.getElementById('balanceRub').textContent = `≈ ${formatRUB(s.principalRub)}`;
  document.getElementById('balanceRate').textContent = `$1 = ${USD_RUB.toLocaleString('ru-RU', { minimumFractionDigits: 2 })} ₽`;

  document.getElementById('stakedUsd').textContent = formatUSD(s.principalUsd);
  document.getElementById('payoutUsd').textContent = formatUSD(s.payoutUsd);

  document.getElementById('assetTonAmount').textContent = formatUSD(s.principalUsd);
  document.getElementById('assetTonFiat').textContent = formatRUB(s.principalRub);
  document.getElementById('headerAddress').textContent = shortenAddress(wallet.address);
  const profileAddr = document.getElementById('profileAddress');
  if (profileAddr) profileAddr.textContent = shortenAddress(wallet.address);
}

function isTxNegative(type) {
  return type === 'send' || type === 'stake';
}

function formatTxAmount(tx) {
  const sign = isTxNegative(tx.type) ? '-' : '+';
  if (tx.currency === 'RUB') {
    return sign + tx.amount.toLocaleString('ru-RU') + ' ₽';
  }
  return `${sign}${(tx.amount * TON_PRICE_USD).toFixed(2)} $`;
}

function renderHistory() {
  const list = document.getElementById('historyList');

  if (wallet.transactions.length === 0) {
    list.innerHTML = '<p class="history-empty">Транзакций пока нет</p>';
    return;
  }

  const typeLabels = {
    send: 'Отправлено',
    receive: 'Получено',
    stake: 'Стейкинг',
    unstake: 'Разблокировка',
    reward: 'Награда',
  };

  const sorted = [...wallet.transactions].sort((a, b) => b.timestamp - a.timestamp);
  const groups = new Map();

  sorted.forEach((tx) => {
    const key = formatTxDate(tx.timestamp);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(tx);
  });

  let html = '';
  groups.forEach((txs, date) => {
    html += `<div class="tx-group-date">${date}</div>`;
    html += txs.map((tx) => {
      const iconName = TX_ICONS[tx.type] || 'arrow-down-left';
      const amountClass = isTxNegative(tx.type) ? 'negative' : 'positive';
      const title = tx.currency === 'RUB' ? 'Пополнение' : (typeLabels[tx.type] || tx.type);
      const meta = tx.currency === 'RUB'
        ? `${formatTxTime(tx.timestamp)}`
        : `${shortenAddress(tx.address)} · ${formatTxTime(tx.timestamp)}`;

      return `
        <div class="tx-item">
          <div class="tx-item__icon ${tx.type}">
            <span data-icon="${iconName}" data-icon-size="sm"></span>
          </div>
          <div class="tx-item__info">
            <div class="tx-item__title">${title}</div>
            <div class="tx-item__meta">${meta}</div>
          </div>
          <div class="tx-item__amount ${amountClass}">${formatTxAmount(tx)}</div>
        </div>
      `;
    }).join('');
  });

  list.innerHTML = html;
  refreshIcons(list);
}

function openModal(title, content) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = content;
  document.getElementById('modalOverlay').classList.add('active');
  refreshIcons(document.getElementById('modalBody'));
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
}

function renderSendModal() {
  const s = getStakeInfo();
  openModal('Отправить', `
    <form id="sendForm">
      <div class="form-group">
        <label>Адрес получателя</label>
        <input class="form-input" type="text" id="sendAddress" placeholder="UQ..." required>
      </div>
      <div class="form-group">
        <label>Сумма (USD)</label>
        <div class="amount-input-wrap">
          <input class="form-input" type="number" id="sendAmount" placeholder="0.00" step="0.01" min="0.01" required>
          <span class="amount-suffix">$</span>
        </div>
        <p class="form-hint">В стейке: ${formatUSD(s.principalUsd)} · ${formatRUB(s.principalRub)}</p>
      </div>
      <button type="submit" class="btn btn--primary">
        <span data-icon="arrow-up-right" data-icon-size="sm"></span> Отправить
      </button>
    </form>
  `);

  document.getElementById('sendForm').addEventListener('submit', (e) => {
    e.preventDefault();
    showToast('Средства в стейке до ' + STAKE_END_LABEL, 'error');
  });
}

function drawQR(text) {
  const canvas = document.createElement('canvas');
  const size = 160;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const moduleSize = 4;
  const modules = Math.floor(size / moduleSize);
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed += text.charCodeAt(i);

  ctx.fillStyle = '#000000';
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      const isCorner =
        (row < 7 && col < 7) ||
        (row < 7 && col >= modules - 7) ||
        (row >= modules - 7 && col < 7);

      if (isCorner) {
        const inBorder = row === 0 || row === 6 || col === 0 || col === 6 ||
          (row >= modules - 7 && (row === modules - 7 || row === modules - 1)) ||
          (col >= modules - 7 && (col === modules - 7 || col === modules - 1));
        const inCenter = row >= 2 && row <= 4 && col >= 2 && col <= 4;
        const inCenterTR = row >= 2 && row <= 4 && col >= modules - 5 && col <= modules - 3;
        const inCenterBL = row >= modules - 5 && row <= modules - 3 && col >= 2 && col <= 4;
        if (inBorder || inCenter || inCenterTR || inCenterBL) {
          ctx.fillRect(col * moduleSize, row * moduleSize, moduleSize, moduleSize);
        }
      } else if (((seed * (row + 1) * (col + 1)) % 100) > 45) {
        ctx.fillRect(col * moduleSize, row * moduleSize, moduleSize, moduleSize);
      }
    }
  }
  return canvas;
}

function renderReceiveModal() {
  openModal('Получить', `
    <div class="qr-placeholder" id="qrCode"></div>
    <div class="receive-address">
      <div class="receive-address__label">Ваш адрес</div>
      <div class="receive-address__value">${wallet.address}</div>
    </div>
    <button class="btn btn--primary" id="copyAddress">
      <span data-icon="copy" data-icon-size="sm"></span> Скопировать адрес
    </button>
  `);

  document.getElementById('qrCode').appendChild(drawQR(wallet.address));
  document.getElementById('copyAddress').addEventListener('click', () => {
    navigator.clipboard.writeText(wallet.address).then(() => showToast('Адрес скопирован'));
  });
}

function renderStakeModal() {
  const s = getStakeInfo();
  const apyLabel = Math.round(STAKE_APY * 100);
  const now = new Date();
  const canClaim = now >= STAKE_END;
  const claimLabel = canClaim
    ? `Забрать ${formatUSD(s.payoutUsd)}`
    : `Забрать после ${STAKE_END_LABEL}`;

  openModal('Стейкинг', `
    <div class="staking-modal">
      <div class="staking-card__top">
        <div class="staking-card__title">
          <span data-icon="layers" data-icon-size="sm"></span>
          <span>Активный стейк</span>
        </div>
        <span class="badge">${apyLabel}% годовых</span>
      </div>
      <p class="staking-card__desc">Средства заблокированы до <strong>${STAKE_END_LABEL}</strong></p>
      <div class="staking-card__grid">
        <div>
          <span class="muted"><span data-icon="banknote" data-icon-size="xs"></span> Сумма</span>
          <strong>${formatUSD(s.principalUsd)}</strong>
          <small class="staking-sub">${formatRUB(s.principalRub)}</small>
        </div>
        <div>
          <span class="muted"><span data-icon="calendar" data-icon-size="xs"></span> Доход</span>
          <strong class="green">+${formatUSD(s.profitUsd)}</strong>
          <small class="staking-sub green">+${formatRUB(Math.round(s.profitRub))}</small>
        </div>
      </div>
      <div class="staking-payout">
        <span class="muted">Вы получите</span>
        <strong class="staking-payout__amount">${formatUSD(s.payoutUsd)}</strong>
        <span class="staking-payout__rub">≈ ${formatRUB(Math.round(s.payoutRub))}</span>
      </div>
      <p class="form-hint" style="text-align:center;margin-bottom:16px">
        Курс: $1 = ${USD_RUB.toLocaleString('ru-RU', { minimumFractionDigits: 2 })} ₽ · Срок: ${s.days} дн.
      </p>
      <button class="btn btn--primary" id="btnClaimRewards" ${canClaim ? '' : 'disabled'}>
        <span data-icon="gift" data-icon-size="sm"></span> ${claimLabel}
      </button>
    </div>
  `);

  document.getElementById('btnClaimRewards').addEventListener('click', claimRewards);
}

function renderSwapModal() {
  const s = getStakeInfo();
  openModal('Обмен', `
    <p class="form-hint" style="margin-bottom:20px;text-align:center">
      Доступно в стейке: ${formatUSD(s.principalUsd)}
    </p>
    <button class="btn btn--primary" id="swapDemo">
      <span data-icon="repeat" data-icon-size="sm"></span> Обмен недоступен в стейке
    </button>
  `);

  document.getElementById('swapDemo').addEventListener('click', () => {
    showToast('Средства заблокированы до ' + STAKE_END_LABEL, 'error');
  });
}

function renderSettingsModal() {
  openModal('Настройки', `
    <div class="settings-item">
      <div class="settings-item__info">
        <span>Адрес кошелька</span>
        <small>${shortenAddress(wallet.address)}</small>
      </div>
      <button class="btn-icon" id="copyWalletAddr"><span data-icon="copy" data-icon-size="md"></span></button>
    </div>
    <div class="settings-item">
      <div class="settings-item__info">
        <span>Сбросить кошелёк</span>
        <small>Начальные данные</small>
      </div>
      <button class="btn btn--outline btn--sm" style="width:auto" disabled>Сброс</button>
    </div>
  `);

  document.getElementById('copyWalletAddr').addEventListener('click', () => {
    navigator.clipboard.writeText(wallet.address).then(() => showToast('Скопировано'));
  });
}

function claimRewards() {
  const s = getStakeInfo();
  if (new Date() < STAKE_END) {
    showToast('Доступно после ' + STAKE_END_LABEL, 'error');
    return;
  }
  addTransaction('reward', Math.round(s.payoutRub), 'Выплата стейка', 'RUB');
  saveWallet();
  renderHistory();
  showToast(`Получено ${formatUSD(s.payoutUsd)}`);
}

function switchTab(tab) {
  const walletTab = document.getElementById('walletTab');
  const historyTab = document.getElementById('historyTab');
  const profileTab = document.getElementById('profileTab');

  walletTab.style.display = tab === 'wallet' ? 'block' : 'none';
  historyTab.classList.toggle('active', tab === 'history');
  historyTab.style.display = tab === 'history' ? 'block' : 'none';
  profileTab.classList.toggle('active', tab === 'profile');
  profileTab.style.display = tab === 'profile' ? 'block' : 'none';

  document.querySelectorAll('.nav-item').forEach((n) => {
    n.classList.toggle('active', n.dataset.tab === tab);
  });

  if (tab === 'profile') refreshIcons(profileTab);
}

function init() {
  refreshIcons(document);
  refreshIcons(document.getElementById('profileTab'));
  renderBalance();
  renderHistory();

  document.querySelectorAll('[data-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.modal;
      if (m === 'send') renderSendModal();
      else if (m === 'receive') renderReceiveModal();
      else if (m === 'stake') renderStakeModal();
      else if (m === 'swap') renderSwapModal();
    });
  });

  document.getElementById('btnSettings').addEventListener('click', renderSettingsModal);
  document.getElementById('btnAccount').addEventListener('click', () => switchTab('profile'));

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', () => {
      if (item.dataset.tab === 'settings') {
        renderSettingsModal();
        return;
      }
      switchTab(item.dataset.tab);
    });
  });
}

init();
