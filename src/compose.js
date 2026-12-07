// Monta o texto do post em um de dois modos:
//  - "trecho": titulo original, os primeiros paragrafos e um link "Leia a materia completa".
//  - "reescrita": o Claude reescreve a noticia com as regras de estilo do blog.
// Os dois modos terminam com o credito e o link para o blog de origem.

import Anthropic from '@anthropic-ai/sdk';
import { stripHtml, escapeHtml } from './text.js';

const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';

export function creditHtml(item, sourceName, readMore = true) {
  const autor = item.creator ? ` (por ${escapeHtml(item.creator)})` : '';
  return `\n<p class="credito-fonte"><strong>Fonte:</strong> <a href="${escapeHtml(item.link)}" target="_blank" rel="noopener">${escapeHtml(sourceName)}</a>${autor}.` +
    (readMore ? ` <a href="${escapeHtml(item.link)}" target="_blank" rel="noopener">Leia a matéria original</a>.` : '') + '</p>';
}

export function buildExcerpt(item, sourceName, maxChars = Number(process.env.EXCERPT_CHARS || 600)) {
  const text = stripHtml(item.contentEncoded || item.content || item.contentSnippet || '');
  const paragraphs = text.split('\n\n').map(p => p.trim()).filter(p => p.length > 40);

  const chosen = [];
  let size = 0;
  for (const p of paragraphs) {
    if (size + p.length > maxChars && chosen.length) break;
    chosen.push(p.length > maxChars ? p.slice(0, maxChars).replace(/\s+\S*$/, '') + '...' : p);
    size += p.length;
  }

  const body = chosen.map(p => `<p>${escapeHtml(p)}</p>`).join('\n');
  const resumo = (chosen[0] || '').slice(0, 160);

  return {
    titulo: stripHtml(item.title),
    resumo,
    corpo_html: body + `\n<p><a href="${escapeHtml(item.link)}" target="_blank" rel="noopener"><strong>Leia a matéria completa no ${escapeHtml(sourceName)}</strong></a></p>`,
    tags: [],
    categoria: process.env.WP_CATEGORY || 'Blogs do Maranhão'
  };
}

const SYSTEM_PROMPT = `Voce reescreve noticias de blogs do Maranhao para o portal Centro do Guilherme.

ESTILO obrigatorio:
- Linguagem clara e simples, frases curtas, voz ativa
- Sem travessoes (use virgula), sem ponto e virgula
- Sem markdown, hashtags, asteriscos
- Sem cliches, metaforas, generalizacoes, adjetivos vazios

CONTEUDO:
- Reescreva por completo, nunca copie frases da fonte
- Mantenha apenas fatos presentes no texto fonte. Nao invente dados, numeros, datas ou citacoes
- Citacoes entre aspas so se estiverem no texto fonte, palavra por palavra
- Lead com o fato principal, contexto no segundo paragrafo, detalhes nos seguintes
- 3 a 6 paragrafos curtos
- Nao mencione o blog de origem no corpo, o credito e adicionado depois

SAIDA: apenas JSON valido, sem texto antes ou depois. Formato:
{
  "titulo": "no maximo 90 caracteres",
  "resumo": "1 ou 2 frases, no maximo 160 caracteres",
  "corpo_html": "paragrafos em <p>...</p>, sem outras tags",
  "tags": ["3 a 5 tags em minusculas"],
  "categoria": "Maranhão | São Luís | Política | Polícia | Cidades | Economia"
}`;

export async function rewriteWithClaude(item, sourceName) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const sourceText = stripHtml(item.contentEncoded || item.content || item.contentSnippet || '').slice(0, 6000);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    messages: [{
      role: 'user',
      content: `Blog de origem: ${sourceName}\nTitulo original: ${item.title}\n\nTexto original:\n${sourceText}\n\nDevolva apenas o JSON.`
    }]
  });

  const text = response.content.find(b => b.type === 'text')?.text.trim() || '';
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`JSON invalido do Claude: ${cleaned.slice(0, 300)}`);
  }
  for (const k of ['titulo', 'resumo', 'corpo_html', 'categoria']) {
    if (!parsed[k]) throw new Error(`Campo ausente no JSON do Claude: ${k}`);
  }
  if (!Array.isArray(parsed.tags)) parsed.tags = [];
  return parsed;
}

export async function compose(item, sourceName, mode) {
  const post = mode === 'reescrita' ? await rewriteWithClaude(item, sourceName) : buildExcerpt(item, sourceName);
  post.corpo_html += creditHtml(item, sourceName, mode === 'reescrita');
  return post;
}
