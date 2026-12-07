import axios from 'axios';

function cfg() {
  const url = process.env.WP_URL?.replace(/\/$/, '');
  const user = process.env.WP_USER;
  const pass = process.env.WP_APP_PASSWORD;
  if (!url || !user || !pass) throw new Error('Defina WP_URL, WP_USER e WP_APP_PASSWORD');
  return { url, auth: { username: user, password: pass } };
}

// Segunda trava contra duplicata: procura no proprio WordPress um post
// (publicado, rascunho ou agendado) que ja tenha o link da materia original.
export async function existsInWordPress(originalLink) {
  const { url, auth } = cfg();
  const slug = originalLink.replace(/\/$/, '').split('/').pop();
  if (!slug || slug.length < 8) return false;
  const res = await axios.get(`${url}/wp-json/wp/v2/posts`, {
    auth,
    params: { search: slug.replace(/-/g, ' ').slice(0, 80), status: 'publish,draft,pending,future', per_page: 20, context: 'edit' }
  });
  return res.data.some(p => (p.content?.raw || '').includes(originalLink));
}

export async function publishToWordPress(post, item) {
  const { url, auth } = cfg();
  const status = process.env.WP_STATUS || 'draft';

  const payload = {
    title: post.titulo,
    excerpt: post.resumo,
    content: post.corpo_html,
    status,
    categories: [await getOrCreateTerm('categories', post.categoria)].filter(Boolean),
    tags: (await Promise.all((post.tags || []).map(t => getOrCreateTerm('tags', t)))).filter(Boolean)
  };

  if (process.env.WP_AUTHOR_ID) payload.author = Number(process.env.WP_AUTHOR_ID);

  if (process.env.USE_SOURCE_IMAGE !== '0') {
    const mediaId = await featuredImageFor(item, post.titulo);
    if (mediaId) payload.featured_media = mediaId;
    else if (process.env.REQUIRE_IMAGE !== '0') {
      const e = new Error('sem imagem, materia nao publicada');
      e.code = 'SEM_IMAGEM';
      throw e;
    }
  }

  const res = await axios.post(`${url}/wp-json/wp/v2/posts`, payload, { auth });
  return res.data;
}

// Imagem destacada: primeiro a do feed, depois a og:image da pagina original.
export async function featuredImageFor(item, title) {
  let img = extractImageUrl(item);
  if (!img && item.link) img = await fetchOgImage(item.link);
  if (!img) {
    console.warn('    sem imagem na fonte');
    return null;
  }
  return uploadMedia(img, title);
}

export async function fetchOgImage(pageUrl) {
  try {
    const res = await axios.get(pageUrl, {
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CentroDoGuilhermeBot/1.0)' }
    });
    const html = String(res.data);
    const m = html.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i)
      || html.match(/<meta[^>]+name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i);
    return m ? m[1].replace(/&amp;/g, '&') : null;
  } catch (err) {
    console.warn('    og:image falhou:', err.message);
    return null;
  }
}

export async function setFeaturedImage(postId, mediaId) {
  const { url, auth } = cfg();
  await axios.post(`${url}/wp-json/wp/v2/posts/${postId}`, { featured_media: mediaId }, { auth });
}

export async function getPost(postId) {
  const { url, auth } = cfg();
  return (await axios.get(`${url}/wp-json/wp/v2/posts/${postId}`, { auth, params: { context: 'edit' } })).data;
}

export function extractImageUrl(item) {
  if (item.enclosure?.url && /image/.test(item.enclosure.type || 'image')) return item.enclosure.url;
  if (item.mediaContent?.$?.url) return item.mediaContent.$.url;
  if (item.mediaThumbnail?.$?.url) return item.mediaThumbnail.$.url;
  const m = (item.contentEncoded || item.content || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

export async function uploadMedia(imageUrl, title) {
  const { url, auth } = cfg();
  try {
    const img = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CentroDoGuilhermeBot/1.0)' } });
    if (!String(img.headers['content-type'] || '').startsWith('image/')) throw new Error('nao e imagem');
    const type = img.headers['content-type'] || 'image/jpeg';
    const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
    const res = await axios.post(`${url}/wp-json/wp/v2/media`, Buffer.from(img.data), {
      auth,
      headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="blogs-ma-${Date.now()}.${ext}"` },
      maxBodyLength: Infinity
    });
    await axios.post(`${url}/wp-json/wp/v2/media/${res.data.id}`, { alt_text: title }, { auth });
    console.log(`    imagem destacada: ${imageUrl}`);
    return res.data.id;
  } catch (err) {
    console.warn('    imagem nao enviada:', err.message);
    return null;
  }
}

const cache = new Map();
async function getOrCreateTerm(kind, name) {
  if (!name) return null;
  const key = `${kind}:${name.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key);
  const { url, auth } = cfg();
  try {
    const found = await axios.get(`${url}/wp-json/wp/v2/${kind}`, { auth, params: { search: name, per_page: 20 } });
    let term = found.data.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (!term) term = (await axios.post(`${url}/wp-json/wp/v2/${kind}`, { name }, { auth })).data;
    cache.set(key, term.id);
    return term.id;
  } catch (err) {
    console.warn(`  ${kind} "${name}" falhou:`, err.message);
    return null;
  }
}
