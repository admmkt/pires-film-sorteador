// Conferência independente da disponibilidade direto no JustWatch (API GraphQL pública, não oficial).
// Roda no Worker porque o JustWatch não libera CORS para o navegador.
const QUERY = `query($country: Country!, $language: Language!, $filter: TitleFilter) {
  popularTitles(country: $country, first: 10, filter: $filter) { edges { node {
    objectType content(country: $country, language: $language) { externalIds { tmdbId } }
    offers(country: $country, platform: WEB) { monetizationType package { packageId } }
  } } } }`;
const STREAMING = ['FLATRATE', 'FREE', 'ADS'];

// IDs de streaming (iguais aos provider_id do TMDB) do título certo; null se ele não aparece na busca.
function idsStreaming(edges, tmdbId, tipo) {
  const alvo = tipo === 'tv' ? 'SHOW' : 'MOVIE';
  const no = edges.map((e) => e.node).find((n) => n.objectType === alvo && n.content?.externalIds?.tmdbId === String(tmdbId));
  if (!no) return null;
  return [...new Set(no.offers.filter((o) => STREAMING.includes(o.monetizationType)).map((o) => o.package.packageId))];
}

async function conferir({ titulos, tmdbId, tipo, pais }) {
  if (!/^[A-Z]{2}$/.test(pais) || !Number.isInteger(tmdbId) || !['movie', 'tv'].includes(tipo) || !Array.isArray(titulos)) return null;
  for (const t of titulos.filter((x) => typeof x === 'string' && x).slice(0, 2)) {
    const r = await fetch('https://apis.justwatch.com/graphql', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { country: pais, language: 'pt', filter: { searchQuery: t.slice(0, 200) } } }),
    });
    if (!r.ok) return null;
    const ids = idsStreaming((await r.json()).data?.popularTitles?.edges || [], tmdbId, tipo);
    if (ids) return ids;
  }
  return null;
}

export { conferir, idsStreaming };
