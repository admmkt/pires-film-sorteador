// Repositório público onde o app de Crítica grava o notas.json.
const GITHUB_NOTAS = 'admmkt/pires-film-criticas';

function lerSalvo() {
  try { return JSON.parse(localStorage.getItem('streamings')) || []; } catch { return []; }
}

// Netflix, Prime Video, Apple TV, Disney+, Paramount+, HBO Max e Crunchyroll (ids do TMDB).
const PADRAO_EXIBIDOS = [8, 119, 350, 337, 531, 1899, 283];

function lerExibidos() {
  try { return JSON.parse(localStorage.getItem('exibidos')) || PADRAO_EXIBIDOS; } catch { return PADRAO_EXIBIDOS; }
}

function lerPais() {
  try { return PAISES[localStorage.getItem('pais')] ? localStorage.getItem('pais') : 'BR'; } catch { return 'BR'; }
}

function lerLimite() {
  const padrao = { ativo: true, max: 1, minutos: 60, usos: 0, ate: 0 };
  try { return { ...padrao, ...JSON.parse(localStorage.getItem('limite')) }; } catch { return padrao; }
}

let limite = lerLimite();

const estado = {
  pais: lerPais(), tipo: 'movie', streamings: lerSalvo(), generos: [], duracao: '', notaMin: '', origem: '', idioma: '',
  anoDe: '', anoAte: '', pessoas: [], palavras: [], soPires: false, inverter: false, epoca: '',
};
let exibidos = lerExibidos();
let provedores = []; // todos os streamings do país, para a tela de configurações
const vistos = new Set();
const chaveVisto = (x) => `${estado.tipo}:${x.id}`;
let generosPorTipo = { movie: [], tv: [] };

// Críticas: arquivo embutido < cache da última leitura < GitHub (o mais novo vence).
async function carregarNotasRemotas() {
  try {
    const cache = localStorage.getItem('notasPires');
    if (cache) window.NOTAS_PIRES = JSON.parse(cache);
  } catch { /* sem cache: fica com o arquivo embutido */ }
  try {
    const r = await fetch(`https://api.github.com/repos/${GITHUB_NOTAS}/contents/notas.json`,
      { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
    if (!r.ok) return;
    const notas = await r.json();
    if (!notas || typeof notas !== 'object' || Array.isArray(notas)) return;
    window.NOTAS_PIRES = notas;
    try { localStorage.setItem('notasPires', JSON.stringify(notas)); } catch { /* só não guarda o cache */ }
  } catch { /* offline: fica com o cache */ }
}

function mostrarMensagem(html) {
  $('#resultado').innerHTML = `<p class="vazio">${html}</p>`;
}

// ---------- Filtros ----------

function renderStreamings(alvo, lista, marcados) {
  $(alvo).innerHTML = lista.map((p) => `
    <label class="streaming" title="${esc(p.provider_name)}">
      <input type="checkbox" value="${p.provider_id}" ${marcados.includes(p.provider_id) ? 'checked' : ''}>
      <img src="${IMG}w92${esc(p.logo_path)}" alt="">
      <span>${esc(p.provider_name)}</span>
    </label>`).join('');
}

$('#streamings').addEventListener('change', () => {
  estado.streamings = [...document.querySelectorAll('#streamings input:checked')].map((i) => Number(i.value));
  try { localStorage.setItem('streamings', JSON.stringify(estado.streamings)); } catch { /* sem armazenamento: só não lembra */ }
});

$('#pais').innerHTML = Object.entries(PAISES).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('');
$('#pais').value = estado.pais;
$('#pais').addEventListener('change', (e) => {
  estado.pais = e.target.value;
  try { localStorage.setItem('pais', estado.pais); } catch { /* sem armazenamento: só não lembra */ }
  carregarStreamings().catch((err) => mostrarMensagem(esc(err.message)));
});

async function carregarStreamings() {
  const [pm, pt] = await Promise.all([
    tmdb('/watch/providers/movie', { watch_region: estado.pais }),
    tmdb('/watch/providers/tv', { watch_region: estado.pais }),
  ]);
  const mapa = new Map();
  for (const p of [...pm.results, ...pt.results]) if (!mapa.has(p.provider_id)) mapa.set(p.provider_id, p);
  const prioridade = (p) => p.display_priorities?.[estado.pais] ?? 999;
  provedores = [...mapa.values()].sort((a, b) => prioridade(a) - prioridade(b))
    .filter((p, i) => i < 40 || exibidos.includes(p.provider_id));
  renderStreamings('#cfgStreamings', provedores, exibidos);
  aplicarExibidos();
}

function aplicarExibidos() {
  const lista = provedores.filter((p) => exibidos.includes(p.provider_id));
  // Marcados que não estão na tela (outro país ou ocultos) sairiam do filtro sem aparecer.
  estado.streamings = estado.streamings.filter((id) => lista.some((p) => p.provider_id === id));
  renderStreamings('#streamings', lista, estado.streamings);
}

$('#cfgStreamings').addEventListener('change', () => {
  exibidos = [...document.querySelectorAll('#cfgStreamings input:checked')].map((i) => Number(i.value));
  try { localStorage.setItem('exibidos', JSON.stringify(exibidos)); } catch { /* sem armazenamento: só não lembra */ }
  aplicarExibidos();
});

$('#abrirConfig').addEventListener('click', () => $('#config').showModal());

function renderGeneros() {
  $('#generos').innerHTML = generosPorTipo[estado.tipo].map((g) =>
    `<button type="button" class="chip" data-id="${g.id}" aria-pressed="${estado.generos.includes(g.id)}">${esc(g.name)}</button>`).join('');
}

$('#generos').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  const id = Number(b.dataset.id);
  estado.generos = estado.generos.includes(id) ? estado.generos.filter((x) => x !== id) : [...estado.generos, id];
  b.setAttribute('aria-pressed', estado.generos.includes(id));
});

const ROTULOS_DURACAO = {
  movie: { '': 'Qualquer', curto: 'Até 1h30', medio: '1h30 a 2h', longo: '2h a 2h30', epico: 'Mais de 2h30' },
  tv: { '': 'Qualquer', curto: 'Episódio até 30 min', medio: 'Episódio 30 a 60 min', longo: 'Episódio 60+ min' },
};

function renderDuracao() {
  estado.duracao = '';
  $('#duracao').innerHTML = Object.entries(ROTULOS_DURACAO[estado.tipo])
    .map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
}

$('#duracao').addEventListener('change', (e) => { estado.duracao = e.target.value; });
$('#notaMin').addEventListener('change', (e) => { estado.notaMin = e.target.value; });
$('#origem').addEventListener('change', (e) => { estado.origem = e.target.value; });
$('#idioma').addEventListener('change', (e) => { estado.idioma = e.target.value; });
$('#anoDe').addEventListener('change', (e) => { estado.anoDe = e.target.value; });
$('#anoAte').addEventListener('change', (e) => { estado.anoAte = e.target.value; });
$('#soPires').addEventListener('change', (e) => { estado.soPires = e.target.checked; });
$('#inverter').addEventListener('change', (e) => { estado.inverter = e.target.checked; });

// ---------- Época ----------

$('#epoca').innerHTML = '<option value="">Qualquer</option><option value="auto">Automática (pela data)</option>'
  + Object.entries(EPOCAS).map(([k, x]) => `<option value="${k}">${esc(x.nome)}</option>`).join('');
$('#epoca').addEventListener('change', (e) => {
  estado.epoca = e.target.value;
  const agora = epocaDoMes(new Date().getMonth() + 1);
  $('#dicaEpoca').textContent = estado.epoca !== 'auto' ? 'Filmes e séries da data comemorativa.'
    : agora ? `Agora: ${EPOCAS[agora].nome}.` : 'Nenhuma data comemorativa neste mês: sem filtro.';
});

const idsEpoca = {};
async function idEpoca() {
  const k = estado.epoca === 'auto' ? epocaDoMes(new Date().getMonth() + 1) : estado.epoca;
  if (!k) return null;
  if (!(k in idsEpoca)) {
    const { termo } = EPOCAS[k];
    const res = (await tmdb('/search/keyword', { query: termo })).results;
    idsEpoca[k] = (res.find((x) => x.name.toLowerCase() === termo) || res[0])?.id ?? null;
  }
  return idsEpoca[k];
}

// ---------- Limite de sorteios ----------

let relogio = null;
function salvarLimite() {
  try { localStorage.setItem('limite', JSON.stringify(limite)); } catch { /* sem armazenamento: vale só nesta sessão */ }
}

function atualizarTrava() {
  const resta = travadoPor(limite, Date.now());
  const travado = resta > 0;
  // Travado, nem o limite pode ser desligado: senão a trava não serve para nada.
  for (const s of ['#sortear', '#deNovo', '#limAtivo', '#limMax', '#limMin']) if ($(s)) $(s).disabled = travado;
  const seg = Math.ceil(resta / 1000);
  $('#sortear').textContent = travado ? `🔒 Libera em ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}` : '🎲 Sortear';
  $('#limStatus').textContent = travado ? 'Limite atingido. Aguarde a contagem.'
    : limite.ativo ? `Faltam ${limite.max - limite.usos} sorteio(s) até travar por ${limite.minutos} min.`
      : 'Depois desses sorteios, o botão trava e mostra a contagem até liberar.';
  if (travado && !relogio) relogio = setInterval(atualizarTrava, 1000);
  if (!travado && relogio) { clearInterval(relogio); relogio = null; }
}

$('#limAtivo').checked = limite.ativo;
$('#limMax').value = limite.max;
$('#limMin').value = limite.minutos;
$('#limAtivo').addEventListener('change', (e) => { limite = { ...limite, ativo: e.target.checked, usos: 0 }; salvarLimite(); atualizarTrava(); });
$('#limMax').addEventListener('change', (e) => { limite.max = Math.max(1, Math.round(e.target.value) || 1); e.target.value = limite.max; salvarLimite(); atualizarTrava(); });
$('#limMin').addEventListener('change', (e) => { limite.minutos = Math.max(1, Math.round(e.target.value) || 1); e.target.value = limite.minutos; salvarLimite(); atualizarTrava(); });

function trocarTipo(tipo) {
  if (estado.tipo === tipo) return;
  estado.tipo = tipo;
  estado.generos = []; // ids de gênero diferem entre filme e série
  document.querySelectorAll('[data-tipo]').forEach((x) => x.setAttribute('aria-checked', x.dataset.tipo === tipo));
  $('#avisoPessoa').hidden = estado.tipo === 'movie';
  renderGeneros();
  renderDuracao();
}
document.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => trocarTipo(b.dataset.tipo)));

// Busca com sugestões clicáveis que viram chips (pessoas e palavras-chave).
function configurarBusca({ form, input, sugestoes, chips, lista, buscar, rotulo }) {
  const renderChips = () => {
    $(chips).innerHTML = estado[lista].map((x) =>
      `<button type="button" class="chip ativo" data-id="${x.id}" aria-label="Remover ${esc(x.nome)}">${esc(x.nome)} ✕</button>`).join('');
  };
  $(form).addEventListener('submit', async (e) => {
    e.preventDefault();
    const termo = $(input).value.trim();
    if (!termo) return;
    try {
      const res = (await buscar(termo)).slice(0, 6);
      $(sugestoes).innerHTML = res.length
        ? res.map((x) => `<button type="button" data-id="${x.id}" data-nome="${esc(x.name)}">${esc(x.name)}${rotulo(x)}</button>`).join('')
        : '<span class="dica">Nada encontrado.</span>';
    } catch (err) { $(sugestoes).innerHTML = `<span class="dica">${esc(err.message)}</span>`; }
  });
  $(sugestoes).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const id = Number(b.dataset.id);
    if (!estado[lista].some((x) => x.id === id)) estado[lista].push({ id, nome: b.dataset.nome });
    $(sugestoes).innerHTML = '';
    $(input).value = '';
    renderChips();
  });
  $(chips).addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    estado[lista] = estado[lista].filter((x) => x.id !== Number(b.dataset.id));
    renderChips();
  });
}

const FUNCOES = { Acting: 'atuação', Directing: 'direção', Writing: 'roteiro', Production: 'produção' };

configurarBusca({
  form: '#formPessoa', input: '#buscaPessoa', sugestoes: '#resPessoa', chips: '#pessoas', lista: 'pessoas',
  buscar: async (t) => (await tmdb('/search/person', { query: t })).results,
  // Trabalho mais conhecido ao lado, para diferenciar homônimos.
  rotulo: (x) => ` <small>${esc([FUNCOES[x.known_for_department], x.known_for?.[0]?.title || x.known_for?.[0]?.name].filter(Boolean).join(' · '))}</small>`,
});
configurarBusca({
  form: '#formPalavra', input: '#buscaPalavra', sugestoes: '#resPalavra', chips: '#palavras', lista: 'palavras',
  buscar: async (t) => (await tmdb('/search/keyword', { query: t })).results,
  rotulo: () => '',
});

// ---------- Sorteio ----------

async function sortearDescoberta() {
  const params = montarFiltros({ ...estado, epocaId: await idEpoca() });
  const primeira = await tmdb(`/discover/${estado.tipo}`, params);
  if (!primeira.total_results) return null;
  // shortcut: sorteia só entre as 25 primeiras páginas (~500 mais populares); aumentar se ficar repetitivo.
  const paginas = Math.min(primeira.total_pages, 25);
  for (let t = 0; t < 4; t++) {
    const pag = 1 + Math.floor(Math.random() * paginas);
    const dados = pag === 1 ? primeira : await tmdb(`/discover/${estado.tipo}`, { ...params, page: pag });
    const item = sortearItem(dados.results, (x) => vistos.has(chaveVisto(x)));
    if (item) return item;
  }
  vistos.clear(); // tudo já saiu: recomeça a rodada
  return sortearItem(primeira.results, () => false);
}

function sortearPires() {
  const lista = Object.keys(window.NOTAS_PIRES)
    .filter((k) => k.startsWith(estado.tipo + ':'))
    .map((k) => ({ id: Number(k.split(':')[1]) }));
  const item = sortearItem(lista, (x) => vistos.has(chaveVisto(x)));
  if (item || !lista.length) return item;
  vistos.clear();
  return sortearItem(lista, () => false);
}

async function sortear() {
  if (travadoPor(limite, Date.now())) return;
  const botao = $('#sortear');
  botao.disabled = true;
  $('#resultado').classList.add('carregando');
  try {
    const item = estado.soPires ? sortearPires() : await sortearDescoberta();
    if (!item) {
      return mostrarMensagem(estado.soPires
        ? 'Ainda não há recomendações Pires Film para este tipo.'
        : 'Nenhum título com esses filtros. Tente afrouxar algum.');
    }
    vistos.add(chaveVisto(item));
    const d = await tmdb(`/${estado.tipo}/${item.id}`, {
      append_to_response: 'credits,videos,watch/providers',
      include_video_language: 'pt,en,null',
    });
    renderResultado(d);
    guardarUltimo(d);
    $('.palco').scrollTo({ top: 0 });
    limite = usarSorteio(limite, Date.now());
    salvarLimite();
  } catch (e) {
    mostrarMensagem(esc(e.message));
  } finally {
    botao.disabled = false;
    $('#resultado').classList.remove('carregando');
    atualizarTrava();
  }
}

// O celular fecha apps em segundo plano: o último sorteado volta à tela ao reabrir (importa com o limite ativo).
function guardarUltimo(d) {
  const { results } = d['watch/providers'];
  const resumo = {
    ...d,
    credits: { cast: d.credits.cast.slice(0, 6), crew: d.credits.crew.filter((c) => c.job === 'Director') },
    'watch/providers': { results: Object.fromEntries(Object.keys(PAISES).filter((c) => results[c]).map((c) => [c, results[c]])) },
  };
  try { localStorage.setItem('ultimo', JSON.stringify({ tipo: estado.tipo, d: resumo })); } catch { /* só não lembra */ }
}
function restaurarUltimo() {
  if ($('.filme') || $('#sortear').disabled && !travadoPor(limite, Date.now())) return; // já sorteou ou está sorteando
  try {
    const { tipo, d } = JSON.parse(localStorage.getItem('ultimo'));
    trocarTipo(tipo);
    renderResultado(d);
    vistos.add(chaveVisto(d));
    atualizarTrava();
  } catch { /* nada guardado */ }
}

$('#sortear').addEventListener('click', sortear);

function duracaoTexto(d) {
  if (estado.tipo === 'movie') {
    return d.runtime ? `${Math.floor(d.runtime / 60)}h${String(d.runtime % 60).padStart(2, '0')}` : '';
  }
  const ep = d.episode_run_time?.[0];
  const temps = d.number_of_seasons ? `${d.number_of_seasons} temporada${d.number_of_seasons > 1 ? 's' : ''}` : '';
  return [temps, ep ? `episódios de ${ep} min` : ''].filter(Boolean).join(' · ');
}

function renderResultado(d) {
  const titulo = d.title || d.name;
  const original = d.original_title || d.original_name;
  const ano = (d.release_date || d.first_air_date || '').slice(0, 4);
  const pires = window.NOTAS_PIRES[`${estado.tipo}:${d.id}`];
  const direcao = estado.tipo === 'movie'
    ? d.credits.crew.filter((c) => c.job === 'Director').map((c) => c.name)
    : (d.created_by || []).map((c) => c.name);
  const elenco = d.credits.cast.slice(0, 6).map((c) => c.name);
  const todos = d['watch/providers'].results;
  const br = todos[estado.pais];
  const ondeVer = streamingsDe(br);
  const aluguel = [...(br?.rent || []), ...(br?.buy || [])].filter((p, i, a) => a.findIndex((q) => q.provider_id === p.provider_id) === i);
  const vpn = ondeVer.length ? [] : ondeVPN(todos, estado.pais).slice(0, 3);
  const trailer = d.videos.results.find((v) => v.site === 'YouTube' && v.type === 'Trailer')
    || d.videos.results.find((v) => v.site === 'YouTube');

  $('#resultado').innerHTML = `
    ${bannerHtml(d)}
    <article class="filme">
      ${d.poster_path ? `<img class="poster" src="${IMG}w500${esc(d.poster_path)}" alt="Pôster de ${esc(titulo)}">` : '<div class="poster sem"></div>'}
      <div class="info">
        <h1>${esc(titulo)} ${ano ? `<span class="ano">(${ano})</span>` : ''}</h1>
        ${original && original !== titulo ? `<p class="original">${esc(original)}</p>` : ''}
        <p class="meta">${esc([duracaoTexto(d), d.genres.map((g) => g.name).join(', ')].filter(Boolean).join(' · '))}</p>

        <div class="notas">
          ${pires
            ? `<div class="nota-pires"><span class="selo">Nota Pires Film</span><strong>${esc(pires.nota)}</strong></div>`
            : '<div class="nota-pires sem-nota"><span class="selo">Nota Pires Film</span><strong>—</strong></div>'}
          <div class="nota-tmdb"><span>TMDB</span><strong>${d.vote_average ? d.vote_average.toFixed(1) : '—'}</strong><small>${d.vote_count} votos</small></div>
        </div>
        ${pires?.critica ? `<blockquote class="critica"><span>Crítica Pires Film</span>${esc(pires.critica)}</blockquote>` : ''}

        <p class="sinopse">${esc(d.overview || 'Sinopse indisponível em português.')}</p>
        ${direcao.length ? `<p><b>${estado.tipo === 'movie' ? 'Direção' : 'Criação'}:</b> ${esc(direcao.join(', '))}</p>` : ''}
        ${elenco.length ? `<p><b>Elenco:</b> ${esc(elenco.join(', '))}</p>` : ''}

        <div class="onde">
          <b>Onde assistir:</b>
          ${ondeVer.length
            ? ondeVer.map((p) => `<span class="prov ${estado.streamings.includes(p.provider_id) ? 'meu' : ''}" data-id="${p.provider_id}" title="${esc(p.provider_name)}">
                <img src="${IMG}w92${esc(p.logo_path)}" alt="">${esc(p.provider_name)}</span>`).join('')
            : aluguel.length
              ? `<span class="dica">Só para alugar ou comprar: ${esc(aluguel.map((p) => p.provider_name).join(', '))}.</span>`
              : `<span class="dica">Ainda não está em nenhum streaming em ${esc(PAISES[estado.pais])}.</span>`}
          ${vpn.map((x) => `<p class="vpn">Por VPN · <b>${esc(x.nome)}</b>: ${esc(x.provs.map((p) => p.provider_name).join(', '))}</p>`).join('')}
        </div>

        <div class="acoes">
          <button type="button" class="sortear pequeno" id="deNovo">🎲 Sortear outro</button>
          ${trailer ? `<a class="botao" href="https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}" target="_blank" rel="noopener">▶ Trailer</a>` : ''}
          ${navigator.share ? '<button type="button" class="botao" id="compartilhar">Compartilhar</button>' : ''}
          ${br?.link ? `<a class="botao" href="${esc(br.link)}" target="_blank" rel="noopener">Ver no TMDB</a>` : ''}
        </div>
      </div>
    </article>`;
  $('#deNovo').addEventListener('click', sortear);
  const url = `https://www.themoviedb.org/${estado.tipo}/${d.id}`; // fixado agora: o tipo pode mudar depois
  $('#compartilhar')?.addEventListener('click', () => navigator.share({
    title: titulo, text: `Sorteado no Pires Film: ${titulo}${ano ? ` (${ano})` : ''}`, url,
  }).catch(() => {}));
  if (ondeVer.length) conferirJustWatch(d, ondeVer);
}

async function conferirNoServidor(dados) {
  const r = await fetch('/api/justwatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) });
  return r.ok ? r.json() : null;
}

async function conferirJustWatch(d, ondeVer) {
  const nota = document.createElement('p');
  nota.className = 'vpn';
  nota.textContent = 'Conferindo no JustWatch…';
  $('.onde').append(nota);
  const ids = await conferirNoServidor({
    titulos: [d.original_title || d.original_name, d.title || d.name], tmdbId: d.id, tipo: estado.tipo, pais: estado.pais,
  }).catch(() => null);
  if (!nota.isConnected) return; // já sorteou outro
  if (!ids) { nota.textContent = 'Não foi possível conferir no JustWatch agora.'; return; }
  for (const p of ondeVer) {
    const el = document.querySelector(`.prov[data-id="${p.provider_id}"]`);
    const ok = ids.includes(p.provider_id);
    el?.classList.add(ok ? 'confirmado' : 'duvida');
    el?.setAttribute('title', `${p.provider_name} — ${ok ? 'confirmado' : 'não confirmado'} no JustWatch`);
  }
  nota.textContent = '✓ confirmado no JustWatch · ⚠ não confirmado';
}

// ---------- Início ----------

async function iniciar() {
  renderDuracao();
  atualizarTrava();
  carregarNotasRemotas(); // o cache entra na hora; a versão do GitHub chega depois
  restaurarUltimo();
  try {
    const [, gm, gt] = await Promise.all([carregarStreamings(), tmdb('/genre/movie/list'), tmdb('/genre/tv/list')]);
    generosPorTipo = { movie: gm.genres, tv: gt.genres };
    renderGeneros();
  } catch (e) {
    if (!$('.filme')) mostrarMensagem(esc(e.message)); // offline, mantém o último sorteado na tela
  }
}

iniciar();
