// Regras da cobrança diária. Sem IA, sem rede. Valores em centavos, datas 'AAAA-MM-DD'.
const DIA = 86400000;
const SEMANA = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const utc = (d) => { const t = Date.parse(d + 'T00:00:00Z'); if (!/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw Error('Data inválida: ' + d); return t; };
export const dias = (de, ate) => (utc(ate) - utc(de)) / DIA;
export const brl = (c) => { if (!Number.isSafeInteger(c) || c < 0) throw Error('Valor inválido'); return 'R$\u00a0' + String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '.') + ',' + String(c % 100).padStart(2, '0'); };
export const valor = (c) => c.centavos == null ? 'valor a conferir' : brl(c.centavos);
export const dataTexto = (d) => { const x = new Date(utc(d)); return `${SEMANA[x.getUTCDay()]}, ${x.getUTCDate()} de ${MES[x.getUTCMonth()]}`; };
export const abertas = (contas) => contas.filter((c) => !c.pagaEm).sort((a, b) => a.vence.localeCompare(b.vence) || b.centavos - a.centavos || a.id.localeCompare(b.id));

export function quando(c, hoje) {
  const n = dias(hoje, c.vence);
  if (n === 1) return 'vence amanhã'; if (n === 0) return 'vence hoje'; if (n === -1) return 'venceu ontem';
  return n < 0 ? `venceu há ${-n} dias` : `vence ${dataTexto(c.vence)}`;
}
const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);

/** Uma mensagem ou nenhuma. Nunca duas no mesmo dia. */
export function mensagemDoDia(contas, hoje, conferir = 0) {
  const antigas = conferir ? ` ${conferir === 1 ? 'Há 1 conta' : `Há ${conferir} contas`} para confirmar se você já pagou.` : '';
  const lista = abertas(contas), urgentes = lista.filter((c) => dias(hoje, c.vence) <= 1), depois = lista.filter((c) => dias(hoje, c.vence) > 1);
  if (!urgentes.length) {
    if (new Date(utc(hoje)).getUTCDay() !== 0) return null;
    const p = lista[0];
    return { tipo: 'tudo_em_dia', titulo: conferir ? 'Nada vence hoje.' : 'Está tudo em dia.', texto: (conferir ? antigas.trim() : 'Você não precisa fazer nada hoje.') + (p ? ` A próxima conta é ${p.nome}: ${valor(p)}, ${dataTexto(p.vence)}.` : '') };
  }
  const [c, ...outras] = urgentes, partes = [maiuscula(quando(c, hoje)) + '.'];
  if (dias(hoje, c.vence) < 0) partes.push('Se você já pagou, toque em “Já paguei”. Se não pagou, ainda dá para pagar. Pode haver multa.');
  if (outras.length) partes.push('Também precisa de atenção: ' + outras.map((o) => `${o.nome} (${quando(o, hoje)})`).join(', ') + '.');
  if (depois.length) partes.push(depois.length === 1 ? 'A outra conta pode esperar.' : `As outras ${depois.length} contas podem esperar.`);
  return { tipo: 'cobranca', contaId: c.id, titulo: `${c.nome}: ${valor(c)}`, texto: partes.join(' ') + antigas };
}

const trocar = (contas, id, f) => { if (!contas.some((c) => c.id === id)) throw Error('Conta não encontrada'); return contas.map((c) => (c.id === id ? f(c) : c)); };
/** Repetir o aviso de pagamento não muda nada: a primeira data vale. */
export const marcarPaga = (contas, id, em, origem) => { utc(em); return trocar(contas, id, (c) => (c.pagaEm ? c : { ...c, pagaEm: em, origem, comprovante: null })); };
export const anexarComprovante = (contas, id, ref) => trocar(contas, id, (c) => { if (!c.pagaEm) throw Error('Conta ainda em aberto'); return { ...c, comprovante: ref }; });
export const desfazer = (contas, id) => trocar(contas, id, ({ pagaEm, origem, comprovante, ...c }) => c);

/** Sugestão quando falta dinheiro. Essenciais primeiro, depois juro mais alto. Não paga nem altera nada. */
export function dividir(contas, ate, disponivel, primeiro = []) {
  brl(disponivel);
  const l = abertas(contas).filter((c) => c.vence <= ate && c.centavos != null).sort((a, b) => (primeiro.includes(b.id) - primeiro.includes(a.id)) || (!!b.essencial - !!a.essencial) || ((b.juroMes ?? 0) - (a.juroMes ?? 0)));
  let sobra = disponivel; const cobre = [], fora = [];
  for (const c of l) { if (c.centavos <= sobra) { cobre.push(c); sobra -= c.centavos; } else fora.push(c); }
  const total = l.reduce((s, c) => s + c.centavos, 0);
  return { total, falta: Math.max(0, total - disponivel), cobre, fora, sobra, negociar: fora.filter((c) => c.juroMes > 0).sort((a, b) => b.juroMes - a.juroMes)[0] ?? null };
}

export const mesTexto = (m) => `${MES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
/** Parcelas dos próximos meses. O que sai do salário fica à parte, para não contar duas vezes. */
export function resumoFuturo({ inicio, series }) {
  const pagas = series.filter((s) => s.grupo !== 'salario'), [a, m] = inicio.split('-').map(Number);
  const meses = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(a, m - 1 + i, 1)).toISOString().slice(0, 7)).map((mes) => {
    const itens = pagas.filter((s) => s.meses[mes]).map((s) => ({ nome: s.nome, centavos: s.meses[mes], ultima: s.ate === mes, numero: s.total ? s.total - s.faltam + 1 + Object.keys(s.meses).filter((x) => x < mes).length : null, total: s.total })).sort((x, y) => y.ultima - x.ultima || y.centavos - x.centavos);
    return { mes, itens, total: itens.reduce((s, x) => s + x.centavos, 0) };
  });
  const de = meses[0], menor = Math.min(...meses.map((x) => x.total));
  const alivio = de.total > menor ? meses.find((x) => x.total <= de.total / 2) ?? meses.find((x) => x.total === menor) : null;
  // total = tudo o que falta das parcelas do cartão, e não só o próximo mês
  const cartoes = [...new Set(series.filter((s) => s.cartao).map((s) => s.cartao))].map((nome) => { const l = series.filter((s) => s.cartao === nome); return { nome, agora: l.reduce((t, s) => t + (s.meses[inicio] ?? 0), 0), total: l.reduce((t, s) => t + (s.soma ?? 0), 0), ate: l.reduce((a, s) => (s.ate > a ? s.ate : a), ''), compras: l.length }; }).sort((x, y) => y.total - x.total || y.agora - x.agora);
  return { meses, alivio, cartoes, salario: series.filter((s) => s.grupo === 'salario').reduce((s, x) => s + (x.meses[inicio] ?? 0), 0) };
}
/** Um mês escolhido. Separa o que já é certo (registrado e parcelas) do que só costuma vir, para não misturar. */
export function resumoMes({ contas, previstas, habituais, cartoes: conhecidos = [] }, passado = false) {
  const soma = (l) => l.reduce((s, x) => s + (x.noCartao ? 0 : x.centavos ?? 0), 0), prev = passado ? [] : previstas, usuais = passado ? [] : habituais;
  const fixas = prev.filter((x) => x.grupo !== 'cartao').sort((a, b) => b.centavos - a.centavos), deCartao = prev.filter((x) => x.grupo === 'cartao');
  // Todo cartão em uso aparece, mesmo sem parcela: a última fatura é só referência e não entra na soma.
  const cartoes = [...new Set([...deCartao.map((x) => x.cartao), ...(passado ? [] : conhecidos.map((x) => x.nome))])].map((nome) => { const itens = deCartao.filter((x) => x.cartao === nome), k = conhecidos.find((x) => x.nome === nome); return { nome, itens, centavos: soma(itens), ultima: k?.ultima ?? null, ultimaEm: k?.ultimaEm ?? null, dia: k?.dia ?? null }; }).sort((a, b) => b.centavos - a.centavos || (b.ultima ?? 0) - (a.ultima ?? 0));
  const certo = soma(contas) + soma(prev), costuma = soma(usuais);
  return { fixas, cartoes, usuais, certo, costuma, total: certo + costuma, pago: soma(contas.filter((c) => c.paga)), semValor: usuais.filter((x) => x.centavos == null).length };
}
export const somarMes = (m, n) => { const [a, x] = m.split('-').map(Number); return new Date(Date.UTC(a, x - 1 + n, 1)).toISOString().slice(0, 7); };
/** Mês que a tela abre: nos 3 últimos dias já vale o seguinte, igual ao Painel. */
export const mesAtual = (hoje) => new Date(utc(hoje) + 3 * DIA).toISOString().slice(0, 7);
