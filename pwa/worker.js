// Serve o PWA e faz a ponte com o TMDB (a chave fica secreta aqui) e com o JustWatch (que não libera CORS).
import { conferir } from './justwatch.js';

// Só o que o app usa: assim ninguém aproveita a ponte para outra coisa.
const ROTAS = [
  /^\/discover\/(movie|tv)$/, /^\/genre\/(movie|tv)\/list$/, /^\/watch\/providers\/(movie|tv)$/,
  /^\/search\/(keyword|person)$/, /^\/(movie|tv)\/\d+$/,
];
const json = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

async function tmdb(url, env) {
  const caminho = url.pathname.slice('/api/tmdb'.length);
  if (!ROTAS.some((r) => r.test(caminho))) return json({ erro: 'rota não permitida' }, 404);
  if (!env.TMDB_KEY) return json({ erro: 'TMDB_KEY não configurada' }, 401);
  const destino = new URL('https://api.themoviedb.org/3' + caminho);
  destino.search = url.search;
  destino.searchParams.set('api_key', env.TMDB_KEY);
  try {
    const r = await fetch(destino);
    // O corpo de erro não é repassado, só o status.
    if (!r.ok) return json({ erro: 'TMDB' }, r.status);
    return new Response(r.body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch { return json({ erro: 'TMDB fora do ar' }, 502); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/tmdb/') && req.method === 'GET') return tmdb(url, env);
    if (url.pathname === '/api/justwatch' && req.method === 'POST') {
      try { return json(await conferir(await req.json())); } catch { return json(null); }
    }
    if (url.pathname.startsWith('/api/')) return json({ erro: 'não encontrado' }, 404);
    return env.ASSETS.fetch(req);
  },
};
