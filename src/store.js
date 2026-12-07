// Guarda o que ja foi processado, para nunca publicar a mesma noticia duas vezes.
// Em producao usa o Firestore (colecao propria, separada do blogautomatic).
// Sem FIREBASE_SERVICE_ACCOUNT, usa um arquivo local (bom para testes).

import fs from 'node:fs';
import path from 'node:path';

const COLLECTION = process.env.FIRESTORE_COLLECTION || 'blogs_ma_replicados';

function encodeId(key) {
  return Buffer.from(key).toString('base64url').slice(0, 200);
}

export async function createStore({ forceFile = false } = {}) {
  if (process.env.FIREBASE_SERVICE_ACCOUNT && !forceFile) return createFirestoreStore();
  return createFileStore(process.env.STORE_FILE || '.state/processados.json');
}

async function createFirestoreStore() {
  const { default: admin } = await import('firebase-admin');
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
  const db = admin.firestore();
  const col = db.collection(COLLECTION);

  return {
    kind: 'firestore',
    async has(key) {
      return (await col.doc(encodeId(key)).get()).exists;
    },
    async add(key, data) {
      await col.doc(encodeId(key)).set({ key, ...data, createdAt: Date.now() });
    },
    // Titulos publicados nas ultimas horas, para achar a mesma pauta vinda de outro blog.
    async recent(hours) {
      const since = Date.now() - hours * 3600 * 1000;
      const snap = await col.where('createdAt', '>=', since).get();
      return snap.docs.map(d => d.data()).filter(d => d.tokens);
    }
  };
}

function createFileStore(file) {
  let data = {};
  if (fs.existsSync(file)) data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const save = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  };

  return {
    kind: 'arquivo',
    async has(key) {
      return Boolean(data[encodeId(key)]);
    },
    async add(key, rec) {
      data[encodeId(key)] = { key, ...rec, createdAt: Date.now() };
      save();
    },
    async recent(hours) {
      const since = Date.now() - hours * 3600 * 1000;
      return Object.values(data).filter(d => d.createdAt >= since && d.tokens);
    }
  };
}
