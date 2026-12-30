// O TMDB é acessado pela ponte em worker.js, que guarda a chave.
const API = '/api/tmdb';
const IMG = 'https://image.tmdb.org/t/p/';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function tmdb(caminho, params = {}) {
  const url = new URL(API + caminho, location.origin);
  url.search = new URLSearchParams({ language: 'pt-BR', ...params });
  let r;
  try { r = await fetch(url); } catch { throw new Error('Sem conexão com a internet.'); }
  if (!r.ok) throw new Error(r.status === 401 ? 'Chave do TMDB ausente ou inválida no servidor.' : `O TMDB respondeu com erro ${r.status}.`);
  return r.json();
}

// Banner do título com descrição curta por cima (usado nos dois apps).
function bannerHtml(d) {
  return d.backdrop_path ? `<div class="banner"><img src="${IMG}w1280${esc(d.backdrop_path)}" alt=""></div>` : '';
}
