const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

let state = null;
let currentTab = 'dashboard';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function fmtDate(value) {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.ok === false) throw new Error(json.error || `Erro ${response.status}`);
  return json;
}

function showPanel(authenticated) {
  $('#loginCard').classList.toggle('hidden', authenticated);
  $('#adminPanel').classList.toggle('hidden', !authenticated);
}

async function checkAuth() {
  const json = await api('/api/admin/me');
  showPanel(json.authenticated);
  if (json.authenticated) await loadData();
}

async function loadData() {
  const json = await api('/api/admin/data');
  state = json.data;
  renderAll();
}

function setTab(tab) {
  currentTab = tab;
  $$('.tab-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab));
  $$('.tab-page').forEach((page) => page.classList.toggle('active', page.id === `tab-${tab}`));
  const names = { dashboard: 'Dashboard', settings: 'Informações', schedule: 'Agenda', ranking: 'Ranking', links: 'Links', clips: 'Clipes', videos: 'Vídeos', twitch: 'Twitch/API', events: 'Eventos' };
  $('#adminTitle').textContent = names[tab] || 'Painel';
}

function fieldHtml({ key, label, type = 'text', full = false, placeholder = '' }, value) {
  const cls = `field ${full ? 'full' : ''}`;
  const safeValue = escapeHtml(value ?? '');
  if (type === 'textarea') {
    return `<label class="${cls}"><span>${label}</span><textarea data-field="${key}" placeholder="${escapeHtml(placeholder)}">${safeValue}</textarea></label>`;
  }
  if (type === 'checkbox') {
    return `<label class="${cls}"><span>${label}</span><input type="checkbox" data-field="${key}" ${value ? 'checked' : ''}></label>`;
  }
  return `<label class="${cls}"><span>${label}</span><input type="${type}" data-field="${key}" value="${safeValue}" placeholder="${escapeHtml(placeholder)}"></label>`;
}

function renderSettings() {
  const settings = state.settings || {};
  const fields = [
    { key: 'streamerName', label: 'Nome do streamer' },
    { key: 'brandTitle', label: 'Nome da marca' },
    { key: 'twitchChannel', label: 'Canal Twitch sem @' },
    { key: 'pixKey', label: 'Chave Pix' },
    { key: 'heroTitle', label: 'Título grande do site' },
    { key: 'streamTitle', label: 'Título manual/fallback da live' },
    { key: 'streamSubtitle', label: 'Subtítulo do card' },
    { key: 'currentGame', label: 'Categoria manual/fallback' },
    { key: 'tagline', label: 'Frase do rodapé/topo' },
    { key: 'isLiveManual', label: 'Forçar status online manual', type: 'checkbox' },
    { key: 'heroDescription', label: 'Descrição principal', type: 'textarea', full: true }
  ];
  $('#settingsForm').innerHTML = fields.map((field) => fieldHtml(field, settings[field.key])).join('');

  const stats = state.stats || {};
  $('#statsForm').innerHTML = [
    { key: 'followers', label: 'Seguidores manual' },
    { key: 'hoursLive', label: 'Horas ao vivo manual' },
    { key: 'clips', label: 'Clipes manual' }
  ].map((field) => fieldHtml(field, stats[field.key])).join('');
}

function collectSettings() {
  const settings = { ...(state.settings || {}) };
  $('#settingsForm').querySelectorAll('[data-field]').forEach((input) => {
    settings[input.dataset.field] = input.type === 'checkbox' ? input.checked : input.value;
  });
  const stats = { ...(state.stats || {}) };
  $('#statsForm').querySelectorAll('[data-field]').forEach((input) => {
    stats[input.dataset.field] = input.value;
  });
  state.settings = settings;
  state.stats = stats;
}

const schemas = {
  schedule: [
    { key: 'day', label: 'Dia' },
    { key: 'time', label: 'Horário' },
    { key: 'title', label: 'Título' },
    { key: 'enabled', label: 'Ativo', type: 'checkbox' },
    { key: 'description', label: 'Descrição', type: 'textarea', full: true }
  ],
  links: [
    { key: 'icon', label: 'Ícone' },
    { key: 'title', label: 'Título' },
    { key: 'url', label: 'URL', full: true },
    { key: 'description', label: 'Descrição', type: 'textarea', full: true }
  ],
  clips: [
    { key: 'title', label: 'Título' },
    { key: 'game', label: 'Jogo/Categoria' },
    { key: 'views', label: 'Views' },
    { key: 'url', label: 'URL' },
    { key: 'description', label: 'Descrição', type: 'textarea', full: true }
  ],
  videos: [
    { key: 'title', label: 'Título' },
    { key: 'tag', label: 'Tag' },
    { key: 'url', label: 'URL', full: true },
    { key: 'description', label: 'Descrição', type: 'textarea', full: true }
  ],
  ranking: [
    { key: 'name', label: 'Nome' },
    { key: 'badge', label: 'Badge/frase' },
    { key: 'chat', label: 'Chat', type: 'number' },
    { key: 'clips', label: 'Clipes', type: 'number' },
    { key: 'support', label: 'Apoio', type: 'number' },
    { key: 'bonus', label: 'Bônus', type: 'number' }
  ]
};

const editorIds = {
  schedule: 'scheduleEditor',
  links: 'linksEditor',
  clips: 'clipsEditor',
  videos: 'videosEditor',
  ranking: 'rankingEditor'
};

function renderEditor(collection) {
  const items = state[collection] || [];
  const schema = schemas[collection];
  const el = $(`#${editorIds[collection]}`);
  el.innerHTML = items.map((item, index) => `
    <article class="editor-item" data-collection="${collection}" data-index="${index}">
      <div class="editor-head">
        <strong>${escapeHtml(item.title || item.name || item.day || `${collection} ${index + 1}`)}</strong>
        <button class="remove-btn" data-remove="${collection}" data-index="${index}">Remover</button>
      </div>
      <div class="form-grid">
        ${schema.map((field) => fieldHtml(field, item[field.key])).join('')}
      </div>
    </article>
  `).join('') || '<p class="muted">Nada cadastrado ainda.</p>';
}

function collectEditor(collection) {
  const items = [];
  $$(`[data-collection="${collection}"]`).forEach((card) => {
    const old = state[collection]?.[Number(card.dataset.index)] || {};
    const item = { id: old.id };
    card.querySelectorAll('[data-field]').forEach((input) => {
      const key = input.dataset.field;
      if (input.type === 'checkbox') item[key] = input.checked;
      else if (input.type === 'number') item[key] = Number(input.value || 0);
      else item[key] = input.value;
    });
    items.push(item);
  });
  state[collection] = items;
}

function collectAll() {
  collectSettings();
  Object.keys(editorIds).forEach(collectEditor);
}

function renderDashboard() {
  const twitch = state.twitch || {};
  const cards = [
    { label: 'Viewers agora', value: twitch.live ? (twitch.viewerCount || 0) : '--' },
    { label: 'Ranking', value: state.ranking?.length || 0 },
    { label: 'Agenda', value: state.schedule?.length || 0 },
    { label: 'Bot de chat', value: twitch.chatBotConnected ? 'ON' : 'OFF' }
  ];
  $('#dashboardCards').innerHTML = cards.map((card) => `
    <article class="admin-card">
      <span class="big-number">${escapeHtml(card.value)}</span>
      <p>${escapeHtml(card.label)}</p>
    </article>
  `).join('');
}

function renderTwitch() {
  const t = state.twitch || {};
  const env = t.env || {};
  const pills = [
    ['Canal', state.settings?.twitchChannel || '--'],
    ['Auth Twitch', t.authConnected ? `Conectado ${t.authLogin ? `como ${t.authLogin}` : ''}` : 'Não conectado'],
    ['Bot de chat', t.chatBotConnected ? 'Conectado' : 'Não conectado'],
    ['Client ID', env.hasClientId ? 'Configurado' : 'Faltando'],
    ['Client Secret', env.hasClientSecret ? 'Configurado' : 'Faltando'],
    ['EventSub Secret', env.hasEventSubSecret ? 'Configurado' : 'Faltando'],
    ['PUBLIC_BASE_URL', env.publicBaseUrl || 'Faltando'],
    ['Status live', t.live ? 'Online' : 'Offline'],
    ['Última sync', fmtDate(t.lastSyncAt)]
  ];
  $('#twitchStatus').innerHTML = pills.map(([label, value]) => `<div class="twitch-pill"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('');
}

function renderEvents() {
  const items = state.events || [];
  $('#adminEvents').innerHTML = items.length ? items.slice(0, 80).map((item) => `
    <article class="event-item">
      <div>
        <strong>${escapeHtml(item.title || item.type || 'Evento')}</strong>
        <p>${escapeHtml([item.user, item.detail].filter(Boolean).join(' • '))}</p>
      </div>
      <time>${escapeHtml(fmtDate(item.createdAt))}</time>
    </article>
  `).join('') : '<p class="muted">Nenhum evento registrado ainda.</p>';
}

function renderAll() {
  renderDashboard();
  renderSettings();
  Object.keys(editorIds).forEach(renderEditor);
  renderTwitch();
  renderEvents();
}

function addItem(collection, item) {
  collectAll();
  state[collection] = state[collection] || [];
  state[collection].push({ id: `tmp_${Date.now()}`, ...item });
  renderEditor(collection);
}

async function saveAll() {
  collectAll();
  const json = await api('/api/admin/data', {
    method: 'PUT',
    body: JSON.stringify({ data: state })
  });
  state = json.data;
  renderAll();
  showToast('Alterações salvas com sucesso.');
}

async function quickRank(action) {
  const name = $('#quickViewerName').value.trim();
  if (!name) return showToast('Digite o nome do viewer.');
  const payloads = {
    chat: { name, chat: 1, title: '+1 mensagem pelo painel' },
    clip: { name, clips: 1, bonus: 30, badge: 'Caçador de clipe', title: '+1 clipe pelo painel' },
    support: { name, support: 1, bonus: 20, badge: 'Fortalece demais', title: '+1 apoio pelo painel' },
    bonus: { name, bonus: 100, title: '+100 bônus pelo painel' }
  };
  await api('/api/admin/ranking/increment', { method: 'POST', body: JSON.stringify(payloads[action]) });
  await loadData();
  setTab('ranking');
  showToast('Ranking atualizado.');
}

function downloadBackup() {
  collectAll();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `backup-site-live-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function syncTwitch() {
  $('#twitchLog').textContent = 'Sincronizando com a Twitch...';
  const json = await api('/api/admin/twitch/sync', { method: 'POST', body: '{}' });
  $('#twitchLog').textContent = JSON.stringify(json.twitch, null, 2);
  await loadData();
  setTab('twitch');
  showToast('Twitch sincronizada.');
}

async function setupEventSub() {
  $('#twitchLog').textContent = 'Criando inscrições EventSub...';
  try {
    const json = await api('/api/admin/twitch/eventsub/setup', { method: 'POST', body: '{}' });
    $('#twitchLog').textContent = JSON.stringify(json.results, null, 2);
    await loadData();
    setTab('twitch');
    showToast('EventSub processado. Veja o resultado no log.');
  } catch (error) {
    $('#twitchLog').textContent = error.message;
    showToast(error.message);
  }
}

$('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#passwordInput').value }) });
    showPanel(true);
    await loadData();
    showToast('Login realizado.');
  } catch (error) {
    showToast(error.message);
  }
});

$('#logoutBtn').addEventListener('click', async () => {
  await api('/api/admin/logout', { method: 'POST', body: '{}' }).catch(() => null);
  showPanel(false);
});

$$('.tab-btn').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tab)));
$$('[data-tab-jump]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tabJump)));
$('#saveBtn').addEventListener('click', () => saveAll().catch((error) => showToast(error.message)));
$('#reloadBtn').addEventListener('click', () => loadData().then(() => showToast('Dados recarregados.')).catch((error) => showToast(error.message)));
$('#exportBtn').addEventListener('click', downloadBackup);
$('#syncTwitchBtn').addEventListener('click', () => syncTwitch().catch((error) => showToast(error.message)));
$('#eventSubBtn').addEventListener('click', setupEventSub);

$('#addSchedule').addEventListener('click', () => addItem('schedule', { day: 'Novo dia', time: '20:00', title: 'Nova live', description: 'Descrição da live', enabled: true }));
$('#addRanking').addEventListener('click', () => addItem('ranking', { name: 'NovoViewer', badge: 'Novo operador', chat: 0, clips: 0, support: 0, bonus: 0 }));
$('#addLink').addEventListener('click', () => addItem('links', { icon: '🔗', title: 'Novo link', description: 'Descrição', url: 'https://' }));
$('#addClip').addEventListener('click', () => addItem('clips', { title: 'Novo clipe', game: 'CS2', views: '0 views', description: 'Descrição', url: 'https://' }));
$('#addVideo').addEventListener('click', () => addItem('videos', { title: 'Novo vídeo', tag: 'Live', description: 'Descrição', url: 'https://' }));

['chat', 'clip', 'support', 'bonus'].forEach((action) => {
  document.querySelector(`[data-rank-action="${action}"]`).addEventListener('click', () => quickRank(action).catch((error) => showToast(error.message)));
});

document.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-remove]');
  if (!btn) return;
  const collection = btn.dataset.remove;
  const index = Number(btn.dataset.index);
  collectAll();
  state[collection].splice(index, 1);
  renderEditor(collection);
});

checkAuth().catch(() => showPanel(false));
