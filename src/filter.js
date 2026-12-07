import { normalize } from './text.js';

// Descarta conteudo que nao e noticia: publieditorial, sorteios, frases, horoscopo etc.
const BLOCKLIST = [
  'publieditorial', 'publicidade', 'informe publicitario', 'conteudo patrocinado',
  'sorteio', 'horoscopo', 'frases para', 'bom dia', 'boa noite', 'aniversariante'
];

export function isNews(item) {
  const text = normalize(`${item.title || ''} ${(item.categories || []).join(' ')}`);
  return !BLOCKLIST.some(k => text.includes(k));
}
