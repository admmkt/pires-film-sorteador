// Duração em minutos: filme = duração total; série = duração do episódio.
const DURACOES = {
  movie: { curto: [0, 90], medio: [90, 120], longo: [120, 150], epico: [150, null] },
  tv: { curto: [0, 30], medio: [30, 60], longo: [60, null] },
};

// Países base do app; depois do escolhido, os outros são as alternativas por VPN, nesta ordem.
const PAISES = { BR: 'Brasil', US: 'EUA', PT: 'Portugal', ES: 'Espanha', GB: 'Reino Unido', MX: 'México', AR: 'Argentina' };

// Streamings (assinatura ou grátis) de um país no bloco "watch/providers" do TMDB, sem repetidos.
function streamingsDe(r) {
  const lista = [...(r?.flatrate || []), ...(r?.free || []), ...(r?.ads || [])];
  return lista.filter((p, i, a) => a.findIndex((q) => q.provider_id === p.provider_id) === i);
}

// Países alternativos (VPN) onde o título está em streaming, na ordem de PAISES.
function ondeVPN(resultados, base) {
  return Object.keys(PAISES).filter((c) => c !== base)
    .map((c) => ({ pais: c, nome: PAISES[c], provs: streamingsDe(resultados[c]) }))
    .filter((x) => x.provs.length);
}

// Países (ISO 3166-1) por região de origem; o TMDB aceita vários separados por "|".
const ORIGENS = {
  US: 'US', BR: 'BR',
  europa: 'GB|IE|FR|DE|IT|ES|PT|NL|BE|SE|NO|DK|FI|PL|AT|CH|GR|CZ|HU|RO|IS',
  latina: 'AR|MX|CL|CO|PE|UY|VE|CU|BO|PY|EC',
  asia: 'JP|KR|CN|HK|TW|IN|TH|PH|ID',
};

// Converte o estado da tela nos parâmetros do /discover do TMDB.
function montarFiltros(f) {
  const p = { watch_region: f.pais || 'BR', sort_by: 'popularity.desc', include_adult: 'false', 'vote_count.gte': '20' };
  // Sem streaming escolhido, ainda exige que o título esteja em algum streaming no país (assinatura ou grátis).
  p.with_watch_monetization_types = f.streamings.length ? 'flatrate' : 'flatrate|free|ads';
  if (f.streamings.length) p.with_watch_providers = f.streamings.join('|');
  // Vírgula = E: o título precisa ter todos os gêneros marcados. Invertida: exclui qualquer um dos marcados.
  if (f.generos.length) p[f.inverter ? 'without_genres' : 'with_genres'] = f.generos.join(f.inverter ? '|' : ',');
  const d = DURACOES[f.tipo][f.duracao];
  if (d) {
    if (d[0]) p['with_runtime.gte'] = String(d[0]);
    if (d[1]) p['with_runtime.lte'] = String(d[1]);
  }
  if (f.idioma) p.with_original_language = f.idioma;
  if (ORIGENS[f.origem]) p.with_origin_country = ORIGENS[f.origem];
  if (f.notaMin) p['vote_average.gte'] = String(f.notaMin);
  const campoData = f.tipo === 'movie' ? 'primary_release_date' : 'first_air_date';
  if (f.anoDe) p[campoData + '.gte'] = f.anoDe + '-01-01';
  if (f.anoAte) p[campoData + '.lte'] = f.anoAte + '-12-31';
  if (f.palavras.length) p[f.inverter ? 'without_keywords' : 'with_keywords'] = f.palavras.map((k) => k.id).join(f.inverter ? '|' : ',');
  // A época nunca é invertida: soma-se (E) aos temas marcados.
  if (f.epocaId) p.with_keywords = [p.with_keywords, f.epocaId].filter(Boolean).join(',');
  // O TMDB só filtra por pessoa no discover de filmes.
  if (f.tipo === 'movie' && f.pessoas.length) p.with_people = f.pessoas.map((x) => x.id).join(',');
  return p;
}

// Épocas: palavra-chave do TMDB (em inglês) e meses em que o modo automático a escolhe.
const EPOCAS = {
  carnaval: { nome: 'Carnaval', termo: 'carnival', meses: [2] },
  pascoa: { nome: 'Páscoa', termo: 'easter', meses: [4] },
  namorados: { nome: 'Dia dos Namorados', termo: "valentine's day", meses: [6] },
  ferias: { nome: 'Férias de verão', termo: 'summer vacation', meses: [1, 7] },
  halloween: { nome: 'Halloween', termo: 'halloween', meses: [10] },
  natal: { nome: 'Natal', termo: 'christmas', meses: [12] },
};
const epocaDoMes = (mes) => Object.keys(EPOCAS).find((k) => EPOCAS[k].meses.includes(mes)) || '';

// Limitador: depois de `max` sorteios trava por `minutos`. lim = { ativo, max, minutos, usos, ate }.
function usarSorteio(lim, agora) {
  if (!lim.ativo) return lim;
  const usos = lim.usos + 1;
  return usos >= lim.max ? { ...lim, usos: 0, ate: agora + lim.minutos * 60000 } : { ...lim, usos };
}
const travadoPor = (lim, agora) => (lim.ativo ? Math.max(0, lim.ate - agora) : 0);

// Sorteia um item ainda não visto; null se todos já saíram.
function sortearItem(lista, jaVisto, rand = Math.random) {
  const novos = lista.filter((x) => !jaVisto(x));
  return novos.length ? novos[Math.floor(rand() * novos.length)] : null;
}

if (typeof module !== 'undefined') module.exports = { EPOCAS, epocaDoMes, usarSorteio, travadoPor, montarFiltros, sortearItem, DURACOES, ORIGENS, PAISES, streamingsDe, ondeVPN };
