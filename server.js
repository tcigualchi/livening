require('dotenv').config();

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_PATH = path.resolve(ROOT, process.env.DATA_PATH || './data/db.json');
const ADMIN_COOKIE = 'live_admin_token';
const CACHE_MS = 60 * 1000;

let twitchCache = { at: 0, data: null, error: null };
let appTokenCache = { token: null, expiresAt: 0 };
let tmiClient = null;
let chatBotStatus = { connected: false, message: 'Bot de chat não configurado.' };

function nowIso() {
  return new Date().toISOString();
}

function randomId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function ensureDataDir() {
  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
}

function defaultData() {
  return {
    version: 1,
    updatedAt: nowIso(),
    settings: {
      streamerName: 'Funny',
      brandTitle: 'FUNNY',
      twitchChannel: process.env.TWITCH_CHANNEL || 'joaogualchi21',
      pixKey: 'seu-pix-aqui',
      heroTitle: 'Operação ao vivo',
      streamTitle: 'Foco total na operação',
      streamSubtitle: 'Precisão no código, caos no clutch e o chat julgando tudo.',
      heroDescription: 'Live de CS2, programação e jogos com estética tática: foco, disciplina, precisão, vitória e aquele caos que só acontece ao vivo.',
      currentGame: 'Counter-Strike 2 + Programação',
      isLiveManual: false,
      tagline: 'FOCO • DISCIPLINA • PRECISÃO • VITÓRIA',
      ctaPrimaryLabel: 'Assistir na Twitch',
      ctaSecondaryLabel: 'Ver agenda'
    },
    stats: {
      followers: '1.2K',
      hoursLive: '380h',
      clips: '42'
    },
    schedule: [
      { id: randomId('sch'), day: 'Segunda', time: '20:00', title: 'Live coding', description: 'Programando projetos da live, lapidando o site e transformando bug em conteúdo.', enabled: true },
      { id: randomId('sch'), day: 'Quarta', time: '20:30', title: 'CS2', description: 'Foco no clutch, disciplina na call, precisão quando a mira resolve colaborar.', enabled: true },
      { id: randomId('sch'), day: 'Sexta', time: '21:00', title: 'Jogos variados', description: 'O chat escolhe o caos: desafios, gameplay duvidosa e risada garantida.', enabled: true },
      { id: randomId('sch'), day: 'Domingo', time: '19:30', title: 'RDR2 / História', description: 'Gameplay bonita, história pesada e decisões que provavelmente vão dar ruim.', enabled: true }
    ],
    links: [
      { id: randomId('lnk'), title: 'Twitch', description: 'Assista às lives ao vivo e mande um salve no chat.', url: `https://twitch.tv/${process.env.TWITCH_CHANNEL || 'seu_canal'}`, icon: '🎯' },
      { id: randomId('lnk'), title: 'Discord', description: 'Entre na comunidade, jogue junto e acompanhe os projetos.', url: 'https://discord.gg/seuconvite', icon: '💬' },
      { id: randomId('lnk'), title: 'YouTube', description: 'Cortes, VODs, melhores momentos e clipes absurdos.', url: 'https://youtube.com/@seucanal', icon: '▶️' },
      { id: randomId('lnk'), title: 'Instagram', description: 'Bastidores, avisos de live e posts da comunidade.', url: 'https://instagram.com/seuusuario', icon: '📸' }
    ],
    clips: [
      { id: randomId('clp'), title: 'O clutch que ninguém esperava', description: 'Aquele round em que tudo parecia perdido, mas a precisão apareceu no último segundo.', game: 'CS2', views: '1.8K views', url: 'https://twitch.tv/seu_canal' },
      { id: randomId('clp'), title: 'A mira acordou do nada', description: 'Um momento raro de foco, disciplina e uma bala que salvou a operação.', game: 'CS2', views: '970 views', url: 'https://twitch.tv/seu_canal' },
      { id: randomId('clp'), title: 'Buguei o código e o chat junto', description: 'Live coding sincera: erro vermelho, café, risada e deploy na coragem.', game: 'Programação', views: '1.3K views', url: 'https://twitch.tv/seu_canal' }
    ],
    videos: [
      { id: randomId('vid'), title: 'Criando meu site da live ao vivo', description: 'Projeto completo com ranking, agenda, clipes e status.', url: 'https://twitch.tv/seu_canal/videos', tag: 'Programação' },
      { id: randomId('vid'), title: 'CS2: foco, disciplina e mira suspeita', description: 'Melhores momentos da live com jogadas boas e decisões ruins.', url: 'https://twitch.tv/seu_canal/videos', tag: 'CS2' }
    ],
    ranking: [
      { id: randomId('usr'), name: 'ChatLendario', badge: 'MVP do chat', chat: 420, clips: 8, support: 6, bonus: 300 },
      { id: randomId('usr'), name: 'AWPDoCaos', badge: 'Rei dos clipes', chat: 260, clips: 14, support: 3, bonus: 200 },
      { id: randomId('usr'), name: 'MiraTorta', badge: 'Sempre presente', chat: 510, clips: 2, support: 1, bonus: 100 },
      { id: randomId('usr'), name: 'SemFlashAmigo', badge: 'Fortalece demais', chat: 190, clips: 5, support: 7, bonus: 150 }
    ],
    events: [],
    twitch: {
      enabled: true,
      broadcasterId: '',
      lastSyncAt: null,
      live: false,
      title: '',
      gameName: '',
      viewerCount: 0,
      startedAt: null,
      thumbnailUrl: '',
      lastEventSubSetupAt: null,
      subscriptions: []
    },
    twitchAuth: null
  };
}

function readData() {
  ensureDataDir();
  if (!fs.existsSync(DATA_PATH)) {
    const data = defaultData();
    writeData(data);
    return data;
  }
  try {
    const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    return { ...defaultData(), ...data, settings: { ...defaultData().settings, ...(data.settings || {}) } };
  } catch (error) {
    const broken = `${DATA_PATH}.broken-${Date.now()}`;
    fs.renameSync(DATA_PATH, broken);
    const data = defaultData();
    writeData(data);
    return data;
  }
}

function writeData(data) {
  ensureDataDir();
  data.updatedAt = nowIso();
  const tmp = `${DATA_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DATA_PATH);
}

function safeString(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function safeBool(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

function safeNum(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRankingItem(item = {}) {
  const chat = Math.max(0, Math.floor(safeNum(item.chat)));
  const clips = Math.max(0, Math.floor(safeNum(item.clips)));
  const support = Math.max(0, Math.floor(safeNum(item.support)));
  const bonus = Math.max(0, Math.floor(safeNum(item.bonus)));
  const total = chat + clips * 50 + support * 35 + bonus;
  return {
    id: item.id || randomId('usr'),
    name: safeString(item.name, 'Viewer'),
    badge: safeString(item.badge, 'Viewer da live'),
    chat,
    clips,
    support,
    bonus,
    total
  };
}

function sortedRanking(data) {
  return (data.ranking || []).map(normalizeRankingItem).sort((a, b) => b.total - a.total);
}

function sanitizeDataForPublic(data) {
  const channel = data.settings?.twitchChannel || process.env.TWITCH_CHANNEL || '';
  return {
    updatedAt: data.updatedAt,
    settings: data.settings,
    stats: data.stats || {},
    schedule: (data.schedule || []).filter((item) => item.enabled !== false),
    links: data.links || [],
    clips: data.clips || [],
    videos: data.videos || [],
    ranking: sortedRanking(data),
    events: (data.events || []).slice(0, 12),
    twitch: {
      ...(data.twitch || {}),
      channel,
      authConnected: Boolean(data.twitchAuth?.accessToken),
      chatBotConnected: chatBotStatus.connected,
      tokenHidden: true
    }
  };
}

function sanitizeDataForAdmin(data) {
  return {
    updatedAt: data.updatedAt,
    settings: data.settings,
    stats: data.stats || {},
    schedule: data.schedule || [],
    links: data.links || [],
    clips: data.clips || [],
    videos: data.videos || [],
    ranking: sortedRanking(data),
    events: data.events || [],
    twitch: {
      ...(data.twitch || {}),
      authConnected: Boolean(data.twitchAuth?.accessToken),
      authLogin: data.twitchAuth?.login || '',
      authUserId: data.twitchAuth?.userId || '',
      scopes: data.twitchAuth?.scope || [],
      chatBotConnected: chatBotStatus.connected,
      chatBotMessage: chatBotStatus.message,
      env: {
        hasClientId: Boolean(process.env.TWITCH_CLIENT_ID),
        hasClientSecret: Boolean(process.env.TWITCH_CLIENT_SECRET),
        hasEventSubSecret: Boolean(process.env.EVENTSUB_SECRET),
        hasBotUsername: Boolean(process.env.TWITCH_BOT_USERNAME),
        hasBotToken: Boolean(process.env.TWITCH_BOT_OAUTH),
        publicBaseUrl: process.env.PUBLIC_BASE_URL || ''
      }
    }
  };
}

function mergeEditableData(current, incoming) {
  const next = { ...current };
  const settings = incoming.settings || {};
  next.settings = {
    ...current.settings,
    streamerName: safeString(settings.streamerName, current.settings.streamerName),
    brandTitle: safeString(settings.brandTitle, current.settings.brandTitle),
    twitchChannel: safeString(settings.twitchChannel, current.settings.twitchChannel).replace('@', '').trim(),
    pixKey: safeString(settings.pixKey, current.settings.pixKey),
    heroTitle: safeString(settings.heroTitle, current.settings.heroTitle),
    streamTitle: safeString(settings.streamTitle, current.settings.streamTitle),
    streamSubtitle: safeString(settings.streamSubtitle, current.settings.streamSubtitle),
    heroDescription: safeString(settings.heroDescription, current.settings.heroDescription),
    currentGame: safeString(settings.currentGame, current.settings.currentGame),
    tagline: safeString(settings.tagline, current.settings.tagline),
    ctaPrimaryLabel: safeString(settings.ctaPrimaryLabel, current.settings.ctaPrimaryLabel),
    ctaSecondaryLabel: safeString(settings.ctaSecondaryLabel, current.settings.ctaSecondaryLabel),
    isLiveManual: safeBool(settings.isLiveManual)
  };

  next.stats = {
    followers: safeString(incoming.stats?.followers, current.stats?.followers || ''),
    hoursLive: safeString(incoming.stats?.hoursLive, current.stats?.hoursLive || ''),
    clips: safeString(incoming.stats?.clips, current.stats?.clips || '')
  };

  next.schedule = Array.isArray(incoming.schedule) ? incoming.schedule.map((item) => ({
    id: item.id || randomId('sch'),
    day: safeString(item.day, 'Dia'),
    time: safeString(item.time, '20:00'),
    title: safeString(item.title, 'Live'),
    description: safeString(item.description, ''),
    enabled: item.enabled !== false
  })) : current.schedule;

  next.links = Array.isArray(incoming.links) ? incoming.links.map((item) => ({
    id: item.id || randomId('lnk'),
    title: safeString(item.title, 'Link'),
    description: safeString(item.description, ''),
    url: safeString(item.url, '#'),
    icon: safeString(item.icon, '🔗')
  })) : current.links;

  next.clips = Array.isArray(incoming.clips) ? incoming.clips.map((item) => ({
    id: item.id || randomId('clp'),
    title: safeString(item.title, 'Clipe'),
    description: safeString(item.description, ''),
    game: safeString(item.game, 'Live'),
    views: safeString(item.views, ''),
    url: safeString(item.url, '#')
  })) : current.clips;

  next.videos = Array.isArray(incoming.videos) ? incoming.videos.map((item) => ({
    id: item.id || randomId('vid'),
    title: safeString(item.title, 'Vídeo'),
    description: safeString(item.description, ''),
    tag: safeString(item.tag, 'Live'),
    url: safeString(item.url, '#')
  })) : current.videos;

  next.ranking = Array.isArray(incoming.ranking) ? incoming.ranking.map(normalizeRankingItem) : current.ranking;
  return next;
}

function adminSecret() {
  return process.env.ADMIN_PASSWORD || 'troque-essa-senha';
}

function signText(text) {
  return crypto.createHmac('sha256', adminSecret()).update(text).digest('hex');
}

function makeToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${signText(body)}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = signText(body);
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.iat || Date.now() - payload.iat > 1000 * 60 * 60 * 24 * 7) return null;
    return payload;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const payload = verifyToken(req.cookies?.[ADMIN_COOKIE]);
  if (!payload?.admin) return res.status(401).json({ ok: false, error: 'Não autorizado.' });
  next();
}

function addEvent(data, event) {
  data.events = data.events || [];
  data.events.unshift({
    id: randomId('evt'),
    createdAt: nowIso(),
    ...event
  });
  data.events = data.events.slice(0, 120);
}

function updateViewer(data, name, delta = {}, eventMeta = {}) {
  const cleanName = String(name || '').trim();
  if (!cleanName) return null;
  data.ranking = data.ranking || [];
  let viewer = data.ranking.find((item) => item.name.toLowerCase() === cleanName.toLowerCase());
  if (!viewer) {
    viewer = { id: randomId('usr'), name: cleanName, badge: 'Novo operador', chat: 0, clips: 0, support: 0, bonus: 0 };
    data.ranking.push(viewer);
  }
  viewer.chat = Math.max(0, safeNum(viewer.chat) + safeNum(delta.chat));
  viewer.clips = Math.max(0, safeNum(viewer.clips) + safeNum(delta.clips));
  viewer.support = Math.max(0, safeNum(viewer.support) + safeNum(delta.support));
  viewer.bonus = Math.max(0, safeNum(viewer.bonus) + safeNum(delta.bonus));
  if (delta.badge) viewer.badge = safeString(delta.badge, viewer.badge);
  const normalized = normalizeRankingItem(viewer);
  Object.assign(viewer, normalized);
  addEvent(data, {
    type: eventMeta.type || 'ranking',
    user: cleanName,
    title: eventMeta.title || 'Ranking atualizado',
    points: normalized.total,
    detail: eventMeta.detail || ''
  });
  return viewer;
}

function ignoreUser(login) {
  const value = process.env.IGNORE_CHAT_USERS || 'streamelements,nightbot,moobot,wizebot';
  const ignored = value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return ignored.includes(String(login || '').toLowerCase());
}

async function getAppToken() {
  if (appTokenCache.token && Date.now() < appTokenCache.expiresAt - 60_000) return appTokenCache.token;
  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) {
    throw new Error('TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET não configurados.');
  }
  const params = new URLSearchParams({
    client_id: process.env.TWITCH_CLIENT_ID,
    client_secret: process.env.TWITCH_CLIENT_SECRET,
    grant_type: 'client_credentials'
  });
  const response = await fetch(`https://id.twitch.tv/oauth2/token?${params.toString()}`, { method: 'POST' });
  const json = await response.json();
  if (!response.ok) throw new Error(json.message || 'Erro ao obter app token da Twitch.');
  appTokenCache = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return appTokenCache.token;
}

async function twitchApi(pathname, { token, method = 'GET', body } = {}) {
  const accessToken = token || await getAppToken();
  const response = await fetch(`https://api.twitch.tv/helix${pathname}`, {
    method,
    headers: {
      'Client-ID': process.env.TWITCH_CLIENT_ID || '',
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  if (!response.ok) {
    const message = json.message || json.error || `Erro Twitch ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.response = json;
    throw error;
  }
  return json;
}

async function getBroadcasterId(data, token) {
  if (data.twitch?.broadcasterId) return data.twitch.broadcasterId;
  const channel = data.settings?.twitchChannel || process.env.TWITCH_CHANNEL;
  if (!channel) throw new Error('Canal da Twitch não configurado.');
  const json = await twitchApi(`/users?login=${encodeURIComponent(channel)}`, { token });
  const user = json.data?.[0];
  if (!user) throw new Error(`Canal não encontrado: ${channel}`);
  data.twitch = data.twitch || {};
  data.twitch.broadcasterId = user.id;
  writeData(data);
  return user.id;
}

async function refreshUserTokenIfNeeded(data) {
  const auth = data.twitchAuth;
  if (!auth?.refreshToken) return null;
  if (auth.accessToken && Date.now() < safeNum(auth.expiresAt) - 120_000) return auth.accessToken;
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: auth.refreshToken,
    client_id: process.env.TWITCH_CLIENT_ID || '',
    client_secret: process.env.TWITCH_CLIENT_SECRET || ''
  });
  const response = await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', body: params });
  const json = await response.json();
  if (!response.ok) throw new Error(json.message || 'Erro ao renovar token de usuário.');
  data.twitchAuth = {
    ...auth,
    accessToken: json.access_token,
    refreshToken: json.refresh_token || auth.refreshToken,
    expiresAt: Date.now() + json.expires_in * 1000,
    scope: json.scope || auth.scope || []
  };
  writeData(data);
  return data.twitchAuth.accessToken;
}

async function fetchTwitchSnapshot(force = false) {
  if (!force && twitchCache.data && Date.now() - twitchCache.at < CACHE_MS) return twitchCache.data;
  const data = readData();
  const channel = data.settings?.twitchChannel || process.env.TWITCH_CHANNEL;
  if (!channel || !process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) {
    const fallback = sanitizeDataForPublic(data).twitch;
    twitchCache = { at: Date.now(), data: fallback, error: null };
    return fallback;
  }

  try {
    const token = await getAppToken();
    const users = await twitchApi(`/users?login=${encodeURIComponent(channel)}`, { token });
    const user = users.data?.[0];
    if (!user) throw new Error('Canal Twitch não encontrado.');

    const [streamJson, videosJson, clipsJson] = await Promise.all([
      twitchApi(`/streams?user_login=${encodeURIComponent(channel)}`, { token }),
      twitchApi(`/videos?user_id=${encodeURIComponent(user.id)}&first=3&type=archive`, { token }).catch(() => ({ data: [] })),
      twitchApi(`/clips?broadcaster_id=${encodeURIComponent(user.id)}&first=3`, { token }).catch(() => ({ data: [] }))
    ]);

    const stream = streamJson.data?.[0] || null;
    const updated = readData();
    updated.twitch = updated.twitch || {};
    updated.twitch.broadcasterId = user.id;
    updated.twitch.lastSyncAt = nowIso();
    updated.twitch.live = Boolean(stream);
    updated.twitch.title = stream?.title || '';
    updated.twitch.gameName = stream?.game_name || '';
    updated.twitch.viewerCount = stream?.viewer_count || 0;
    updated.twitch.startedAt = stream?.started_at || null;
    updated.twitch.thumbnailUrl = stream?.thumbnail_url ? stream.thumbnail_url.replace('{width}', '1280').replace('{height}', '720') : '';
    writeData(updated);

    const snapshot = {
      ...updated.twitch,
      channel,
      displayName: user.display_name,
      profileImageUrl: user.profile_image_url,
      videos: videosJson.data || [],
      clips: clipsJson.data || [],
      authConnected: Boolean(updated.twitchAuth?.accessToken),
      chatBotConnected: chatBotStatus.connected
    };
    twitchCache = { at: Date.now(), data: snapshot, error: null };
    return snapshot;
  } catch (error) {
    twitchCache = { at: Date.now(), data: sanitizeDataForPublic(data).twitch, error: error.message };
    return { ...twitchCache.data, error: error.message };
  }
}

function eventSubSecret() {
  return process.env.EVENTSUB_SECRET || '';
}

function verifyEventSubSignature(req, rawBody) {
  const secret = eventSubSecret();
  if (!secret) return false;
  const messageId = req.header('Twitch-Eventsub-Message-Id') || '';
  const timestamp = req.header('Twitch-Eventsub-Message-Timestamp') || '';
  const signature = req.header('Twitch-Eventsub-Message-Signature') || '';
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(messageId + timestamp + rawBody).digest('hex')}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

async function handleEventSubNotification(payload) {
  const data = readData();
  const subscriptionType = payload.subscription?.type || 'unknown';
  const event = payload.event || {};
  data.twitch = data.twitch || {};

  if (subscriptionType === 'stream.online') {
    data.twitch.live = true;
    data.twitch.startedAt = event.started_at || nowIso();
    addEvent(data, { type: 'stream.online', user: event.broadcaster_user_name || '', title: 'Live entrou online', detail: event.type || '' });
  } else if (subscriptionType === 'stream.offline') {
    data.twitch.live = false;
    addEvent(data, { type: 'stream.offline', user: event.broadcaster_user_name || '', title: 'Live ficou offline', detail: '' });
  } else if (subscriptionType === 'channel.follow') {
    updateViewer(data, event.user_name || event.user_login, { support: 1, bonus: 20, badge: 'Novo follow' }, { type: 'follow', title: 'Novo follow', detail: 'Follow recebido via EventSub' });
  } else if (subscriptionType === 'channel.subscribe') {
    updateViewer(data, event.user_name || event.user_login, { support: 3, bonus: 120, badge: 'Sub da operação' }, { type: 'sub', title: 'Novo sub', detail: 'Inscrição recebida via EventSub' });
  } else if (subscriptionType === 'channel.subscription.gift') {
    updateViewer(data, event.user_name || event.user_login, { support: 5, bonus: 160, badge: 'Gift lendário' }, { type: 'gift', title: 'Sub gift', detail: `${event.total || 1} gift(s)` });
  } else if (subscriptionType === 'channel.cheer') {
    updateViewer(data, event.user_name || event.user_login, { support: 1, bonus: Math.max(1, safeNum(event.bits)) }, { type: 'cheer', title: 'Cheer/Bits', detail: `${event.bits || 0} bits` });
  } else if (subscriptionType === 'channel.channel_points_custom_reward_redemption.add') {
    updateViewer(data, event.user_name || event.user_login, { support: 1, bonus: 30, badge: 'Pontos do canal' }, { type: 'channel_points', title: event.reward?.title || 'Resgate de pontos', detail: event.user_input || '' });
  } else if (subscriptionType === 'channel.chat.message') {
    updateViewer(data, event.chatter_user_name || event.chatter_user_login, { chat: 1 }, { type: 'chat', title: 'Mensagem no chat', detail: (event.message?.text || '').slice(0, 160) });
  } else {
    addEvent(data, { type: subscriptionType, user: event.user_name || event.broadcaster_user_name || '', title: 'Evento Twitch recebido', detail: JSON.stringify(event).slice(0, 220) });
  }

  writeData(data);
}

async function setupEventSubSubscriptions() {
  if (!process.env.PUBLIC_BASE_URL) throw new Error('PUBLIC_BASE_URL não configurado.');
  if (!eventSubSecret()) throw new Error('EVENTSUB_SECRET não configurado.');
  const data = readData();
  const appToken = await getAppToken();
  const userToken = await refreshUserTokenIfNeeded(data).catch(() => null);
  const broadcasterId = await getBroadcasterId(data, appToken);
  const callback = `${process.env.PUBLIC_BASE_URL.replace(/\/$/, '')}/api/twitch/eventsub`;

  const desired = [
    { type: 'stream.online', version: '1', tokenType: 'app', condition: { broadcaster_user_id: broadcasterId } },
    { type: 'stream.offline', version: '1', tokenType: 'app', condition: { broadcaster_user_id: broadcasterId } },
    { type: 'channel.follow', version: '2', tokenType: 'user', condition: { broadcaster_user_id: broadcasterId, moderator_user_id: data.twitchAuth?.userId || broadcasterId } },
    { type: 'channel.subscribe', version: '1', tokenType: 'user', condition: { broadcaster_user_id: broadcasterId } },
    { type: 'channel.subscription.gift', version: '1', tokenType: 'user', condition: { broadcaster_user_id: broadcasterId } },
    { type: 'channel.cheer', version: '1', tokenType: 'user', condition: { broadcaster_user_id: broadcasterId } },
    { type: 'channel.channel_points_custom_reward_redemption.add', version: '1', tokenType: 'user', condition: { broadcaster_user_id: broadcasterId } }
  ];

  if (process.env.ENABLE_EVENTSUB_CHAT === 'true') {
    desired.push({
      type: 'channel.chat.message',
      version: '1',
      tokenType: 'user',
      condition: { broadcaster_user_id: broadcasterId, user_id: data.twitchAuth?.userId || broadcasterId }
    });
  }

  const results = [];
  for (const item of desired) {
    const token = item.tokenType === 'user' ? userToken : appToken;
    if (!token) {
      results.push({ type: item.type, ok: false, error: 'Precisa conectar a Twitch pelo painel para este evento.' });
      continue;
    }
    try {
      const result = await twitchApi('/eventsub/subscriptions', {
        token,
        method: 'POST',
        body: {
          type: item.type,
          version: item.version,
          condition: item.condition,
          transport: { method: 'webhook', callback, secret: eventSubSecret() }
        }
      });
      results.push({ type: item.type, ok: true, data: result.data?.[0] || result });
    } catch (error) {
      const duplicate = String(error.message || '').toLowerCase().includes('already exists') || error.status === 409;
      results.push({ type: item.type, ok: duplicate, error: duplicate ? 'Já existia uma inscrição igual.' : error.message, response: error.response });
    }
  }

  const fresh = readData();
  fresh.twitch = fresh.twitch || {};
  fresh.twitch.lastEventSubSetupAt = nowIso();
  fresh.twitch.subscriptions = results;
  writeData(fresh);
  return results;
}

function startChatBot() {
  const channel = process.env.TWITCH_CHANNEL;
  const username = process.env.TWITCH_BOT_USERNAME;
  const password = process.env.TWITCH_BOT_OAUTH;
  if (!channel || !username || !password) {
    chatBotStatus = { connected: false, message: 'Configure TWITCH_CHANNEL, TWITCH_BOT_USERNAME e TWITCH_BOT_OAUTH para contar chat automaticamente.' };
    return;
  }
  let tmi;
  try {
    tmi = require('tmi.js');
  } catch {
    chatBotStatus = { connected: false, message: 'Dependência tmi.js não instalada.' };
    return;
  }
  tmiClient = new tmi.Client({
    options: { debug: false, skipUpdatingEmotesets: true },
    identity: { username, password },
    channels: [channel]
  });

  tmiClient.on('connected', () => {
    chatBotStatus = { connected: true, message: `Bot conectado no chat de ${channel}.` };
    console.log(`[chat] ${chatBotStatus.message}`);
  });

  tmiClient.on('disconnected', (reason) => {
    chatBotStatus = { connected: false, message: `Bot desconectado: ${reason}` };
    console.log(`[chat] ${chatBotStatus.message}`);
  });

  tmiClient.on('message', (chan, tags, message, self) => {
    if (self) return;
    const login = tags.username || '';
    if (ignoreUser(login)) return;
    const displayName = tags['display-name'] || login;
    const text = String(message || '').trim().toLowerCase();
    const data = readData();
    let delta = { chat: 1 };
    let meta = { type: 'chat', title: 'Mensagem no chat', detail: message.slice(0, 160) };

    if (['!clip', '!clipado', '!clipei', '!clipa'].includes(text)) {
      delta = { chat: 1, clips: 1, bonus: 30, badge: 'Caçador de clipe' };
      meta = { type: 'clip_command', title: 'Viewer marcou um clipe', detail: message.slice(0, 160) };
    } else if (['!apoio', '!fortaleceu', '!forca', '!tmj'].includes(text)) {
      delta = { chat: 1, support: 1, bonus: 15, badge: 'Fortalece demais' };
      meta = { type: 'support_command', title: 'Viewer fortaleceu a live', detail: message.slice(0, 160) };
    }
    updateViewer(data, displayName, delta, meta);
    writeData(data);
  });

  tmiClient.connect().catch((error) => {
    chatBotStatus = { connected: false, message: `Erro ao conectar bot: ${error.message}` };
    console.error('[chat]', error);
  });
}

app.disable('x-powered-by');
app.use(cookieParser());

app.post('/api/twitch/eventsub', express.raw({ type: '*/*', limit: '2mb' }), async (req, res) => {
  const rawBody = req.body?.toString('utf8') || '';
  if (!verifyEventSubSignature(req, rawBody)) return res.status(403).send('Invalid signature');
  let payload;
  try { payload = JSON.parse(rawBody); } catch { return res.status(400).send('Invalid JSON'); }
  const messageType = req.header('Twitch-Eventsub-Message-Type');

  if (messageType === 'webhook_callback_verification') {
    return res.status(200).type('text/plain').send(payload.challenge);
  }
  if (messageType === 'notification') {
    try {
      await handleEventSubNotification(payload);
      return res.status(204).send();
    } catch (error) {
      console.error('[eventsub]', error);
      return res.status(500).send('Event error');
    }
  }
  if (messageType === 'revocation') {
    const data = readData();
    addEvent(data, { type: 'eventsub.revocation', title: 'EventSub revogado', detail: `${payload.subscription?.type || ''}: ${payload.subscription?.status || ''}` });
    writeData(data);
    return res.status(204).send();
  }
  res.status(204).send();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR));

app.get('/health', (req, res) => res.json({ ok: true, at: nowIso() }));

app.get('/api/public', async (req, res) => {
  const data = readData();
  const publicData = sanitizeDataForPublic(data);
  const twitch = await fetchTwitchSnapshot().catch(() => publicData.twitch);
  res.json({ ok: true, data: { ...publicData, twitch: { ...publicData.twitch, ...twitch } } });
});

app.get('/api/admin/me', (req, res) => {
  const payload = verifyToken(req.cookies?.[ADMIN_COOKIE]);
  res.json({ ok: true, authenticated: Boolean(payload?.admin) });
});

app.post('/api/admin/login', (req, res) => {
  const password = req.body?.password || '';
  if (password !== adminSecret()) return res.status(401).json({ ok: false, error: 'Senha incorreta.' });
  const token = makeToken({ admin: true, iat: Date.now() });
  res.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(process.env.PUBLIC_BASE_URL?.startsWith('https://')),
    maxAge: 1000 * 60 * 60 * 24 * 7
  });
  res.json({ ok: true });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  res.clearCookie(ADMIN_COOKIE);
  res.json({ ok: true });
});

app.get('/api/admin/data', requireAdmin, (req, res) => {
  res.json({ ok: true, data: sanitizeDataForAdmin(readData()) });
});

app.put('/api/admin/data', requireAdmin, (req, res) => {
  const current = readData();
  const next = mergeEditableData(current, req.body?.data || {});
  addEvent(next, { type: 'admin.save', title: 'Painel admin salvo', detail: 'Agenda/informações atualizadas manualmente.' });
  writeData(next);
  res.json({ ok: true, data: sanitizeDataForAdmin(next) });
});

app.post('/api/admin/ranking/increment', requireAdmin, (req, res) => {
  const { name, chat = 0, clips = 0, support = 0, bonus = 0, badge = '', title = 'Ranking atualizado' } = req.body || {};
  const data = readData();
  const viewer = updateViewer(data, name, { chat, clips, support, bonus, badge }, { type: 'admin.ranking', title, detail: 'Atualizado pelo painel admin.' });
  writeData(data);
  res.json({ ok: true, viewer: normalizeRankingItem(viewer), ranking: sortedRanking(data) });
});

app.post('/api/admin/twitch/sync', requireAdmin, async (req, res) => {
  const snapshot = await fetchTwitchSnapshot(true);
  res.json({ ok: true, twitch: snapshot });
});

app.post('/api/admin/twitch/eventsub/setup', requireAdmin, async (req, res) => {
  try {
    const results = await setupEventSubSubscriptions();
    res.json({ ok: true, results });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/auth/twitch/start', requireAdmin, (req, res) => {
  if (!process.env.TWITCH_CLIENT_ID || !process.env.PUBLIC_BASE_URL) {
    return res.status(400).send('Configure TWITCH_CLIENT_ID e PUBLIC_BASE_URL no .env.');
  }
  const redirectUri = `${process.env.PUBLIC_BASE_URL.replace(/\/$/, '')}/auth/twitch/callback`;
  const scope = [
    'moderator:read:followers',
    'channel:read:subscriptions',
    'bits:read',
    'channel:read:redemptions',
    'user:read:chat',
    'user:bot',
    'channel:bot'
  ].join(' ');
  const state = makeToken({ twitchOAuth: true, iat: Date.now() });
  const params = new URLSearchParams({
    client_id: process.env.TWITCH_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    state
  });
  res.redirect(`https://id.twitch.tv/oauth2/authorize?${params.toString()}`);
});

app.get('/auth/twitch/callback', async (req, res) => {
  const { code, state, error, error_description } = req.query;
  if (error) return res.status(400).send(`Erro OAuth Twitch: ${error_description || error}`);
  const statePayload = verifyToken(state);
  if (!statePayload?.twitchOAuth) return res.status(400).send('State inválido.');
  try {
    const redirectUri = `${process.env.PUBLIC_BASE_URL.replace(/\/$/, '')}/auth/twitch/callback`;
    const params = new URLSearchParams({
      client_id: process.env.TWITCH_CLIENT_ID || '',
      client_secret: process.env.TWITCH_CLIENT_SECRET || '',
      code: String(code || ''),
      grant_type: 'authorization_code',
      redirect_uri: redirectUri
    });
    const tokenResponse = await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', body: params });
    const tokenJson = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error(tokenJson.message || 'Erro ao trocar code por token.');
    const userJson = await twitchApi('/users', { token: tokenJson.access_token });
    const user = userJson.data?.[0] || {};
    const data = readData();
    data.twitchAuth = {
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token,
      expiresAt: Date.now() + safeNum(tokenJson.expires_in, 3600) * 1000,
      scope: tokenJson.scope || [],
      userId: user.id || '',
      login: user.login || '',
      displayName: user.display_name || ''
    };
    data.twitch = data.twitch || {};
    data.twitch.broadcasterId = user.id || data.twitch.broadcasterId || '';
    addEvent(data, { type: 'twitch.oauth', title: 'Twitch conectada', user: user.display_name || user.login || '', detail: 'Autorização feita pelo painel admin.' });
    writeData(data);
    res.redirect('/admin.html?connected=twitch');
  } catch (err) {
    res.status(500).send(`Erro ao conectar Twitch: ${err.message}`);
  }
});

app.get('/admin', (req, res) => res.redirect('/admin.html'));
app.get('/', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

startChatBot();

app.listen(PORT, () => {
  console.log(`Site da live rodando em http://localhost:${PORT}`);
  console.log(`Painel admin: http://localhost:${PORT}/admin.html`);
});
