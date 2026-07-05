const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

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

function timeSince(value) {
  if (!value) return '--';
  const start = new Date(value).getTime();
  if (Number.isNaN(start)) return '--';
  const diff = Math.max(0, Date.now() - start);
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return hours ? `${hours}h ${mins}min` : `${mins}min`;
}

function setText(selector, value) {
  const el = $(selector);
  if (el) el.textContent = value;
}

function renderSchedule(items = []) {
  const grid = $('#scheduleGrid');
  grid.innerHTML = items.length ? items.map((item) => `
    <article class="schedule-card">
      <div class="day">${escapeHtml(item.day)}</div>
      <div class="time">${escapeHtml(item.time)}</div>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.description)}</p>
    </article>
  `).join('') : '<p class="muted">Nenhum horário cadastrado ainda.</p>';
}

function renderRanking(items = []) {
  const grid = $('#rankingGrid');
  const top = items.slice(0, 8);
  grid.innerHTML = top.length ? top.map((item, index) => `
    <article class="rank-card">
      <div class="rank-top">
        <span class="rank-position">#${index + 1}</span>
        <span class="rank-total">${escapeHtml(item.total || 0)}</span>
      </div>
      <h3>${escapeHtml(item.name)}</h3>
      <p>${escapeHtml(item.badge || 'Viewer da live')}</p>
      <div class="rank-stats">
        <span>💬 ${escapeHtml(item.chat || 0)}</span>
        <span>🎬 ${escapeHtml(item.clips || 0)}</span>
        <span>⚡ ${escapeHtml(item.support || 0)}</span>
      </div>
    </article>
  `).join('') : '<p class="muted">Ranking vazio por enquanto.</p>';
}

function renderCards(selector, items = [], kind = 'clip') {
  const grid = $(selector);
  grid.innerHTML = items.length ? items.map((item) => `
    <article class="content-card">
      <span class="tag">${escapeHtml(item.game || item.tag || 'Live')}</span>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.description)}</p>
      <p class="muted">${escapeHtml(item.views || '')}</p>
      <a href="${escapeHtml(item.url || '#')}" target="_blank" rel="noreferrer">Abrir ${kind}</a>
    </article>
  `).join('') : `<p class="muted">Nenhum ${kind} cadastrado ainda.</p>`;
}

function renderLinks(items = []) {
  const grid = $('#linksGrid');
  grid.innerHTML = items.length ? items.map((item) => `
    <article class="link-card">
      <span class="icon">${escapeHtml(item.icon || '🔗')}</span>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.description)}</p>
      <a href="${escapeHtml(item.url || '#')}" target="_blank" rel="noreferrer">Acessar</a>
    </article>
  `).join('') : '<p class="muted">Nenhum link cadastrado ainda.</p>';
}

function renderEvents(items = []) {
  const list = $('#eventsList');
  list.innerHTML = items.length ? items.map((item) => `
    <article class="event-item">
      <div>
        <strong>${escapeHtml(item.title || item.type || 'Evento')}</strong>
        <p>${escapeHtml(item.user ? `${item.user} • ${item.detail || ''}` : item.detail || '')}</p>
      </div>
      <time>${escapeHtml(fmtDate(item.createdAt))}</time>
    </article>
  `).join('') : '<p class="muted">Nenhum evento registrado ainda.</p>';
}

function applyTwitchData(data) {
  const settings = data.settings || {};
  const twitch = data.twitch || {};
  const isLive = Boolean(twitch.live || settings.isLiveManual);
  const channel = settings.twitchChannel || twitch.channel || 'seu_canal';
  const twitchUrl = `https://twitch.tv/${channel}`;
  const streamTitle = twitch.title || settings.streamTitle || 'Foco total na operação';
  const gameName = twitch.gameName || settings.currentGame || '--';

  document.title = `${settings.brandTitle || settings.streamerName || 'Live'} • ${streamTitle}`;
  $$('[data-brand]').forEach((el) => { el.textContent = settings.brandTitle || settings.streamerName || 'FUNNY'; });
  setText('#heroTitle', settings.heroTitle || 'Operação ao vivo');
  setText('#heroDescription', settings.heroDescription || 'Live ao vivo.');
  setText('#statFollowers', data.stats?.followers || '--');
  setText('#statHours', data.stats?.hoursLive || '--');
  setText('#statClips', data.stats?.clips || '--');
  setText('#streamTitle', streamTitle);
  setText('#streamSubtitle', settings.streamSubtitle || 'Precisão, caos e chat ao vivo.');
  setText('#channelName', `@${channel}`);
  setText('#gameName', gameName);
  setText('#viewerCount', isLive ? String(twitch.viewerCount || 0) : '--');
  setText('#startedAt', isLive ? timeSince(twitch.startedAt) : '--');
  setText('#liveStatus', isLive ? 'AO VIVO AGORA' : 'OFFLINE / PREPARANDO OPERAÇÃO');
  setText('#cardStatus', isLive ? 'ONLINE' : 'OFFLINE');
  setText('#syncInfo', twitch.error ? `Erro Twitch: ${twitch.error}` : `Atualizado: ${fmtDate(twitch.lastSyncAt || data.updatedAt)}`);

  $('#twitchButton').href = twitchUrl;
  $('#liveDot').classList.toggle('online', isLive);
  $('#cardStatus').classList.toggle('online', isLive);

  const copyPix = $('#copyPix');
  copyPix.onclick = async () => {
    const pix = settings.pixKey || '';
    if (!pix || pix === 'seu-pix-aqui') return showToast('Cadastre sua chave Pix no painel admin.');
    await navigator.clipboard.writeText(pix).catch(() => null);
    showToast('Pix copiado para a área de transferência.');
  };
}

async function loadSite() {
  try {
    const response = await fetch('/api/public');
    const json = await response.json();
    if (!json.ok) throw new Error(json.error || 'Erro ao carregar dados.');
    const data = json.data;
    applyTwitchData(data);
    renderSchedule(data.schedule);
    renderRanking(data.ranking);
    renderCards('#clipsGrid', data.clips, 'clipe');
    renderCards('#videosGrid', data.videos, 'vídeo');
    renderLinks(data.links);
    renderEvents(data.events);
  } catch (error) {
    showToast(error.message || 'Erro ao carregar site.');
  }
}

$('#menuToggle')?.addEventListener('click', () => $('#navLinks')?.classList.toggle('open'));
window.addEventListener('scroll', () => $('#header')?.classList.toggle('scrolled', window.scrollY > 10));
loadSite();
setInterval(loadSite, 60_000);
