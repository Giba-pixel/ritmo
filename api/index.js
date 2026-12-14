// Função da Vercel: recebe as ações do app e grava no Postgres (Neon).
import { neon } from '@neondatabase/serverless';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import '../lib/core.js';
import { banco, ESQUEMA } from '../lib/banco.js';

const derivar = promisify(scrypt);
export const cripto = {
  id: () => randomUUID(),
  token: () => randomBytes(32).toString('hex'),
  codigo: () => globalThis.RitmoCore.codigoAleatorio(randomBytes(8)),
  resumo: async t => createHash('sha256').update(t).digest('hex'),
  hash: async s => { const sal = randomBytes(16).toString('hex'); return sal + ':' + (await derivar(s, sal, 64)).toString('hex'); },
  confere: async (s, h) => { const [sal, k] = String(h).split(':'); return !!k && timingSafeEqual(Buffer.from(k, 'hex'), await derivar(s, sal, 64)); }
};

export function criarHandler(q) {
  let pronto;
  return async function (req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.method !== 'POST' || !String(req.headers['content-type'] || '').startsWith('application/json')) return res.status(405).json({ erro: 'Método não permitido' });
      if (!q) return res.status(500).json({ erro: 'Banco não configurado: falta a variável DATABASE_URL na Vercel' });
      pronto ||= (async () => { for (const s of ESQUEMA) await q(s, []); })().catch(e => { pronto = null; throw e; });
      await pronto;
      const corpo = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const token = /(?:^|;\s*)ritmo=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1] || null;
      const env = { exigeCodigo: true, adminEmail: process.env.ADMIN_EMAIL, adminCodigo: process.env.ADMIN_CODIGO };
      const r = await globalThis.RitmoCore.executar(banco(q), cripto, env, corpo.acao, corpo.dados || {}, token);
      if (r._token !== undefined) {
        const seguro = String(req.headers.host || '').startsWith('localhost') ? '' : ' Secure;';
        res.setHeader('Set-Cookie', `ritmo=${r._token}; Path=/; HttpOnly;${seguro} SameSite=Lax; Max-Age=${r._token ? 2592000 : 0}`);
        delete r._token;
      }
      res.status(200).json(r);
    } catch (e) {
      if (!(e instanceof globalThis.RitmoCore.Erro)) console.error(e);
      res.status(e.status || 500).json({ erro: e.status ? e.message : 'Erro no servidor. Tente novamente.' });
    }
  };
}
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const sql = url ? neon(url) : null;
export default criarHandler(sql ? (s, p) => sql.query(s, p) : null);
