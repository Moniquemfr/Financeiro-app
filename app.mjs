import { config } from './config.mjs?v=6'; import { criarApi, SemSessao } from './api.mjs?v=6';
import * as R from './cobranca.mjs?v=6';
const tela = document.getElementById('tela'), menu = document.getElementById('menu'), api = criarApi({ config });
let espaco = null, dados = null, aba = 'contas', ultima = null, erro = '', curto = null, email = '';
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Manaus', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const maius = (s) => s[0].toUpperCase() + s.slice(1);
function rotulo(b, t) { b.setAttribute('aria-label', t); return b; }
function el(tag, props = {}, ...filhos) { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'class' ? n.className = v : k.startsWith('on') ? n.addEventListener(k.slice(2), v) : k in n ? n[k] = v : n.setAttribute(k, v); n.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false)); return n; }
const botao = (texto, acao, classe = '') => el('button', { type: 'button', class: classe, onclick: async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; try { await acao(b); } finally { b.disabled = false; } } }, texto);
const linha = (a, b, sub) => el('div', { class: 'linha' }, el('div', {}, a, sub && el('div', { class: 'cinza pequeno' }, sub)), el('span', { class: 'valor' }, b));
const mostrar = (...n) => { tela.replaceChildren(...n.flat(Infinity).filter(Boolean)); menu.hidden = !dados; for (const b of menu.children) b.dataset.aba === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); };
const aviso = () => erro && el('p', { class: 'erro', role: 'alert' }, erro);

async function tentar(f) { erro = ''; try { await f(); } catch (e) { if (e instanceof SemSessao) { dados = null; erro = e.message; return entrar(); } erro = e instanceof TypeError ? 'Sem internet agora. Nada foi alterado.' : e.message; } desenhar(); }
const carregar = async () => { espaco ??= (await api.espacos())[0] ?? null; dados = espaco ? await api.painel(espaco.id) : { contas: [], dividas: [], semDados: 0 }; if (avisos === 'verificando') { avisos = 'aguarde'; verAvisos(); } };

function entrar(pediu = false) {
  const campo = pediu ? el('input', { id: 'codigo', autocomplete: 'one-time-code', autocapitalize: 'off', spellcheck: false }) : el('input', { id: 'email', type: 'email', autocomplete: 'email', value: email });
  mostrar(el('h1', {}, 'Financeiro'), el('p', { class: 'cinza' }, pediu ? `${email ? `Abra o e-mail enviado para ${email}. ` : ''}Cole aqui o código ou o link que veio nele. Não toque no link: segure e copie.` : 'Entre com seu e-mail. Não precisa de senha.'), aviso(),
    el('label', {}, pediu ? 'Código ou link' : 'E-mail', campo),
    botao(pediu ? 'Entrar' : 'Receber e-mail', async () => {
      erro = ''; const v = campo.value.trim(); if (!v) return campo.focus();
      try { if (!pediu) { email = v; await api.pedirCodigo(v); return entrar(true); } await api.confirmar(email, v); } catch (e) { erro = e instanceof TypeError ? 'Sem internet agora.' : e.message; return entrar(pediu); }
      await tentar(carregar);
    }, 'forte'), !pediu && botao('Já recebi o e-mail', () => { erro = ''; email = campo.value.trim(); entrar(true); }, 'leve'), pediu && botao('Usar outro e-mail', () => { erro = ''; entrar(); }, 'leve'));
}

function desenhar() {
  if (!dados) return mostrar(el('h1', {}, 'Financeiro'), aviso(), botao('Tentar de novo', () => tentar(carregar), 'forte'));
  if (!espaco) return mostrar(el('h1', {}, 'Nenhuma conta por aqui'), el('p', { class: 'cinza' }, 'Este e-mail não está ligado a nenhum espaço financeiro.'), botao('Sair', sair, 'leve'));
  const teste = espaco.ambiente === 'teste' && el('span', { class: 'teste' }, 'Teste: contas inventadas');
  if (aba === 'dividas') return mostrar(teste, dividas()); if (curto) return mostrar(teste, dinheiroCurto()); mostrar(teste, contas());
}
function contas() {
  const h = hoje(), l = R.abertas(dados.contas), c = l[0], urgentes = l.filter((x) => R.dias(h, x.vence) <= 1).length;
  return [el('div', {}, el('p', { class: 'cinza' }, maius(R.dataTexto(h))), el('h1', {}, !l.length ? 'Está tudo pago' : !urgentes ? 'Nada para pagar hoje' : urgentes === 1 ? 'Uma conta para pagar' : `${urgentes} contas para pagar`)), aviso(),
    c && el('section', { class: 'cartao destaque' }, el('div', {}, !urgentes && el('p', { class: 'pequeno' }, 'Próxima conta'), el('h2', {}, c.nome), el('div', { class: 'grande' }, R.brl(c.centavos)), el('div', { class: 'quando' }, maius(R.quando(c, h)))),
      botao('Já paguei', () => tentar(async () => { await api.pagar(espaco.id, c.id); ultima = c; await carregar(); })),
      c.codigo && botao('Copiar código para pagar', async (b) => { try { await navigator.clipboard.writeText(c.codigo); b.textContent = 'Código copiado'; } catch { b.textContent = c.codigo; } }, 'segundo'),
      botao('Não vou conseguir pagar', () => { curto = { valor: null, primeiro: [] }; desenhar(); }, 'segundo')),
    ultima && el('div', { class: 'ok', role: 'status' }, `${ultima.nome}: pago, sem comprovante`, botao('Desfazer', () => tentar(async () => { await api.desfazer(espaco.id, ultima.id); ultima = null; await carregar(); }), 'leve')),
    l.length > 1 && el('section', { class: 'cartao lista' }, el('h2', {}, urgentes > 1 ? 'As outras' : 'Podem esperar'), l.slice(1).map((x) => linha(x.nome, R.brl(x.centavos), maius(R.quando(x, h))))),
    l.length > 0 && linha('Falta pagar', R.brl(l.reduce((s, x) => s + x.centavos, 0))),
    dados.semDados > 0 && el('p', { class: 'cinza' }, `${dados.semDados} ${dados.semDados === 1 ? 'conta está' : 'contas estão'} sem data ou valor e não ${dados.semDados === 1 ? 'aparece' : 'aparecem'} aqui.`),
    blocoAvisos(), botao('Sair', sair, 'leve')];
}
let avisos = 'verificando';
const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const prazo = (p, ms, nome) => { let t; return Promise.race([p, new Promise((_, x) => { t = setTimeout(() => x(Error('demorou demais')), ms); })]).catch((e) => { throw Error(`Os avisos pararam na etapa “${nome}”. Detalhe: ${e.name}: ${e.message}`); }).finally(() => clearTimeout(t)); };
async function prontoParaAvisos() {
  const reg = await navigator.serviceWorker.register('sw.js'), w = reg.active ? null : reg.installing || reg.waiting;
  if (w) await new Promise((ok, x) => { const v = () => { if (w.state === 'activated') ok(); else if (w.state === 'redundant') x(Error('instalação recusada')); }; w.addEventListener('statechange', v); v(); });
  return reg;
}
async function inscrever() {
  const reg = await prazo(prontoParaAvisos(), 15000, 'preparar o navegador'), chave = bytes((await prazo(api.aviso({ acao: 'chave' }), 20000, 'falar com a base')).chave);
  let i = await prazo(reg.pushManager.getSubscription(), 10000, 'ver o aparelho');
  const atual = i?.options?.applicationServerKey && new Uint8Array(i.options.applicationServerKey);
  if (atual && atual.join() !== chave.join()) { await i.unsubscribe(); i = null; }
  i ??= await prazo(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave }), 30000, 'ligar ao serviço de avisos');
  await prazo(api.aviso({ acao: 'registrar', inscricao: i.toJSON() }), 20000, 'guardar o aparelho');
}
async function verAvisos() {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) avisos = iphone && !instalado ? 'instalar' : 'sem';
  else if (Notification.permission === 'denied') avisos = 'bloqueado';
  else if (Notification.permission !== 'granted') avisos = 'pedir';
  else { try { await inscrever(); avisos = 'ligado'; } catch (e) { avisos = 'pedir'; recado = e.message; } }
  if (dados && !curto) desenhar();
}
const testar = async () => { const r = await api.aviso({ acao: 'teste' }); if (!r.enviados) throw Error('O aviso de teste não saiu. Me conte no Claude que deu este erro.'); recado = 'Aviso de teste enviado. Ele deve aparecer em alguns segundos.'; };
let recado = '';
function blocoAvisos() {
  const t = { instalar: 'Para receber avisos no iPhone, toque em Compartilhar, depois em Adicionar à Tela de Início, e abra o app pelo ícone.', sem: 'Este navegador não recebe avisos.', bloqueado: 'Os avisos estão bloqueados. Libere nos Ajustes do aparelho, em Notificações, Financeiro.' }[avisos];
  if (avisos === 'verificando' || avisos === 'aguarde') return null; if (t) return el('p', { class: 'cinza' }, t);
  if (avisos === 'ligado') return el('section', { class: 'cartao' }, el('p', {}, recado || 'Avisos ligados neste aparelho, às 9h.'), botao('Mandar um aviso de teste', () => tentar(testar), 'leve'));
  return el('section', { class: 'cartao' }, el('h2', {}, 'Receber o aviso das 9h'), el('p', { class: 'cinza' }, 'Uma mensagem por dia, só quando houver conta para ver.'), recado && el('p', { class: 'erro', role: 'alert' }, recado), botao('Permitir avisos', async (b) => {
    // O pedido tem que ser a primeira coisa depois do toque, senão o iPhone recusa.
    const r = await Notification.requestPermission(); if (r !== 'granted') { avisos = r === 'denied' ? 'bloqueado' : 'pedir'; recado = 'O navegador não confirmou a permissão. Tente de novo e escolha Permitir.'; return desenhar(); }
    b.textContent = 'Ligando os avisos…'; recado = '';
    await tentar(async () => { try { await inscrever(); } catch (e) { recado = e.message; return; } avisos = 'ligado'; await testar(); });
  }, 'forte'));
}
function dinheiroCurto() {
  const juro = Object.fromEntries(dados.dividas.filter((d) => d.conta).map((d) => [d.conta, d.juroMes])), base = dados.contas.map((c) => ({ ...c, juroMes: juro[c.id] ?? 0 })), l = R.abertas(base), h = hoje();
  const limite = new Date(Math.max(Date.parse(h), Date.parse(l[0].vence)) + 9 * 864e5).toISOString().slice(0, 10), voltar = botao('Voltar', () => { curto = null; desenhar(); }, 'leve');
  if (curto.valor == null) { const i = el('input', { id: 'valor', inputMode: 'decimal' }); return [el('h1', {}, 'Tudo bem'), aviso(), el('label', {}, `Quanto você tem para as contas até ${R.dataTexto(limite)}?`, i), botao('Ver o que dá para pagar', () => { const n = Math.round(Number(i.value.trim().replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100); if (!i.value.trim() || !Number.isSafeInteger(n) || n < 0) { erro = 'Escreva só o número, como 1000.'; return desenhar(); } erro = ''; curto.valor = n; desenhar(); }, 'forte'), voltar]; }
  const d = R.dividir(base, limite, curto.valor, curto.primeiro), n = d.negociar;
  return [el('h1', {}, d.falta ? `Faltam ${R.brl(d.falta)}` : 'Dá para pagar tudo'), el('p', { class: 'cinza' }, `As contas até ${R.dataTexto(limite)} somam ${R.brl(d.total)}.`),
    d.cobre.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'O dinheiro cobre'), d.cobre.map((c) => linha(c.nome, R.brl(c.centavos), c.essencial ? 'Essencial' : null)), linha('Sobram', R.brl(d.sobra))),
    d.fora.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'Ficam sem cobertura'), d.fora.flatMap((c) => [linha(c.nome, R.brl(c.centavos)), c.centavos <= curto.valor && !curto.primeiro.includes(c.id) && rotulo(botao('Pagar esta primeiro', () => { curto.primeiro = [c.id, ...curto.primeiro]; desenhar(); }, 'leve'), `Pagar esta primeiro: ${c.nome}`)])),
    n && el('section', { class: 'cartao' }, el('p', {}, `${n.nome} tem o juro mais alto. Vale negociar antes de ${R.dataTexto(n.vence)}.`), botao('Copiar texto para negociar', async (b) => { const t = `Olá. Tenho uma conta de ${R.brl(n.centavos)} com vencimento em ${R.dataTexto(n.vence)} e não vou conseguir pagar o valor total. Quais opções de parcelamento vocês oferecem? Peço que informem o valor de cada parcela, os juros e o total a pagar.`; try { await navigator.clipboard.writeText(t); b.textContent = 'Texto copiado'; } catch { b.replaceWith(el('p', {}, t)); } }, 'forte')),
    el('p', { class: 'cinza' }, 'É uma sugestão. Quem decide é você.'), voltar];
}
function dividas() {
  const l = dados.dividas, com = l.filter((d) => d.centavos != null), topo = l.find((d) => d.juroMes > 0);
  return [el('div', {}, el('p', { class: 'cinza' }, 'Total que falta pagar'), el('h1', {}, R.brl(com.reduce((s, d) => s + d.centavos, 0))), com.length < l.length && el('p', { class: 'cinza' }, `Sem contar ${l.length - com.length} sem valor conhecido.`)), aviso(),
    l.map((d) => el('section', { class: 'cartao' + (d === topo ? ' ouro' : '') }, linha(el('h2', {}, d.nome), d.centavos == null ? 'A confirmar' : R.brl(d.centavos)), el('p', { class: 'juro' }, d.juroMes == null ? 'Juro a confirmar' : `Juro de ${String(d.juroMes).replace('.', ',')}% ao mês${d === topo ? ', o mais alto' : ''}`), d.observacao && el('p', { class: 'cinza' }, d.observacao)))];
}
async function sair() { avisos = 'verificando'; recado = ''; await api.sair(); espaco = dados = ultima = curto = null; aba = 'contas'; entrar(); }
menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { aba = b.dataset.aba; curto = null; erro = ''; desenhar(); scrollTo(0, 0); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && dados && !curto) tentar(carregar); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => { recado = `Os avisos pararam na etapa “preparar o navegador”. Detalhe: ${e.name}: ${e.message}`; });
api.entrou() ? tentar(carregar) : entrar();
