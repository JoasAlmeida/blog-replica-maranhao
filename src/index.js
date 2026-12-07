import 'dotenv/config';
import { SOURCES } from './sources.js';
import { fetchFeed, isFresh } from './feeds.js';
import { isNews } from './filter.js';
import { titleTokens, similarity } from './text.js';
import { createStore } from './store.js';
import { compose } from './compose.js';
import { publishToWordPress, existsInWordPress } from './wordpress.js';

const DRY_RUN = process.env.DRY_RUN === '1';
const MODE = process.env.MODE === 'trecho' ? 'trecho' : 'reescrita';
const MAX_PER_RUN = Number(process.env.MAX_PER_RUN || 5);
const MAX_PER_SOURCE = Number(process.env.MAX_PER_SOURCE || 2);
const MAX_AGE_HOURS = Number(process.env.MAX_AGE_HOURS || 12);
const SIMILARITY = Number(process.env.SIMILARITY || 0.5);

async function main() {
  let store = await createStore();
  let recent;
  try {
    recent = await store.recent(48);
  } catch (err) {
    if (!DRY_RUN) throw err;
    // Na simulacao, um Firestore fora do ar nao impede de ver o resultado.
    console.warn(`Firestore indisponivel (${err.details || err.message}). Simulando com controle local.`);
    store = await createStore({ forceFile: true });
    recent = await store.recent(48);
  }
  console.log(`Ciclo iniciado. Modo: ${MODE}. Status no WP: ${process.env.WP_STATUS || 'draft'}. Controle: ${store.kind}.${DRY_RUN ? ' DRY RUN, nada sera publicado.' : ''}`);

  let total = 0;

  for (const src of SOURCES.filter(s => s.ativo)) {
    if (total >= MAX_PER_RUN) break;

    let items;
    try {
      items = await fetchFeed(src.url);
    } catch (err) {
      console.error(`\n[${src.nome}] feed falhou: ${err.message}`);
      continue;
    }
    console.log(`\n[${src.nome}] ${items.length} itens`);

    let fromSource = 0;
    for (const item of items) {
      if (total >= MAX_PER_RUN || fromSource >= MAX_PER_SOURCE) break;

      const key = item.link || item.guid;
      if (!key || await store.has(key)) continue;

      if (!isFresh(item, MAX_AGE_HOURS) || !isNews(item)) {
        if (!DRY_RUN) await store.add(key, { source: src.nome, status: 'ignorado' });
        continue;
      }

      // Mesma pauta ja publicada a partir de outro blog?
      const tokens = titleTokens(item.title);
      const twin = recent.find(r => similarity(r.tokens, tokens) >= SIMILARITY);
      if (twin) {
        console.log(`  = repetida (${src.nome}): ${item.title}\n    parecida com: ${twin.title} [${twin.source}]`);
        if (!DRY_RUN) await store.add(key, { source: src.nome, status: 'pauta-repetida', title: item.title });
        continue;
      }

      console.log(`  > ${item.title}`);
      try {
        const post = await compose(item, src.nome, MODE);

        if (DRY_RUN) {
          console.log(`    titulo: ${post.titulo}\n    categoria: ${post.categoria}\n    ---\n${post.corpo_html.replace(/^/gm, '    ')}\n`);
          recent.push({ tokens, title: item.title, source: src.nome });
          total++; fromSource++;
          continue;
        }

        if (await existsInWordPress(item.link)) {
          console.log('    ja existe no WordPress, pulando');
          await store.add(key, { source: src.nome, status: 'ja-existia', title: item.title, tokens });
          continue;
        }

        const wp = await publishToWordPress(post, item);
        await store.add(key, { source: src.nome, status: wp.status, postId: wp.id, title: item.title, tokens });
        recent.push({ tokens, title: item.title, source: src.nome });
        console.log(`    enviado ao WP, ID ${wp.id} (${wp.status}) ${wp.link}`);
        total++; fromSource++;
        await new Promise(r => setTimeout(r, 2000));
      } catch (err) {
        console.error(`    erro: ${err.message}`);
        if (err.code === 'SEM_IMAGEM') await store.add(key, { source: src.nome, status: 'sem-imagem', title: item.title });
      }
    }
  }

  console.log(`\nCiclo concluido. ${DRY_RUN ? 'Simulados' : 'Enviados'}: ${total}`);
}

main().catch(err => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
