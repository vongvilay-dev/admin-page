export const defaultChannels = [];

export function setDefaultChannels(list = []) {
  defaultChannels.length = 0;
  if (Array.isArray(list)) {
    defaultChannels.push(...dedupeChannels(list));
  }
}

export function makeChannelId(url = '', index = 0) {
  const raw = `${String(url).trim().toLowerCase()}_${index}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ch_${(hash >>> 0).toString(36)}_${index}`;
}

export function normalizeUrl(url = '') {
  return String(url).trim().replace(/\/+$/, '').toLowerCase();
}

export function normalizeName(name = '') {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\[[^\]]*\]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function dedupeChannels(channels = [], { by = 'url' } = {}) {
  const seen = new Set();
  const result = [];

  for (const ch of channels) {
    if (!ch || !ch.url) continue;

    const normUrl = normalizeUrl(ch.url);
    const normName = normalizeName(ch.name);

    const key =
      by === 'name'
        ? normName
        : by === 'both'
          ? `${normUrl}|${normName}`
          : normUrl;

    if (!key || seen.has(key)) continue;
    seen.add(key);

    result.push({
      ...ch,
      id: ch.id || makeChannelId(ch.url, result.length),
      order: result.length
    });
  }

  return result;
}

export function findDuplicateChannels(channels = [], { by = 'url' } = {}) {
  const map = new Map();

  channels.forEach((ch, index) => {
    if (!ch) return;
    const normUrl = normalizeUrl(ch.url);
    const normName = normalizeName(ch.name);
    const id = String(ch.id || '').trim();

    const key =
      by === 'name'
        ? normName
        : by === 'id'
          ? id
          : by === 'both'
            ? `${normUrl}|${normName}`
            : normUrl;

    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({ index, ...ch });
  });

  const groups = [];
  let duplicateCount = 0;

  for (const [key, items] of map.entries()) {
    if (items.length > 1) {
      groups.push({ key, count: items.length, items });
      duplicateCount += items.length - 1;
    }
  }

  groups.sort((a, b) => b.count - a.count);

  return {
    total: channels.length,
    uniqueCount: map.size,
    duplicateCount,
    groups
  };
}

function detectCountry(attrsText, groupTitle, name) {
  const m = attrsText.match(/tvg-country="([^"]*)"/i);
  if (m && m[1].trim()) return m[1].trim().toUpperCase();
  const hay = `${groupTitle} ${name}`.toLowerCase();
  if (hay.includes('laos') || hay.includes('lao')) return 'LA';
  if (hay.includes('thai')) return 'TH';
  if (hay.includes('vietnam') || hay.includes('vtv') || hay.includes('sctv')) return 'VN';
  return 'OTHER';
}

export function parseM3U(m3uText = '', { dedupeBy = 'url' } = {}) {
  const lines = String(m3uText)
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const list = [];

  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('#EXTINF:')) continue;

    const info = lines[i];
    const url = lines[i + 1] && !lines[i + 1].startsWith('#') ? lines[i + 1] : '';
    if (!url) continue;

    const attr = (key) => {
      const match = info.match(new RegExp(`${key}="([^"]*)"`, 'i'));
      return match ? match[1].trim() : '';
    };

    const commaIdx = info.lastIndexOf(',');
    const name = commaIdx !== -1 ? info.slice(commaIdx + 1).trim() : `Live Stream ${list.length + 1}`;
    const group = attr('group-title') || 'General';
    const logo = attr('tvg-logo');
    const country = detectCountry(info, group, name);

    list.push({
      id: makeChannelId(url, list.length),
      name,
      url,
      logo,
      category: group,
      country,
      order: list.length
    });
    i++;
  }

  return dedupeChannels(list, { by: dedupeBy });
}

export function deleteChannel(channels = [], target) {
  if (!target) return dedupeChannels(channels);
  const normTargetUrl = normalizeUrl(target);
  return dedupeChannels(
    channels.filter(ch => ch && ch.id !== target && normalizeUrl(ch.url) !== normTargetUrl)
  );
}

export function clearChannels(
  storageKey = 'iptv_channels_v1',
  prefixes = ['iptv', 'channel', 'm3u', 'playlist']
) {
  defaultChannels.length = 0;
  clearAllChannelStorages(prefixes);

  if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey);
  if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(storageKey);
  return [];
}

export function clearAllChannelStorages(prefixes = ['iptv', 'channel', 'm3u', 'playlist']) {
  const lowerPrefixes = prefixes.map(p => String(p).toLowerCase());

  const cleanStore = (store) => {
    if (!store) return;
    const keysToRemove = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!k) continue;
      const kl = k.toLowerCase();
      if (lowerPrefixes.some(p => kl.includes(p))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => store.removeItem(k));
  };

  if (typeof localStorage !== 'undefined') cleanStore(localStorage);
  if (typeof sessionStorage !== 'undefined') cleanStore(sessionStorage);
}

export async function clearChannelIndexedDB(dbNames = ['iptv_db', 'channels_db']) {
  if (typeof indexedDB === 'undefined') return;
  for (const name of dbNames) {
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
      req.onblocked = () => resolve(false);
    });
  }
}

export function saveChannels(channels = [], storageKey = 'iptv_channels_v1') {
  const clean = dedupeChannels(channels);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(storageKey, JSON.stringify(clean));
  }
  return clean;
}

export function loadChannels(storageKey = 'iptv_channels_v1', fallback = defaultChannels) {
  if (typeof localStorage === 'undefined') return dedupeChannels(fallback);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return dedupeChannels(fallback);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? dedupeChannels(parsed) : dedupeChannels(fallback);
  } catch {
    return dedupeChannels(fallback);
  }
}

export async function resetAndReplaceChannels({
  newChannels = [],
  m3uText = '',
  storageKey = 'iptv_channels_v1',
  prefixes = ['iptv', 'channel', 'm3u', 'playlist'],
  dbNames = ['iptv_db', 'channels_db'],
  dedupeBy = 'url'
} = {}) {
  clearChannels(storageKey, prefixes);
  await clearChannelIndexedDB(dbNames);

  const parsed = m3uText
    ? parseM3U(m3uText, { dedupeBy })
    : dedupeChannels(newChannels, { by: dedupeBy });

  setDefaultChannels(parsed);
  return saveChannels(parsed, storageKey);
}

