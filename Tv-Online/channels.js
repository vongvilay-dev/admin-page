export const defaultChannels = [];

export function setDefaultChannels(list = []) {
  defaultChannels.length = 0;
  if (Array.isArray(list)) {
    defaultChannels.push(...dedupeChannels(list));
  }
}

export function makeChannelId(url = '', index = 0) {
  const raw = String(url).trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ch_${(hash >>> 0).toString(36)}_${index}`;
}

function normalizeUrl(url = '') {
  return String(url).trim().replace(/\/+$/, '').toLowerCase();
}

function normalizeName(name = '') {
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
    const key =
      by === 'name'
        ? normalizeName(ch.name)
        : by === 'both'
          ? `${normalizeUrl(ch.url)}|${normalizeName(ch.name)}`
          : normalizeUrl(ch.url);

    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({
      ...ch,
      order: result.length
    });
  }

  return result;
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
  const lines = String(m3uText).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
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
