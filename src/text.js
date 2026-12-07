const ENTITIES = {
  '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&#039;': "'", '&#39;': "'",
  '&lt;': '<', '&gt;': '>', '&#8211;': '-', '&#8212;': '-', '&#8216;': "'",
  '&#8217;': "'", '&#8220;': '"', '&#8221;': '"', '&#8230;': '...', '&hellip;': '...'
};

export function stripHtml(html = '') {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[#a-z0-9]+;/gi, m => ENTITIES[m] ?? ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*/g, '\n\n')
    .trim();
}

export function escapeHtml(s = '') {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Texto normalizado para comparar titulos: sem acento, minusculo, sem pontuacao.
export function normalize(s = '') {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

const STOP = new Set('a o as os de da do das dos e em no na nos nas um uma para por com que se ao aos sobre apos diz entre mais sem sua seu'.split(' '));

export function titleTokens(title) {
  return [...new Set(normalize(title).split(' ').filter(w => w.length > 2 && !STOP.has(w)))];
}

// Semelhanca de Jaccard entre dois conjuntos de palavras (0 a 1).
export function similarity(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}
