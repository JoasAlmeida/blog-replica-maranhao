import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CentroDoGuilhermeBot/1.0)' },
  customFields: {
    item: [
      ['media:content', 'mediaContent', { keepArray: false }],
      ['media:thumbnail', 'mediaThumbnail', { keepArray: false }],
      ['content:encoded', 'contentEncoded'],
      ['dc:creator', 'creator']
    ]
  }
});

export async function fetchFeed(url, limit = 10) {
  const feed = await parser.parseURL(url);
  return feed.items.slice(0, limit);
}

export async function parseFeedString(xml, limit = 10) {
  const feed = await parser.parseString(xml);
  return feed.items.slice(0, limit);
}

// Ignora noticias mais velhas que maxAgeHours.
export function isFresh(item, maxAgeHours, now = Date.now()) {
  const date = new Date(item.isoDate || item.pubDate || 0).getTime();
  if (!date) return false;
  return now - date <= maxAgeHours * 3600 * 1000;
}
