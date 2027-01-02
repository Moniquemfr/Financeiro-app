import { config } from './config.mjs?v=41'; import { criarApi, SemSessao } from './api.mjs?v=41';
import * as R from './cobranca.mjs?v=41'; import * as G from './gastos.mjs?v=41';
const tela = document.getElementById('tela'), menu = document.getElementById('menu'), api = criarApi({ config });
let espaco = null, dados = null, aba = 'painel', ultima = null, erro = '', curto = null, edita = null, futuro = null, escolhida = null, resumo = null, devo = null, renda = false, email = '', mexer = null, voltou = null, mesVer = null, mesDados = {}, faturas = null, fat = null, modo = 'lugar', busca = '', cartaoAberto = null, mesesAberto = false, voltaY = 0, mesCartao = null, mamae = null, posse = null, item = null;
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Manaus', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
// Ela reconhece o empréstimo pelo valor que sai do salário, não pelo número do contrato.
const nomeDivida = (n) => n.replace(/^Consignado\b.*?(R\$ [\d.]+,\d{2}).*$/, 'Consignado de $1');
const maius = (s) => s[0].toUpperCase() + s.slice(1);
function rotulo(b, t) { b.setAttribute('aria-label', t); return b; }
function el(tag, props = {}, ...filhos) { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'class' ? n.className = v : k.startsWith('on') ? n.addEventListener(k.slice(2), v) : k in n ? n[k] = v : n.setAttribute(k, v); n.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false)); return n; }
const botao = (texto, acao, classe = '') => el('button', { type: 'button', class: classe, onclick: async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; try { await acao(b); } finally { b.disabled = false; } } }, texto);
const linha = (a, b, sub) => el('div', { class: 'linha' }, el('div', {}, a, sub && el('div', { class: 'cinza pequeno' }, sub)), el('span', { class: 'valor' }, b));
const mostrar = (...n) => { tela.replaceChildren(...n.flat(Infinity).filter(Boolean)); menu.hidden = !dados; for (const b of menu.children) b.dataset.aba === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); };
const aviso = () => erro && el('p', { class: 'erro', role: 'alert' }, erro);

async function tentar(f) { erro = ''; try { await f(); } catch (e) { if (e instanceof SemSessao) { dados = null; erro = e.message; return entrar(); } erro = e instanceof TypeError ? 'Sem internet agora. Nada foi alterado.' : e.message; } desenhar(); }
const carregar = async () => { if (!espaco) { const l = await api.espacos(); espaco = l.find((e) => e.ambiente === 'real') ?? l[0] ?? null; } dados = espaco ? await api.painel(espaco.id) : { contas: [], dividas: [], semDados: 0 }; if (aba === 'painel') await verPainel(); if (aba === 'dividas') await verDividas(); if (aba === 'patrimonio') await verPatrimonio(); if (aba === 'contas') await verMes(mesVer ?? R.mesAtual(hoje())); if (aba === 'parcelas') await verFuturo(); if (avisos === 'verificando') { avisos = 'aguarde'; verAvisos(); } };

function entrar(pediu = false) {
  const campo = pediu ? el('input', { id: 'codigo', autocomplete: 'one-time-code', autocapitalize: 'off', spellcheck: false }) : el('input', { id: 'email', type: 'email', autocomplete: 'email', value: email });
  mostrar(el('h1', {}, 'Finanças'), el('p', { class: 'cinza' }, pediu ? `${email ? `Abra o e-mail enviado para ${email}. ` : ''}Cole aqui o código ou o link que veio nele. Não toque no link: segure e copie.` : 'Entre com seu e-mail. Não precisa de senha.'), aviso(),
    el('label', {}, pediu ? 'Código ou link' : 'E-mail', campo),
    botao(pediu ? 'Entrar' : 'Receber e-mail', async () => {
      erro = ''; const v = campo.value.trim(); if (!v) return campo.focus();
      try { if (!pediu) { email = v; await api.pedirCodigo(v); return entrar(true); } await api.confirmar(email, v); } catch (e) { erro = e instanceof TypeError ? 'Sem internet agora.' : e.message; return entrar(pediu); }
      await tentar(carregar);
    }, 'forte'), !pediu && botao('Já recebi o e-mail', () => { erro = ''; email = campo.value.trim(); entrar(true); }, 'leve'), pediu && botao('Usar outro e-mail', () => { erro = ''; entrar(); }, 'leve'));
}

function desenhar() {
  if (!dados) return mostrar(el('h1', {}, 'Finanças'), aviso(), botao('Tentar de novo', () => tentar(carregar), 'forte'));
  if (!espaco) return mostrar(el('h1', {}, 'Nenhuma conta por aqui'), el('p', { class: 'cinza' }, 'Este e-mail não está ligado a nenhum espaço financeiro.'), botao('Sair', sair, 'leve'));
  const teste = espaco.ambiente === 'teste' && el('span', { class: 'teste' }, 'Teste: contas inventadas');
  if (fat) return mostrar(teste, fatura());
  if (aba === 'patrimonio') return mostrar(teste, patrimonio());
  if (aba === 'dividas') return mostrar(teste, dividas()); if (aba === 'parcelas') { mostrar(teste, parcelas()); return centrar(); } if (aba === 'painel') return mostrar(teste, painel()); if (edita) return mostrar(teste, preencher()); if (curto) return mostrar(teste, dinheiroCurto()); mostrar(teste, mesVer ? outroMes() : contas()); centrar();
}
const centrar = () => { const m = document.querySelector('.filtros [aria-pressed=true]'); if (m) m.parentNode.scrollLeft = m.offsetLeft - 60; };
// Cada cor tem uma função: vermelho é "já venceu", azul-mar é "faça agora", verde é "pago", cinza é "pode esperar".
const venceu = (c) => !c.pagaEm && R.dias(hoje(), c.vence) < 0;
const lerValor = (t) => { const n = Math.round(Number(t.trim().replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100); return t.trim() && Number.isSafeInteger(n) && n >= 0 ? n : null; };
const abrir = (c) => { edita = c; erro = ''; desenhar(); scrollTo(0, 0); };
const lapis = (c, texto) => rotulo(botao(texto, () => abrir(c), 'leve curto'), `${texto}: ${c.nome}`);
function preencher() {
  const c = edita, v = el('input', { id: 'valorConta', inputMode: 'decimal', autocomplete: 'off', placeholder: '0,00', value: c.rascunho?.valor ?? (c.centavos == null ? '' : R.brl(c.centavos).replace(/[^\d.,]/g, '')) }), d = el('input', { id: 'venceConta', type: 'date', value: c.rascunho?.vence ?? c.vence ?? '' });
  const sairDaqui = () => { edita = null; erro = ''; desenhar(); };
  return [el('h1', {}, c.nome), aviso(), el('label', {}, 'Valor', v), el('label', {}, 'Vence em', d),
    botao('Salvar', async () => { const n = lerValor(v.value); c.rascunho = { valor: v.value, vence: d.value };
      if (!n) { erro = 'Escreva o valor, como 276,42.'; return desenhar(); } if (!d.value) { erro = 'Escolha o dia do vencimento.'; return desenhar(); }
      await tentar(async () => { await api.preencher(espaco.id, c.id, n, d.value); edita = null; await carregar(); }); }, 'forte'), botao('Voltar', sairDaqui, 'leve')];
}
const quanto = (x) => x.centavos == null ? 'A conferir' : (x.previsto ? '≈ ' : '') + R.brl(x.centavos);
const escolher = (id) => { escolhida = id; erro = ''; desenhar(); (document.querySelector('.agora') ?? tela).scrollIntoView({ block: 'center' }); };
// Qualquer conta em aberto pode virar a da vez: basta tocar nela.
const espera = (x, sub) => el('li', { class: venceu(x) ? 'espera vencida' : 'espera', onclick: (e) => { if (!e.target.closest('.curto')) escolher(x.id); } }, linha(rotulo(el('button', { type: 'button', class: 'escolher' }, x.nome, el('span', { class: 'cinza pequeno' }, sub)), `Pagar ${x.nome}`), x.editavel ? lapis(x, x.centavos == null ? 'Preencher' : quanto(x)) : quanto(x)));
// Conta paga também se corrige: tocar nela abre a pergunta, e só o segundo toque muda.
const jaPaga = (x) => { const sub = x.comprovante ? 'Paga, com comprovante' : 'Paga, sem comprovante', v = x.centavos == null ? 'Paga' : R.brl(x.centavos), aberta = mexer === x.id;
  return el('li', { class: aberta ? 'paga mexendo' : 'paga', onclick: (e) => { if (!e.target.closest('.curto')) { mexer = aberta ? null : x.id; desenhar(); } } },
    linha(el('button', { type: 'button', class: 'escolher', ariaExpanded: String(aberta) }, x.nome, el('span', { class: 'cinza pequeno' }, sub)), v),
    aberta && el('div', { class: 'corrigir' }, el('p', {}, x.comprovante ? 'Tem comprovante guardado. Mude só se o pagamento não saiu.' : 'Esta conta não foi paga?'),
      rotulo(botao('Não foi paga', () => tentar(async () => { await api.naoPaga(espaco.id, x.id); mexer = null; ultima = null; voltou = x; await carregar(); scrollTo(0, 0); }), 'curto'), `Não foi paga: ${x.nome}`), botao('Está certo', () => { mexer = null; desenhar(); }, 'leve curto'))); };
const cartao = (c, h, acoes) => el('li', { class: venceu(c) ? 'agora vencida' : 'agora' }, el('h2', {}, `${c.nome}, ${R.quando(c, h)}`), el('div', { class: c.centavos == null ? 'grande falta' : 'grande' }, maius(R.valor(c))), c.previsto && el('p', {}, 'Valor estimado. Confira antes de pagar.'), c.editavel && c.centavos != null && lapis(c, 'Corrigir valor'), R.dias(h, c.vence) < 0 && el('p', {}, 'Ainda dá para pagar. O valor pode ter mudado por causa de multa.'), acoes());
// O mês escolhido vem da base sob demanda. O atual é a tela de pagar; os outros são só para ver.
const PRIMEIRO_MES = '2026-12'; // antes disso há faturas, mas não o mês completo
const verMes = async (m) => { if (espaco) mesDados[m] = await api.mes(espaco.id, m); };
const irMes = (m) => { mesVer = m === R.mesAtual(hoje()) ? null : m; erro = ''; mexer = voltou = null; desenhar(); scrollTo(0, 0); tentar(() => verMes(m)); };
function meses() {
  const atual = R.mesAtual(hoje()), escolhido = mesVer ?? atual, antes = R.somarMes(atual, -1), l = [antes >= PRIMEIRO_MES && antes, ...Array.from({ length: 12 }, (_, i) => R.somarMes(atual, i))].filter(Boolean);
  return el('div', { class: 'filtros', role: 'group', 'aria-label': 'Escolher o mês' }, l.map((m) => { const [n, , a] = R.mesTexto(m).split(' '), b = el('button', { type: 'button', onclick: () => irMes(m) }, maius(n) + (a === atual.slice(0, 4) ? '' : ` ${a}`)); b.setAttribute('aria-pressed', String(m === escolhido)); return b; }));
}
const sub = (...x) => x.filter(Boolean).join(', ');
const nomeCurto = (n) => n.replace(/ · (conferir.*|pagamento documentado|dezembro.*)$/, '');
const daqui = (x) => linha(x.nome, x.centavos == null ? 'Sem valor' : `≈ ${R.brl(x.centavos)}`, sub(x.dia && `Perto do dia ${x.dia}`, x.noCartao && 'já entra no cartão'));
function outroMes() {
  const atual = R.mesAtual(hoje()), passado = mesVer < atual, d = mesDados[mesVer], topo = [el('h1', {}, 'Meu mês'), meses(), aviso()];
  if (!d) return [topo, !erro && el('p', { class: 'cinza' }, 'Carregando…'), erro && botao('Tentar de novo', () => tentar(() => verMes(mesVer)), 'forte')];
  const r = R.resumoMes(d, passado), bloco = (titulo, total, nota, ...f) => el('section', { class: 'cartao lista' }, linha(el('h2', {}, titulo), total), nota && el('p', { class: 'cinza' }, nota), f);
  const ultimas = r.cartoes.reduce((s, c) => s + (c.ultima ?? 0), 0), quandoPaga = (c) => sub(c.paga ? 'Paga' : 'Sem confirmação', c.vence && R.dataTexto(c.vence).split(', ')[1]), vazio = !d.contas.length && !r.fixas.length && !r.cartoes.length && !r.usuais.length;
  return [topo, el('div', {}, el('p', { class: 'cinza' }, maius(R.mesTexto(mesVer))), el('div', { class: 'grande' }, passado ? R.brl(r.pago) : `≈ ${R.brl(r.total)}`), el('p', { class: 'cinza' }, vazio ? 'Nada anotado para este mês.' : passado ? 'Pago, contando só o que tem valor anotado.' : 'Já previsto. Aumenta quando as faturas fecharem.')),
    d.contas.length > 0 && bloco(passado ? 'Contas do mês' : 'Já registradas', '', null, d.contas.map((c) => linha(nomeCurto(c.nome), c.centavos == null ? 'Sem valor' : R.brl(c.centavos), passado || c.paga ? quandoPaga(c) : c.vence && maius(R.dataTexto(c.vence))))),
    r.fixas.length > 0 && bloco('Acordos e consórcios', R.brl(r.fixas.reduce((s, x) => s + x.centavos, 0)), null, r.fixas.map((x) => linha(x.nome, R.brl(x.centavos), sub(x.total && `${x.total - x.faltam + 1} de ${x.total}`, x.ultima && 'última parcela')))),
    r.cartoes.length > 0 && el('section', { class: 'cartao' }, linha(el('h2', {}, 'Cartões'), R.brl(r.cartoes.reduce((s, x) => s + x.centavos, 0))), el('p', { class: 'cinza' }, `Só as parcelas que já tenho anotadas.${ultimas ? ` As últimas faturas somaram ${R.brl(ultimas)}.` : ''}`), el('div', { class: 'meses' }, r.cartoes.map((c) => { const info = sub(c.dia && `Perto do dia ${c.dia}`, c.ultima != null && `${R.mesTexto(c.ultimaEm).split(' ')[0]} foi ${R.brl(c.ultima)}`); return c.itens.length ? el('details', {}, el('summary', {}, linha(c.nome, R.brl(c.centavos), info)), c.itens.map((i) => linha(i.nome, R.brl(i.centavos), i.total === 1 ? 'Uma vez só' : sub(i.total && `${i.total - i.faltam + 1} de ${i.total}`, i.ultima && 'última parcela')))) : el('div', { class: 'semparcela' }, linha(c.nome, el('span', { class: 'cinza pequeno' }, 'Sem parcela anotada'), info)); }))),
    r.usuais.length > 0 && bloco('Costumam vir todo mês', `≈ ${R.brl(r.costuma)}`, 'Usei o último valor conhecido. Pode mudar.', r.usuais.map(daqui)),
    botao(`Voltar para ${R.mesTexto(atual).split(' ')[0]}`, () => irMes(atual))];
}
// Mês que começou e ainda não tem tudo registrado: avisa, em vez de parecer que não há nada a pagar.
function aindaVem() { const d = mesDados[R.mesAtual(hoje())]; if (!d) return null; const r = R.resumoMes(d), l = [...r.fixas.map((x) => linha(x.nome, R.brl(x.centavos))), ...r.usuais.map(daqui)];
  return l.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'Ainda devem chegar'), el('p', { class: 'cinza' }, 'Costumam vir neste mês e ainda não foram registradas.'), l); }
// Faturas: o total já aparece nas contas; aqui dá para abrir e ver cada gasto.
const verFaturas = async () => { if (espaco) faturas = await api.faturas(espaco.id); };
const abrirFatura = (id) => { const guarda = fat?.volta ?? scrollY; fat = { id, volta: guarda, d: null }; busca = ''; erro = ''; desenhar(); scrollTo(0, 0); tentar(async () => { if (!faturas) await verFaturas(); const d = await api.fatura(espaco.id, id); if (fat?.id === id) fat.d = d; }); };
const fecharFatura = () => { const y = fat.volta; fat = null; busca = ''; erro = ''; desenhar(); scrollTo(0, y); };
const infoFatura = (f) => f.itens ? `${f.itens} ${f.itens === 1 ? 'gasto anotado' : 'gastos anotados'}` : 'Ainda sem os gastos';
const linhaFatura = (f) => el('button', { type: 'button', class: 'total seta fatura', onclick: () => abrirFatura(f.id) }, linha(maius(R.mesTexto(f.mes)), f.total == null ? 'Sem valor' : R.brl(f.total), infoFatura(f)));
const diaCurto = (d) => d ? `${d.slice(8)}/${d.slice(5, 7)}` : '';
const reais = (c) => c < 0 ? `− ${R.brl(-c)}` : R.brl(c);
const gasto = (i, n) => linha(n, reais(i.centavos), sub(diaCurto(i.dia), i.parcela && i.parcelas && `parcela ${i.parcela} de ${i.parcelas}`, i.centavos < 0 && 'estorno'));
function gastos(d) {
  const l = G.buscar(d.itens, busca); if (!l.length) return [el('p', { class: 'cinza' }, `Nada com “${busca.trim()}” nesta fatura.`)];
  const soma = l.reduce((s, i) => s + i.centavos, 0), achou = busca.trim() && el('p', {}, el('strong', {}, `${l.length} ${l.length === 1 ? 'gasto' : 'gastos'}, ${reais(soma)}`));
  if (modo === 'data' || busca.trim()) return [achou, el('div', { class: 'meses abertas' }, [...l].sort((x, y) => (x.dia ?? '9').localeCompare(y.dia ?? '9')).map((i) => gasto(i, G.nomeGasto(i, true))))];
  const g = G.porLugar(l), maior = Math.max(1, ...g.map((x) => x.centavos));
  return [el('div', { class: 'meses' }, g.map((x) => { const barra = el('div', { class: 'barra' }); barra.style.width = `${x.centavos > 0 ? Math.max(3, x.centavos / maior * 100) : 0}%`;
    const info = x.fixo ? '' : sub(x.itens.length === 1 && x.itens[0].parcelas ? `Parcela ${x.itens[0].parcela} de ${x.itens[0].parcelas}` : x.compras > 0 && `${x.compras} ${x.compras === 1 ? 'compra' : 'compras'}`, x.estornos > 0 && `${x.estornos} ${x.estornos === 1 ? 'estorno' : 'estornos'}`);
    return el('details', {}, el('summary', {}, linha(x.nome, reais(x.centavos), info), barra), [...x.itens].sort((p, q) => (q.dia ?? '').localeCompare(p.dia ?? '')).map((i) => gasto(i, G.nomeGasto(i)))); }))];
}
const pedidoFatura = (d) => `Leia a fatura do cartão ${d.nome} de ${R.mesTexto(d.mes)} que vou mandar e salve todos os gastos na base Supabase "Financeiro e Patrimonial" com: select financeiro.salvar_fatura('${espaco.id}', '${d.id}', 'LISTA'::jsonb, 'chatgpt'). LISTA: [{"data":"AAAA-MM-DD","descricao":"como está na fatura","centavos":1234,"parcela":2,"parcelas":10,"tipo":"compra"}]. Um item por linha da fatura, sem juntar nem resumir. tipo pode ser compra, estorno (centavos negativos), encargos, iof, anuidade ou saldo_anterior. Não inclua o pagamento da fatura anterior nem parcelas de meses futuros. Não invente nada: o que não der para ler, me diga. No fim, me conte a diferença que a função devolver: o certo é zero. Depois atualize os planos de parcelas desta fatura, sem duplicar os que já existem.`;
function fatura() {
  const d = fat.d, voltar = botao('‹ Voltar', fecharFatura, 'leve voltar');
  if (!d) return [voltar, aviso() || el('p', { class: 'cinza' }, 'Abrindo a fatura…'), erro && botao('Tentar de novo', () => abrirFatura(fat.id), 'forte')];
  const c = G.confere(d), irmas = (faturas ?? []).filter((f) => f.cartao === d.cartao).sort((x, y) => y.mes.localeCompare(x.mes)), n = d.itens.length, area = el('div', {}, gastos(d));
  const texto = { bate: `${n} lançamentos. A soma bate com a fatura.`, parcial: c.falta > 0 ? `Só ${R.brl(c.soma)} têm detalhe. Faltam ${R.brl(c.falta)}.` : `A soma passa ${R.brl(-c.falta)} do total. Precisa conferir.`, sem_total: `${n} lançamentos. Não tenho o total para conferir.`, vazia: '' }[c.estado];
  const mudar = (m) => { const b = el('button', { type: 'button', onclick: () => { modo = m; desenhar(); } }, m === 'lugar' ? 'Por lugar' : 'Por data'); b.setAttribute('aria-pressed', String(modo === m)); return b; };
  return [voltar, el('h1', {}, d.nome),
    irmas.length > 1 && el('div', { class: 'filtros', role: 'group', 'aria-label': 'Mês da fatura' }, irmas.map((f) => { const [m, , a] = R.mesTexto(f.mes).split(' '), b = el('button', { type: 'button', onclick: () => abrirFatura(f.id) }, maius(m) + (a === hoje().slice(0, 4) ? '' : ` ${a}`)); b.setAttribute('aria-pressed', String(f.id === d.id)); return b; })),
    aviso(), el('div', {}, el('p', { class: 'cinza' }, `Fatura de ${R.mesTexto(d.mes)}`), el('div', { class: 'grande' }, d.total == null ? 'Sem valor' : R.brl(d.total)), texto && el('p', { class: 'cinza' }, texto)),
    n > 0 ? [el('div', { class: 'modos', role: 'group', 'aria-label': 'Como ver' }, mudar('lugar'), mudar('data')), el('input', { type: 'search', placeholder: 'Buscar loja ou valor', value: busca, 'aria-label': 'Buscar loja ou valor', oninput: (e) => { busca = e.target.value; area.replaceChildren(...gastos(d).flat(Infinity).filter(Boolean)); } }), area]
      : el('section', { class: 'cartao' }, el('h2', {}, 'Ainda sem os gastos'), el('p', {}, 'Só tenho o total desta fatura. Quando os gastos forem salvos na base, eles aparecem aqui.')),
    c.estado !== 'bate' && c.estado !== 'sem_total' && el('section', { class: 'cartao' }, el('h2', {}, 'Como colocar os gastos'), el('p', { class: 'cinza' }, 'Copie o pedido, cole no ChatGPT e mande o PDF da fatura junto.'), botao('Copiar pedido', async (b) => { const t = pedidoFatura(d); try { await navigator.clipboard.writeText(t); b.textContent = 'Pedido copiado'; } catch { b.replaceWith(el('p', { class: 'pequeno' }, t)); } }))];
}
function contas() {
  const h = hoje(), atual = R.mesAtual(h), doMes = dados.contas.filter((x) => x.vence.slice(0, 7) <= atual), l = R.abertas(doMes), urgentes = l.filter((x) => R.dias(h, x.vence) <= 1), depois = l.filter((x) => R.dias(h, x.vence) > 1), vez = l.find((x) => x.id === escolhida), c = vez ?? l[0];
  const pagas = doMes.filter((x) => x.pagaEm).sort((a, b) => a.vence.localeCompare(b.vence)), agora = vez ?? urgentes[0], n = pagas.length, outras = l.filter((x) => x !== c);
  const acoes = () => { const pagar = botao(agora ? 'Já paguei' : 'Já paguei a próxima', () => tentar(async () => { await api.pagar(espaco.id, c.id); ultima = c; voltou = null; escolhida = null; await carregar(); scrollTo(0, 0); }), c.codigo || c.centavos == null ? 'contorno' : 'principal');
    return [c.centavos == null ? botao('Preencher valor', () => abrir(c), 'principal') : c.codigo && botao('Copiar código', async (b) => { try { await navigator.clipboard.writeText(c.codigo); b.textContent = 'Código copiado. Cole no seu banco'; } catch { b.textContent = c.codigo; } }, 'principal'), pagar,
      botao('O dinheiro não dá', () => { curto = { valor: null, primeiro: [] }; desenhar(); scrollTo(0, 0); }, 'leve')]; };
  return [el('div', { class: 'topo' }, el('h1', {}, 'Meu mês'), doMes.length > 0 && el('span', { class: 'cinza' }, `${n} de ${doMes.length} ${doMes.length === 1 ? 'paga' : 'pagas'}`)), meses(), aviso(),
    ultima && el('div', { class: 'ok', role: 'status' }, `${ultima.nome}: pago, sem comprovante`, botao('Desfazer', () => tentar(async () => { await api.desfazer(espaco.id, ultima.id); ultima = null; await carregar(); }), 'leve')),
    voltou && el('div', { class: 'ok neutro', role: 'status' }, `${voltou.nome} voltou para as contas a pagar.`),
    el('ol', { class: 'caminho' },
      n > 0 && el('li', { class: 'nota' }, 'Já pagas', el('div', { class: 'dica' }, 'Alguma não foi paga? Toque nela.')), pagas.map(jaPaga),
      !agora && el('li', { class: 'livre' }, el('h2', {}, l.length ? 'Hoje não tem nada para pagar' : 'Está tudo pago'), c && el('p', { class: 'cinza' }, `A próxima é ${c.nome}: ${R.valor(c)}, ${R.quando(c, h)}.`), c && acoes()),
      vez && el('li', { class: 'nota' }, 'Você escolheu pagar esta', botao('Voltar para a ordem', () => { escolhida = null; desenhar(); scrollTo(0, 0); }, 'leve curto')),
      agora && cartao(c, h, acoes),
      outras.length > 0 && el('li', { class: 'nota' }, vez ? 'As outras' : !agora ? 'Podem esperar' : urgentes.length > 1 ? 'Logo depois desta' : `Nada mais vence até ${R.dataTexto(depois[0].vence).split(', ')[1]}`, el('div', { class: 'dica' }, 'Quer pagar outra? Toque nela.')),
      outras.map((x) => [!vez && agora && urgentes.length > 1 && x === depois[0] && el('li', { class: 'nota' }, `Nada mais vence até ${R.dataTexto(x.vence).split(', ')[1]}`), espera(x, maius(R.quando(x, h).replace(/^vence (?!hoje|amanhã)/, '')))])),
    l.length > 0 && linha('Falta pagar', R.brl(l.reduce((s, x) => s + (x.noCartao ? 0 : x.centavos ?? 0), 0)), [l.some((x) => x.centavos == null) && 'Sem contar o que está a conferir.', l.some((x) => x.noCartao) && 'Sem somar o que já entra no cartão.'].filter(Boolean).join(' ')),
    dados.conferir?.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'Você já pagou estas?'), el('p', { class: 'cinza' }, 'Não tenho a confirmação. Se já pagou, toque em “Já paguei”.'),
      dados.conferir.map((x) => linha(x.nome.replace(/ · conferir( pagamento)?$/, ''), rotulo(botao('Já paguei', () => tentar(async () => { await api.pagar(espaco.id, x.id); ultima = x; voltou = null; await carregar(); scrollTo(0, 0); }), 'leve curto'), `Já paguei: ${x.nome}`), [x.centavos == null ? 'Sem valor' : R.brl(x.centavos), x.vence ? R.dataTexto(x.vence).split(', ')[1] : x.mes && `${x.mes.slice(5)}/${x.mes.slice(0, 4)}`].filter(Boolean).join(', ')))),
    aindaVem(),
    dados.semData?.length > 0 ? el('section', { class: 'cartao lista' }, el('h2', {}, 'Falta preencher'), dados.semData.map((x) => linha(x.nome, lapis(x, 'Preencher')))) : dados.semDados > 0 && el('p', { class: 'cinza' }, `${dados.semDados} ${dados.semDados === 1 ? 'conta está' : 'contas estão'} sem data ou valor e não ${dados.semDados === 1 ? 'aparece' : 'aparecem'} aqui.`),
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
  if (dados && !curto && !edita) desenhar();
}
const testar = async () => { const r = await api.aviso({ acao: 'teste' }); if (!r.enviados) throw Error('O aviso de teste não saiu. Me conte no Claude que deu este erro.'); recado = 'Aviso de teste enviado. Ele deve aparecer em alguns segundos.'; };
let recado = '';
function blocoAvisos() {
  const t = { instalar: 'Para receber avisos no iPhone, toque em Compartilhar, depois em Adicionar à Tela de Início, e abra o app pelo ícone.', sem: 'Este navegador não recebe avisos.', bloqueado: iphone ? 'Os avisos estão bloqueados. Libere nos Ajustes do iPhone, em Notificações, no nome deste app.' : 'Os avisos estão bloqueados neste navegador. Para liberar, clique no ícone ao lado do endereço do site e permita as notificações.' }[avisos];
  if (avisos === 'verificando' || avisos === 'aguarde') return null; if (t) return el('p', { class: 'cinza' }, t);
  if (avisos === 'ligado') return el('section', { class: 'cartao' }, el('p', {}, recado || 'Avisos ligados neste aparelho, às 9h.'), botao('Mandar um aviso de teste', () => tentar(testar), 'leve'));
  return el('section', { class: 'cartao' }, el('h2', {}, 'Receber o aviso das 9h'), el('p', { class: 'cinza' }, 'Uma mensagem por dia, só quando houver conta para ver.'), recado && el('p', { class: 'erro', role: 'alert' }, recado), botao('Permitir avisos', async (b) => {
    // O pedido tem que ser a primeira coisa depois do toque, senão o iPhone recusa.
    const r = await Notification.requestPermission(); if (r !== 'granted') { avisos = r === 'denied' ? 'bloqueado' : 'pedir'; recado = 'O navegador não confirmou a permissão. Tente de novo e escolha Permitir.'; return desenhar(); }
    b.textContent = 'Ligando os avisos…'; recado = '';
    await tentar(async () => { try { await inscrever(); } catch (e) { recado = e.message; return; } avisos = 'ligado'; await testar(); });
  }));
}
function dinheiroCurto() {
  const juro = Object.fromEntries(dados.dividas.filter((d) => d.conta).map((d) => [d.conta, d.juroMes])), base = dados.contas.filter((c) => c.centavos != null && !c.noCartao).map((c) => ({ ...c, juroMes: juro[c.id] ?? 0 })), l = R.abertas(base), h = hoje();
  if (!l.length) return [el('h1', {}, 'Falta o valor das contas'), el('p', { class: 'cinza' }, 'Sem os valores não dá para fazer a conta.'), botao('Voltar', () => { curto = null; desenhar(); }, 'leve')];
  const limite = new Date(Math.max(Date.parse(h), Date.parse(l[0].vence)) + 9 * 864e5).toISOString().slice(0, 10), voltar = botao('Voltar', () => { curto = null; desenhar(); }, 'leve');
  if (curto.valor == null) { const i = el('input', { id: 'valor', inputMode: 'decimal' }); return [el('h1', {}, 'Tudo bem'), aviso(), el('label', {}, `Quanto você tem para as contas até ${R.dataTexto(limite)}?`, i), botao('Ver o que dá para pagar', () => { const n = lerValor(i.value); if (n == null) { erro = 'Escreva só o número, como 1000.'; return desenhar(); } erro = ''; curto.valor = n; desenhar(); }, 'forte'), voltar]; }
  const d = R.dividir(base, limite, curto.valor, curto.primeiro), n = d.negociar;
  return [el('h1', {}, d.falta ? `Faltam ${R.brl(d.falta)}` : 'Dá para pagar tudo'), el('p', { class: 'cinza' }, `As contas até ${R.dataTexto(limite)} somam ${R.brl(d.total)}.`),
    d.cobre.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'O dinheiro cobre'), d.cobre.map((c) => linha(c.nome, R.brl(c.centavos), c.essencial ? 'Essencial' : null)), linha('Sobram', R.brl(d.sobra))),
    d.fora.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'Ficam sem cobertura'), d.fora.flatMap((c) => [linha(c.nome, R.brl(c.centavos)), c.centavos <= curto.valor && !curto.primeiro.includes(c.id) && rotulo(botao('Pagar esta primeiro', () => { curto.primeiro = [c.id, ...curto.primeiro]; desenhar(); }, 'leve'), `Pagar esta primeiro: ${c.nome}`)])),
    n && el('section', { class: 'cartao' }, el('p', {}, `${n.nome} tem o juro mais alto. Vale negociar antes de ${R.dataTexto(n.vence)}.`), botao('Copiar texto para negociar', async (b) => { const t = `Olá. Tenho uma conta de ${R.brl(n.centavos)} com vencimento em ${R.dataTexto(n.vence)} e não vou conseguir pagar o valor total. Quais opções de parcelamento vocês oferecem? Peço que informem o valor de cada parcela, os juros e o total a pagar.`; try { await navigator.clipboard.writeText(t); b.textContent = 'Texto copiado'; } catch { b.replaceWith(el('p', {}, t)); } }, 'forte')),
    el('p', { class: 'cinza' }, 'É uma sugestão. Quem decide é você.'), voltar];
}
// Dívidas pela natureza: atrasado, curto prazo (eu pago, acaba em meses) e longo prazo (anos). Consórcio tem quadro próprio e entra no total.
function dividas() {
  if (!devo) return [el('h1', {}, 'Dívidas'), aviso() || el('p', { class: 'cinza' }, 'Carregando…'), erro && botao('Tentar de novo', () => tentar(verDividas), 'forte')];
  const de = (g) => devo.filter((d) => d.grupo === g), soma = (l, f = (x) => x.centavos) => l.reduce((t, x) => t + (f(x) ?? 0), 0), ate = (m) => `acaba em ${R.mesTexto(m)}`, juro = (d) => d.centavos != null && d.juroMes > 0 ? Math.round(d.centavos * d.juroMes / 100) : 0, valor = (d) => d.centavos == null ? 'A confirmar' : R.brl(d.centavos);
  const consignados = de('consignado'), consorcios = de('consorcio'), cartoes = de('cartao'), acordos = de('acordo'), emprestimos = dados.dividas.filter((d) => !/^Desconta do salário/.test(d.observacao ?? ''));
  // conta atrasada que não é cartão nem acordo: essas já estão nos seus grupos
  const atrasadas = dados.contas.filter((c) => venceu(c) && !c.noCartao && !/^(FAT-|IPTU-ACORDO|ACORDO-)/.test(c.id)), atrasado = soma(atrasadas), curto = soma(cartoes) + soma(acordos), longo = soma(consignados) + soma(emprestimos), cons = soma(consorcios), total = atrasado + curto + longo + cons, aberta = cartoes.filter((c) => c.aberta > 0), conferir = [...cartoes, ...acordos, ...emprestimos].filter((d) => d.centavos == null).length;
  if (!atrasadas.length && !devo.length && !emprestimos.length) return [el('h1', {}, 'Dívidas'), aviso(), el('p', { class: 'cinza' }, 'Nenhuma dívida anotada.')];
  const item = (d, ...notas) => el('div', { class: 'item' }, linha(d.nome, valor(d)), notas.filter(Boolean).map((x) => el('p', { class: 'cinza pequeno' }, x)));
  const ficha = (d) => { const b = el('div', { class: 'cheio' }); b.style.width = `${d.total ? Math.round(d.pagas / d.total * 100) : 0}%`; return el('div', { class: 'item' }, linha(nomeDivida(d.nome), valor(d)), el('div', { class: 'medidor fino', role: 'img', 'aria-label': `${d.pagas} de ${d.total} parcelas pagas` }, b), el('p', { class: 'cinza pequeno' }, `${d.pagas} de ${d.total} parcelas pagas, ${R.brl(d.valor)} por mês, ${ate(d.ate)}.`)); };
  const quadro = (titulo, v, nota, filhos, classe = '') => el('section', { class: `cartao lista ${classe}` }, linha(el('h2', {}, titulo), el('strong', {}, R.brl(v))), nota && el('p', { class: 'cinza' }, nota), filhos);
  const faixa = (v, k) => { if (!(v > 0)) return null; const b = el('div', { class: k }); b.style.flexGrow = String(Math.max(v, total * 0.02)); return b; }, jc = soma(consignados, juro), je = soma(emprestimos, juro);
  return [el('h1', {}, 'Dívidas'), aviso(),
    el('section', { class: 'cartao dash' }, el('p', { class: 'cinza' }, 'Total das minhas dívidas'), el('div', { class: 'grande' }, R.brl(total)), el('div', { class: 'faixas', role: 'img', 'aria-label': 'Atrasado, curto prazo, consignados e consórcios' }, faixa(atrasado, 'f-atraso'), faixa(curto, 'f-curto'), faixa(longo, 'f-longo'), faixa(cons, 'f-cons')),
      atrasado > 0 && linha(el('span', { class: 'marca f-atraso' }, 'Atrasado'), R.brl(atrasado)), curto > 0 && linha(el('span', { class: 'marca f-curto' }, 'Curto prazo'), R.brl(curto)), longo > 0 && linha(el('span', { class: 'marca f-longo' }, soma(emprestimos) > 0 ? soma(consignados) > 0 ? 'Consignados e empréstimos' : 'Empréstimos' : 'Consignados'), R.brl(longo)), cons > 0 && linha(el('span', { class: 'marca f-cons' }, 'Consórcios'), R.brl(cons)), conferir > 0 && el('p', { class: 'cinza sobe' }, `Mais ${conferir} a confirmar, fora da soma.`)),
    atrasadas.length > 0 && quadro('Atrasado', atrasado, 'Pagar primeiro. O valor pode subir com os dias.', atrasadas.map((c) => item(c, maius(R.quando(c, hoje())))), 'perigo'),
    (cartoes.length > 0 || acordos.length > 0) && quadro('Curto prazo', curto, 'Eu pago, e acaba em meses.', [
      cartoes.length > 0 && el('button', { type: 'button', class: 'total seta', onclick: () => { aba = 'parcelas'; mesCartao = null; desenhar(); scrollTo(0, 0); tentar(verFuturo); } }, linha('Cartões', R.brl(soma(cartoes)), sub(aberta.length > 0 && `Em aberto: ${aberta.map((c) => c.nome).join(', ')}`, 'parcelas futuras').replace(/^p/, 'P'))),
      acordos.map((d) => item(d, d.faltam && `${d.faltam === 1 ? 'Falta 1' : `Faltam ${d.faltam}`} de ${R.brl(d.valor)}, até ${R.mesTexto(d.ate)}`, d.aviso))]),
    consignados.length > 0 && quadro('Consignados', soma(consignados), `Longo prazo. Já desconta do salário: ${R.brl(soma(consignados, (d) => d.valor))} por mês${jc > 0 ? `, cerca de ${R.brl(jc)} só de juros` : ''}.${consignados[0].dataSaldo ? ` Saldo de ${R.dataTexto(consignados[0].dataSaldo).split(', ')[1]}.` : ''}`, consignados.map(ficha)),
    emprestimos.length > 0 && quadro('Empréstimos', soma(emprestimos), je > 0 && `Longo prazo. Custam cerca de ${R.brl(je)} de juros por mês.`, emprestimos.map((d) => item(d, juro(d) ? `Cerca de ${R.brl(juro(d))} de juros por mês (${String(d.juroMes).replace('.', ',')}%)` : 'Juro a confirmar', d.observacao))),
    consorcios.length > 0 && quadro('Consórcios', soma(consorcios), `Parcelas que faltam, a preço de hoje: ${R.brl(soma(consorcios, (d) => d.valor))} por mês. Está no total lá de cima.`, consorcios.map(ficha))];
}
const verDividas = async () => { if (espaco) devo = await api.dividas(espaco.id); };
let filtro = null;
// Um quadro por tipo, e um tipo de número por quadro: total que falta ou valor por mês, nunca os dois juntos.
const nomeMes = (m) => R.mesTexto(m).split(' ')[0];
const compra = (s) => linha(s.nome, R.brl(s.soma), s.total === 1 ? `Uma vez só, em ${R.mesTexto(s.ate)}` : `${s.faltam === 1 ? 'Falta 1 parcela' : `Faltam ${s.faltam} de ${R.brl(s.valor)}`}, até ${R.mesTexto(s.ate)}`);
function mesAMes(r) {
  const meses = r.meses.filter((x) => x.total), maior = Math.max(1, ...meses.map((x) => x.total));
  return el('div', { class: 'meses' }, meses.map((x, k) => { const barra = el('div', { class: 'barra' }); barra.style.width = `${Math.max(3, x.total / maior * 100)}%`;
    return el('details', {}, el('summary', {}, linha(maius(x.mes.endsWith('-01') || !k ? R.mesTexto(x.mes) : nomeMes(x.mes)), R.brl(x.total)), barra), x.itens.map((i) => linha(i.nome, R.brl(i.centavos), i.total === 1 ? 'Uma vez só' : sub(i.numero && `${i.numero} de ${i.total}`, i.ultima && 'última parcela')))); }));
}
const selo = (f) => { if (!f) return null; const atrasada = f.situacao === 'aberta' && f.vence && f.vence < hoje(), dia = (d) => Number(d.slice(8));
  const [classe, texto] = f.situacao === 'paga' ? ['pago', 'Paga'] : atrasada ? ['vencido', 'Vencida'] : f.situacao === 'agendada' ? ['azul', `Agendada, dia ${dia(f.agendada)}`] : f.situacao === 'aberta' ? ['azul', f.vence ? `Falta pagar, dia ${dia(f.vence)}` : 'Falta pagar'] : ['', 'Sem confirmação']; return el('span', { class: `selo ${classe}` }, texto); };
function umCartao() {
  const l = futuro.series.filter((s) => s.cartao === filtro), r = R.resumoFuturo({ ...futuro, series: l }), c = r.cartoes[0];
  return [botao('‹ Voltar', () => { const y = voltaY; filtro = null; desenhar(); scrollTo(0, y); }, 'leve voltar'), el('h1', {}, filtro),
    el('div', {}, el('p', { class: 'cinza' }, 'Total que falta em parcelas'), el('div', { class: 'grande' }, R.brl(c.total)), el('p', { class: 'cinza' }, `Acaba em ${R.mesTexto(c.ate)}.`)),
    el('section', { class: 'cartao lista' }, el('h2', {}, 'Compras parceladas'), el('p', { class: 'cinza' }, 'O valor é o total que falta de cada uma.'), l.map(compra)),
    el('section', { class: 'cartao' }, el('h2', {}, 'Quanto vem por mês'), mesAMes(r))];
}
// Aba Cartões: as faturas do mês no topo, o comprometido separado, e cada cartão embaixo.
function parcelas() {
  if (!futuro || !faturas) return [el('h1', {}, 'Cartões'), aviso() || el('p', { class: 'cinza' }, 'Carregando…'), erro && botao('Tentar de novo', () => tentar(verFuturo), 'forte')];
  if (filtro && futuro.series.some((s) => s.cartao === filtro)) return umCartao(); filtro = null;
  const atual = R.mesAtual(hoje()), series = futuro.series.filter((s) => s.cartao), geral = R.resumoFuturo({ ...futuro, series }), mes = mesCartao ?? atual, base = { parcelados: geral.cartoes, faturas, series, atual }, d = G.mesDosCartoes({ ...base, mes });
  const prox = geral.meses.filter((x) => x.mes > atual && x.total > 0), chips = [...new Set([...faturas.map((f) => f.mes).filter((m) => m <= atual), atual, ...prox.map((x) => x.mes)])].sort(), nm = nomeMes(mes);
  const abre = (c) => { const outras = c.faturas.filter((f) => f !== c.fatura); return el('details', { open: cartaoAberto === c.codigo, ontoggle: (e) => { if (e.target.open) cartaoAberto = c.codigo; else if (cartaoAberto === c.codigo) cartaoAberto = null; } },
    el('summary', {}, linha(c.nome, d.futuro ? R.brl(c.noMes) : c.fatura ? c.fatura.total == null ? 'Sem valor' : R.brl(c.fatura.total) : '', [selo(c.fatura), el('span', {}, d.futuro ? 'Em parcelas' : c.depois > 0 ? `${c.fatura ? 'Mais ' : ''}${R.brl(c.depois)} em parcelas` : c.filtro ? '' : 'Sem parcela anotada')])),
    c.fatura && ir(`Ver os gastos de ${nm}`, infoFatura(c.fatura), () => abrirFatura(c.fatura.id)), c.filtro && ir('Ver as compras parceladas', `Acabam em ${R.mesTexto(c.ate)}`, () => { voltaY = scrollY; filtro = c.filtro; desenhar(); scrollTo(0, 0); }),
    !d.futuro && outras.length > 0 && [el('p', { class: 'cinza pequeno sobe' }, 'Outras faturas'), outras.map(linhaFatura)]); };
  const ir = (texto, info, acao) => el('button', { type: 'button', class: 'total seta fatura', onclick: acao }, linha(texto, '', info));
  return [el('h1', {}, 'Cartões'), el('div', { class: 'filtros', role: 'group', 'aria-label': 'Escolher o mês' }, chips.map((m) => { const [n, , ano] = R.mesTexto(m).split(' '), b = el('button', { type: 'button', onclick: () => { mesCartao = m === atual ? null : m; cartaoAberto = null; desenhar(); } }, maius(n) + (ano === atual.slice(0, 4) ? '' : ` ${ano}`)); b.setAttribute('aria-pressed', String(m === mes)); return b; })), aviso(),
    el('section', { class: 'cartao dash' }, el('p', { class: 'cinza' }, d.futuro ? `Já comprometido em ${nm}` : `Faturas de ${nm}`), el('div', { class: 'grande' }, R.brl(d.total)),
      d.futuro ? el('p', { class: 'cinza' }, 'Só as parcelas que já existem. A fatura vai vir maior, com as compras novas.') : [medidor(d.pago, d.total, 'Já pago'), linha('Pago', R.brl(d.pago)), d.falta > 0 && linha(el('strong', {}, 'Falta'), el('strong', {}, R.brl(d.falta))), d.confirmar > 0 && linha('Sem confirmação', R.brl(d.confirmar)), d.semValor > 0 && el('p', { class: 'cinza' }, `${d.semValor === 1 ? 'Uma fatura está' : `${d.semValor} faturas estão`} sem valor e fora da soma.`)],
      mes === atual && d.depois > 0 && el('div', { class: 'depois' }, linha(el('strong', {}, 'Já comprometido depois'), el('strong', {}, R.brl(d.depois))), el('p', { class: 'cinza' }, 'Só parcelas. Compras novas somam a isto.'), prox.slice(0, 3).map((x) => linha(maius(nomeMes(x.mes)), R.brl(x.total))))),
    d.lista.length ? el('section', { class: 'cartao' }, el('h2', {}, d.futuro ? 'De quais cartões' : 'Cada cartão'), el('p', { class: 'cinza' }, 'Toque para abrir.'), el('div', { class: 'meses' }, d.lista.map(abre))) : el('p', { class: 'cinza' }, 'Nenhuma fatura anotada neste mês.')];
}
const verFuturo = async () => { if (espaco) { const [f, t] = await Promise.all([api.futuro(espaco.id), api.faturas(espaco.id)]); futuro = f; faturas = t; } };
const verMamae = async () => { const m = R.mesAtual(hoje()), [agora, depois] = await Promise.all([m, R.somarMes(m, 1)].map((x) => api.mamae(espaco.id, x))); return { agora, depois }; };
const verPainel = async () => { if (espaco) [resumo, futuro, mamae] = await Promise.all([api.resumo(espaco.id), api.futuro(espaco.id), verMamae()]); };
const medidor = (parte, todo, rotuloTexto) => { const b = el('div', { class: 'cheio' }), v = todo > 0 ? Math.min(100, Math.round(parte / todo * 100)) : 0; b.style.width = `${v}%`; return el('div', { class: 'medidor', role: 'img', 'aria-label': `${rotuloTexto}: ${v}%` }, b); };
const grafico = (g) => { const maior = Math.max(1, ...g.barras.map((b) => b.centavos)); return el('details', {}, el('summary', {}, linha(g.titulo, '')), g.barras.map((b) => { const x = el('div', { class: 'barra' }); x.style.width = `${Math.max(b.centavos ? 3 : 0, b.centavos / maior * 100)}%`; return el('div', { class: 'item' }, linha(b.nome, R.brl(b.centavos)), x); })); };
// Conta vencendo tem a vez do azul; nesse caso a sugestão da análise fica neutra.
const tituloUrgente = (u) => { const v = u.filter(venceu).length, n = u.length; if (!v) return n === 1 ? 'Conta para pagar' : `${n} contas para pagar. A primeira:`;
  return (v === 1 ? '1 conta vencida' : `${v} contas vencidas`) + (n > v ? ` e ${n - v} para pagar agora` : '') + (n > 1 ? '. A primeira:' : ''); };
function urgente() {
  const h = hoje(), u = R.abertas(dados.contas).filter((x) => R.dias(h, x.vence) <= 1), c = u[0];
  return c && el('section', { class: venceu(c) ? 'cartao fazer vencida' : 'cartao fazer' }, el('p', { class: 'pequeno' }, tituloUrgente(u)), el('h2', {}, `${c.nome}, ${R.quando(c, h)}`), el('div', { class: 'grande' }, maius(R.valor(c))), botao('Ver e pagar', () => { aba = 'contas'; escolhida = mesVer = null; desenhar(); scrollTo(0, 0); tentar(() => verMes(R.mesAtual(hoje()))); }, 'principal'));
}
function analise(a, atual, neutra) {
  const c = a.conteudo, paga = !!c.acao.conta && dados.contas.some((x) => x.id === c.acao.conta && x.pagaEm), feita = a.feita || paga, idade = R.dias(a.em, hoje());
  return [atual && el('section', { class: feita ? 'cartao feito' : idade > 35 || neutra ? 'cartao' : 'cartao fazer' }, el('p', { class: 'pequeno' }, feita ? 'Feito' : idade > 35 ? 'Sugestão antiga, confira antes' : 'Uma coisa para fazer'), el('h2', {}, c.acao.texto), !feita && c.acao.porque && el('p', {}, c.acao.porque),
      !paga && botao(a.feita ? 'Desfazer' : 'Já fiz', () => tentar(async () => { await api.analiseFeita(espaco.id, a.id, !a.feita); await verPainel(); }), a.feita ? 'leve' : 'principal')),
    el('section', { class: 'cartao' }, el('p', { class: 'cinza pequeno' }, `Análise de ${R.dataTexto(a.em).split(', ')[1]}, feita pelo ${{ claude: 'Claude', chatgpt: 'ChatGPT', dot: 'Dot' }[a.origem]}`), el('h2', {}, c.titulo), el('p', {}, c.resumo),
      el('div', { class: 'meses' }, c.pontos.map((p) => el('details', {}, el('summary', {}, linha(p.titulo, '')), el('p', { class: 'cinza' }, p.texto))), (c.graficos ?? []).map(grafico), c.faltou?.length > 0 && el('details', {}, el('summary', {}, linha('O que faltou nesta análise', '')), el('ul', { class: 'cinza' }, c.faltou.map((f) => el('li', {}, f))))))];
}
const contasMamae = ({ agora: m, depois: p }) => {
  const v = (n) => n == null ? '–' : R.brl(n), quando = (i) => i.comeca ? `começa em ${nomeMes(i.comeca)}` : i.parcela ? `parcela ${i.parcela} de ${i.parcelas}` : '', fim = (i) => i.depois > 0 && i.parcelas > 1 ? `até ${nomeMes(i.ate).slice(0, 3)}/${i.ate.slice(0, 4)}` : '';
  const sobre = (i) => maius(sub(i.onde, i.parcelas === 1 && i.comeca ? `vem em ${nomeMes(i.comeca)}` : quando(i), fim(i)) || ' ');
  return el('section', { class: 'cartao' }, el('h2', {}, 'Contas da mamãe'), el('p', { class: 'cinza' }, 'O que é dela nos seus cartões. Já está dentro das suas contas, não soma de novo.'),
    el('p', { class: 'cinza sobe' }, `Dela em ${nomeMes(m.mes)}`), el('div', { class: 'grande' }, R.brl(m.total)), linha(`Dela em ${nomeMes(p.mes)}`, R.brl(p.total)),
    m.itens.length ? el('table', { class: 'tabela' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Conta'), el('th', { scope: 'col' }, maius(nomeMes(m.mes))), el('th', { scope: 'col' }, 'Ainda vem'))),
      el('tbody', {}, m.itens.map((i) => [el('tr', {}, el('th', { scope: 'row' }, i.nome), el('td', {}, v(i.centavos)), el('td', {}, v(i.depois || null))), el('tr', { class: 'nota' }, el('td', { colSpan: 3 }, sobre(i)))])),
      el('tfoot', {}, el('tr', {}, el('th', { scope: 'row' }, 'Total'), el('td', {}, R.brl(m.total)), el('td', {}, R.brl(m.depois))))) : el('p', { class: 'cinza' }, 'Nenhuma conta dela anotada.'));
};
function painel() {
  if (!resumo) return [el('h1', {}, 'Finanças'), aviso() || el('p', { class: 'cinza' }, 'Carregando…'), erro && botao('Tentar de novo', () => tentar(verPainel), 'forte')];
  const r = resumo, mes = R.mesTexto(r.mes).split(' ')[0], [a, ...antigas] = r.analises, sobra = r.renda && r.renda - r.total, acabam = futuro.series.filter((s) => s.cartao && s.ate === r.mes && s.total !== 1);
  if (renda) { const i = el('input', { id: 'renda', inputMode: 'decimal', autocomplete: 'off', placeholder: '0,00', value: r.renda ? R.brl(r.renda).replace(/[^\d.,]/g, '') : '' }); return [el('h1', {}, 'Quanto entra por mês'), el('p', { class: 'cinza' }, 'O que cai na sua conta, já sem os consignados.'), aviso(), el('label', {}, 'Valor', i),
    botao('Salvar', async () => { const n = lerValor(i.value); if (!n) { erro = 'Escreva o valor, como 8000.'; return desenhar(); } await tentar(async () => { await api.renda(espaco.id, n); renda = false; await verPainel(); }); }, 'forte'), botao('Voltar', () => { renda = false; erro = ''; desenhar(); }, 'leve')]; }
  const agora = urgente();
  return [el('h1', {}, 'Finanças'), aviso(), agora,
    el('section', { class: 'cartao' }, el('p', { class: 'cinza' }, `Contas de ${mes}: já pago`), el('div', { class: 'grande' }, `${r.total ? Math.round(r.pago / r.total * 100) : 0}%`), medidor(r.pago, r.total, 'Contas pagas'),
      linha('Pago', R.brl(r.pago), `${r.npagas} de ${r.n} contas`), linha('Falta', R.brl(r.total - r.pago), r.semValor > 0 && `Mais ${r.semValor} sem valor ou sem data`)),
    a && analise(a, true, !!agora),
    el('section', { class: 'cartao' }, r.renda ? [el('p', { class: 'cinza' }, sobra >= 0 ? `Sobra de ${mes}, depois das contas` : `Em ${mes}, as contas passam da renda em`), el('div', { class: 'grande' }, R.brl(Math.abs(sobra))), el('p', { class: 'cinza' }, `Entram ${R.brl(r.renda)} e as contas somam ${R.brl(r.total)}. Mercado, gasolina e Pix do dia a dia não estão descontados.`), botao('Mudar quanto entra', () => { renda = true; desenhar(); scrollTo(0, 0); }, 'leve')]
      : [el('h2', {}, 'Quanto sobra no mês?'), el('p', { class: 'cinza' }, 'Falta só dizer quanto entra. O app faz a conta.'), botao('Colocar quanto entra', () => { renda = true; desenhar(); scrollTo(0, 0); })]),
    (r.progresso.length > 0 || acabam.length > 0) && el('section', { class: 'cartao' }, el('h2', {}, 'Falta pouco'), acabam.length > 0 && el('p', {}, `${acabam.length === 1 ? 'Uma compra no cartão termina' : `${acabam.length} compras no cartão terminam`} em ${mes}: `, el('strong', {}, `${R.brl(acabam.reduce((t, s) => t + s.valor, 0))} a menos por mês`), '.'),
      r.progresso.map((p) => el('div', { class: 'item' }, linha(nomeDivida(p.nome), `${Math.round((p.total - p.faltam) / p.total * 100)}%`, p.faltam === 1 ? 'Falta 1 parcela' : `Faltam ${p.faltam} de ${p.total} parcelas`), medidor(p.total - p.faltam, p.total, p.nome)))),
    el('section', { class: 'cartao' }, el('h2', {}, a ? 'Quer uma análise nova?' : 'Peça sua primeira análise'), el('p', { class: 'cinza' }, 'Copie o pedido e cole no Claude ou no ChatGPT. Quando ele salvar, a análise aparece aqui.'), botao('Copiar pedido', async (b) => { try { await navigator.clipboard.writeText(r.pedido); b.textContent = 'Copiado. Agora cole na IA'; } catch { b.replaceWith(el('p', { class: 'cinza' }, r.pedido)); } })),
    antigas.length > 0 && [el('h2', {}, 'Análises anteriores'), el('div', { class: 'meses' }, antigas.map((x) => el('details', {}, el('summary', {}, linha(x.conteudo.titulo, '', R.dataTexto(x.em).split(', ')[1])), analise(x, false))))],
    mamae && contasMamae(mamae)];
}
// Patrimônio: o que já existe. Item sem valor aparece como falta e nunca entra na soma.
const verPatrimonio = async () => { if (espaco) posse = await api.patrimonio(espaco.id); };
function valorDoItem() {
  const x = item, v = el('input', { id: 'valorItem', inputMode: 'decimal', autocomplete: 'off', placeholder: '0,00', value: x.rascunho ?? (x.centavos == null ? '' : R.brl(x.centavos).replace(/[^\d.,]/g, '')) });
  return [el('h1', {}, x.nome), el('p', { class: 'cinza' }, x.tipo === 'bem' ? 'Por quanto daria para vender hoje. Pode ser aproximado.' : 'Some tudo o que está guardado lá hoje.'), aviso(), el('label', {}, 'Valor', v),
    botao('Salvar', async () => { const n = lerValor(v.value); x.rascunho = v.value; if (n == null) { erro = 'Escreva o valor, como 5000.'; return desenhar(); }
      await tentar(async () => { await api.patrimonioValor(espaco.id, x.tipo, x.id, n); item = null; await verPatrimonio(); scrollTo(0, 0); }); }, 'forte'), botao('Voltar', () => { item = null; erro = ''; desenhar(); }, 'leve')];
}
// Seguros: só informação. A mensalidade já está em Meu mês e não entra em soma nenhuma aqui.
const faltaSeguro = (s) => [['cobre'], ...(s.tipo === 'vida' ? [['paga'], ['beneficiario']] : []), ['renova']].filter(([k]) => s[k] == null).length;
function protege(l) {
  if (!l.length) return null;
  const campo = (nome, v) => el('div', { class: 'dado' }, el('p', { class: 'cinza pequeno' }, nome), el('p', { class: v == null ? 'cinza' : '' }, v ?? 'Falta confirmar'));
  return el('section', { class: 'cartao' }, el('h2', {}, 'O que me protege'), el('p', { class: 'cinza' }, 'Seus seguros. Toque para abrir.'), el('div', { class: 'meses' }, l.map((s) => { const n = faltaSeguro(s);
    return el('details', {}, el('summary', {}, el('div', { class: 'linha' }, el('div', {}, s.nome, el('p', { class: 'cinza pequeno' }, s.custo == null ? 'Sem preço anotado' : `${R.brl(s.custo)} por mês`)), el('span', { class: n ? 'selo' : 'selo pago' }, n ? 'Falta confirmar' : 'Completo'))),
      campo('O que cobre', s.cobre), s.tipo === 'vida' && [campo('Quanto paga', s.paga == null ? null : R.brl(s.paga)), campo('Quem recebe', s.beneficiario)], campo('Quando renova', s.renova && `${R.dataTexto(s.renova).split(', ')[1]} de ${s.renova.slice(0, 4)}`), s.pagoPor && campo('Como é pago', s.pagoPor)); })),
    l.some(faltaSeguro) && el('p', { class: 'cinza pequeno' }, 'Para completar, mande ao Claude ou ao ChatGPT um print do seguro.'));
}
function patrimonio() {
  if (!posse) return [el('h1', {}, 'Patrimônio'), aviso() || el('p', { class: 'cinza' }, 'Carregando…'), erro && botao('Tentar de novo', () => tentar(verPatrimonio), 'forte')];
  if (item) return valorDoItem();
  const p = posse, com = (l) => l.filter((x) => x.centavos != null), soma = (l) => l.reduce((t, x) => t + x.centavos, 0), dia = (d) => R.dataTexto(d).split(', ')[1] + (d.slice(0, 4) === hoje().slice(0, 4) ? '' : ` de ${d.slice(0, 4)}`), falta = [...p.guardado, ...p.bens].filter((x) => x.centavos == null), bens = com(p.bens);
  const editar = (x) => rotulo(botao(x.centavos == null ? 'Preencher' : R.brl(x.centavos), () => { item = { ...x }; erro = ''; desenhar(); scrollTo(0, 0); }, 'leve curto'), `${x.centavos == null ? 'Preencher' : 'Mudar'} valor: ${x.nome}`);
  const lista = (titulo, l, sub) => l.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, titulo), l.map((x) => linha(x.nome, editar(x), sub(x))));
  return [el('h1', {}, 'Patrimônio'), aviso(),
    el('section', { class: 'cartao' }, el('p', { class: 'cinza' }, 'Dinheiro guardado confirmado'), el('div', { class: 'grande' }, R.brl(soma(com(p.guardado)))), com(p.guardado).map((x) => linha(x.nome, editar(x), `Saldo de ${dia(x.em)}`))),
    lista('Falta confirmar', falta, (x) => x.nota),
    bens.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'Bens'), bens.map((x) => linha(x.nome, editar(x), `Valor de ${dia(x.em)}`)), bens.length > 1 && linha(el('strong', {}, 'Total'), el('strong', {}, R.brl(soma(bens))))),
    protege(p.seguros ?? []),
    p.analises.length > 0 && el('section', { class: 'cartao' }, el('h2', {}, 'Análises'), el('p', { class: 'cinza' }, 'Toque para abrir.'), el('div', { class: 'meses' }, p.analises.map((a) => el('details', {}, el('summary', {}, el('div', { class: 'linha' }, el('div', {}, a.titulo), el('span', { class: a.pronta ? 'selo pago' : a.chegou ? 'selo azul' : 'selo' }, a.pronta ? 'Pronta' : a.chegou ? 'Já dá para pedir' : a.falta))),
      el('p', {}, a.chegou ? 'O dado que faltava chegou. Peça esta análise ao Claude.' : a.texto), a.pronta && el('p', { class: 'cinza pequeno' }, `Feita em ${dia(a.em)}`))))),
    p.metas.length > 0 && el('section', { class: 'cartao lista' }, el('h2', {}, 'Metas'), p.metas.map((m) => linha(m.titulo, '', m.texto))),
    !p.guardado.length && !p.bens.length && !p.seguros?.length && el('p', { class: 'cinza' }, 'Nada anotado ainda.')];
}
async function sair() { avisos = 'verificando'; recado = ''; await api.sair(); espaco = dados = ultima = curto = edita = futuro = filtro = escolhida = resumo = mamae = devo = posse = item = mesVer = null; mesDados = {}; faturas = fat = null; renda = false; aba = 'painel'; entrar(); }
menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { aba = b.dataset.aba; curto = edita = item = mesVer = fat = filtro = mesCartao = null; erro = ''; desenhar(); scrollTo(0, 0); renda = false; if (aba === 'contas') tentar(() => verMes(R.mesAtual(hoje()))); if (aba === 'parcelas') tentar(verFuturo); if (aba === 'painel') tentar(verPainel); if (aba === 'dividas') tentar(verDividas); if (aba === 'patrimonio') tentar(verPatrimonio); } });
// Ao voltar para o app, troca sozinho para a versão nova. Nunca no meio de um preenchimento.
const versao = new URL(import.meta.url).searchParams.get('v'); let vendo = false;
async function atualizar() {
  if (vendo || document.hidden || !dados || edita || item || curto || renda) return; vendo = true;
  try { const h = await (await fetch('./?t=' + Date.now(), { cache: 'no-store' })).text(), nova = h.match(/app\.mjs\?v=(\d+)/)?.[1]; if (nova && Number(nova) > Number(versao) && !edita && !item && !curto && !renda && !document.hidden) location.replace('./?v=' + nova); } catch { /* sem internet: fica na versão atual */ } finally { vendo = false; }
}
document.addEventListener('visibilitychange', atualizar); setInterval(atualizar, 600000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && dados && !curto && !edita && !item && !renda && !fat) tentar(carregar); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => { recado = `Os avisos pararam na etapa “preparar o navegador”. Detalhe: ${e.name}: ${e.message}`; });
api.entrou() ? tentar(carregar) : entrar();
