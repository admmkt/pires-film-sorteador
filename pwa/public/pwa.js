// O que só existe na versão de celular: painel de filtros, instalação e modo offline.
const painel = $('#filtros');
const celular = matchMedia('(max-width: 800px)');

function abrirFiltros(abrir) {
  if (abrir === document.body.classList.contains('com-filtros')) return;
  document.body.classList.toggle('com-filtros', abrir);
  $('#abrirFiltros').setAttribute('aria-expanded', abrir);
  ajustarFoco();
  if (abrir) {
    history.pushState({ filtros: true }, ''); // o botão Voltar do Android fecha o painel, não o app
    $('#fecharFiltros').focus();
  } else $('#abrirFiltros').focus();
}
// Painel fechado no celular não pode receber foco nem ser lido pelo leitor de tela.
function ajustarFoco() {
  const aberto = document.body.classList.contains('com-filtros');
  painel.inert = celular.matches && !aberto;
  $('.palco').inert = $('.topo').inert = celular.matches && aberto;
}
celular.addEventListener('change', ajustarFoco);
ajustarFoco();
addEventListener('popstate', () => abrirFiltros(false));
$('#abrirFiltros').addEventListener('click', () => abrirFiltros(true));
for (const s of ['#fecharFiltros', '#aplicarFiltros']) $(s).addEventListener('click', () => history.back());
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('com-filtros')) history.back(); });

// Quantos filtros estão ligados, para saber sem abrir o painel.
function contarFiltros() {
  const n = estado.soPires ? 1 : estado.streamings.length + estado.generos.length + estado.pessoas.length + estado.palavras.length
    + ['duracao', 'notaMin', 'origem', 'idioma', 'anoDe', 'anoAte', 'epoca'].filter((k) => estado[k]).length;
  $('#qtdFiltros').textContent = n || '';
  $('#qtdFiltros').hidden = !n;
}
for (const ev of ['change', 'click']) document.addEventListener(ev, () => setTimeout(contarFiltros));
new MutationObserver(contarFiltros).observe($('#streamings'), { childList: true });

// ---------- Instalação ----------
const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let convite = null;
if (!instalado && ios) {
  $('#instalar').hidden = false;
  $('#instalarTexto').textContent = 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".';
}
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  convite = e;
  $('#instalar').hidden = $('#instalarBotao').hidden = false;
});
$('#instalarBotao').addEventListener('click', async () => {
  if (!convite) return;
  convite.prompt();
  await convite.userChoice;
  convite = null; // cada convite só vale uma vez
  $('#instalar').hidden = true;
});
addEventListener('appinstalled', () => { $('#instalar').hidden = true; });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
