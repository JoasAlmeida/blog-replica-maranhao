import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseFeedString, isFresh } from '../src/feeds.js';
import { isNews } from '../src/filter.js';
import { titleTokens, similarity, stripHtml } from '../src/text.js';
import { buildExcerpt, creditHtml } from '../src/compose.js';

const xml = fs.readFileSync(new URL('./fixtures/feed.xml', import.meta.url), 'utf8');

test('le o feed e filtra antigas e publieditorial', async () => {
  const items = await parseFeedString(xml);
  assert.equal(items.length, 3);
  const ok = items.filter(i => isFresh(i, 12) && isNews(i));
  assert.deepEqual(ok.map(i => i.title), ['Explosão em lancha deixa seis feridos no Rio Preguiças, em Barreirinhas']);
});

test('trecho tem paragrafos, link de leia mais e credito com link', async () => {
  const [item] = await parseFeedString(xml);
  const post = buildExcerpt(item, 'Blog Teste', 300);
  const html = post.corpo_html + creditHtml(item, 'Blog Teste');
  assert.match(html, /<p>Uma lancha explodiu/);
  assert.doesNotMatch(html, /Capitania/); // respeita o limite de tamanho
  assert.match(html, /Leia a matéria completa no Blog Teste/);
  assert.match(html, /<strong>Fonte:<\/strong> <a href="https:\/\/exemplo\.com\.br\/2026\/12\/07\/explosao/);
  assert.match(html, /\(por Redação\)/);
  assert.doesNotMatch(html, /<img/);
});

test('detecta a mesma pauta vinda de outro blog', () => {
  const a = titleTokens('Explosão em lancha deixa seis feridos no Rio Preguiças, em Barreirinhas');
  const b = titleTokens('Lancha explode no Rio Preguiças e deixa seis feridos em Barreirinhas');
  const c = titleTokens('Braide anuncia Azzolini para Fazenda e Cirineu para o Planejamento');
  assert.ok(similarity(a, b) >= 0.5, `similaridade ${similarity(a, b)}`);
  assert.ok(similarity(a, c) < 0.2);
});

test('stripHtml limpa entidades', () => {
  assert.equal(stripHtml('<p>São&nbsp;Luís &#8211; MA</p>'), 'São Luís - MA');
});
