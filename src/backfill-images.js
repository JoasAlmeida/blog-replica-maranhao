// Coloca imagem destacada em posts ja publicados que ficaram sem.
// Uso: POST_IDS="8201,8202" node src/backfill-images.js
import 'dotenv/config';
import { getPost, fetchOgImage, uploadMedia, setFeaturedImage } from './wordpress.js';

const ids = (process.env.POST_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
if (!ids.length) throw new Error('Informe POST_IDS');

for (const id of ids) {
  const post = await getPost(id);
  const title = post.title.raw || post.title.rendered;
  if (post.featured_media) {
    console.log(`${id} ja tem imagem: ${title}`);
    continue;
  }
  const m = (post.content.raw || '').match(/class="credito-fonte"[\s\S]*?href="([^"]+)"/);
  if (!m) {
    console.log(`${id} sem link de fonte: ${title}`);
    continue;
  }
  const img = await fetchOgImage(m[1].replace(/&amp;/g, '&'));
  const mediaId = img && await uploadMedia(img, title);
  if (mediaId) {
    await setFeaturedImage(id, mediaId);
    console.log(`${id} imagem colocada: ${title}`);
  } else {
    console.log(`${id} nao achei imagem: ${title}`);
  }
}
