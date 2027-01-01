import test from 'node:test'; import a from 'node:assert/strict';
import * as m from './cobranca.mjs';
const C = () => [
 { id:'en', nome:'Energia', centavos:18000, vence:'2027-01-06', essencial:true },
 { id:'in', nome:'Internet', centavos:11000, vence:'2027-01-08' },
 { id:'cv', nome:'Cartão Verde', centavos:64000, vence:'2027-01-10', juroMes:12 },
 { id:'es', nome:'Escola', centavos:75000, vence:'2027-01-15', essencial:true },
 { id:'em', nome:'Parcela do empréstimo', centavos:26000, vence:'2027-01-20', juroMes:3 }];
const pagar = (ids) => ids.reduce((c, i) => m.marcarPaga(c, i, '2027-01-06', 'app'), C());
test('véspera', () => { const x = m.mensagemDoDia(C(), '2027-01-05'); a.equal(x.titulo, 'Energia: R$\u00a0180,00'); a.equal(x.texto, 'Vence amanhã. As outras 4 contas podem esperar.'); });
test('no dia', () => a.match(m.mensagemDoDia(C(), '2027-01-06').texto, /^Vence hoje\./));
test('atrasada não esconde a que vence amanhã', () => { const x = m.mensagemDoDia(C(), '2027-01-07'); a.equal(x.contaId, 'en'); a.match(x.texto, /^Venceu ontem\./); a.match(x.texto, /Internet \(vence amanhã\)/); a.match(x.texto, /As outras 3/); });
test('paga para de cobrar', () => a.equal(m.mensagemDoDia(pagar(['en']), '2027-01-06'), null));
test('domingo em dia', () => { const x = m.mensagemDoDia(pagar(['en','in','cv','es']), '2027-01-17'); a.equal(x.tipo, 'tudo_em_dia'); a.match(x.texto, /empréstimo: R\$\u00a0260,00, quarta, 20 de janeiro/); });
test('dia comum sem conta: silêncio', () => a.equal(m.mensagemDoDia(pagar(['en','in','cv','es']), '2027-01-16'), null));
test('domingo com conta vencendo cobra, não diz que está em dia', () => a.equal(m.mensagemDoDia(pagar(['en','in']), '2027-01-10').contaId, 'cv'));
test('aviso repetido por ChatGPT e app conta uma vez', () => { const c = m.marcarPaga(pagar(['en']), 'en', '2027-01-09', 'chatgpt'); a.equal(c[0].pagaEm, '2027-01-06'); a.equal(c[0].origem, 'app'); });
test('desfazer reabre', () => a.equal(m.mensagemDoDia(m.desfazer(pagar(['en']), 'en'), '2027-01-06').contaId, 'en'));
test('comprovante só em conta paga', () => { a.throws(() => m.anexarComprovante(C(), 'en', 'x')); a.equal(m.anexarComprovante(pagar(['en']), 'en', 'x')[0].comprovante, 'x'); });
test('dinheiro curto igual ao desenho', () => { const d = m.dividir(C(), '2027-01-15', 100000); a.deepEqual([d.total, d.falta, d.sobra], [168000, 68000, 7000]); a.deepEqual(d.cobre.map(c=>c.id), ['en','es']); a.deepEqual(d.fora.map(c=>c.id).sort(), ['cv','in']); a.equal(d.negociar.id, 'cv'); });
test('dados errados são recusados', () => { a.throws(() => m.dias('2027-02-30','2027-03-01')); a.throws(() => m.brl(-1)); a.throws(() => m.brl(1.5)); a.throws(() => m.marcarPaga(C(), 'zz', '2027-01-06')); });
test('sem contas', () => { a.equal(m.mensagemDoDia([], '2027-01-05'), null); a.equal(m.mensagemDoDia([], '2027-01-03').tipo, 'tudo_em_dia'); });
test('virada de ano e centavos', () => { a.equal(m.dias('2026-12-31','2027-01-01'), 1); a.equal(m.brl(123456705), 'R$\u00a01.234.567,05'); });
test('conta sem valor continua sendo cobrada e não quebra a divisão', async () => {
  const c = { id: 'n', nome: 'Cartão', vence: '2027-01-04', centavos: null };
  a.equal(m.mensagemDoDia([c], '2027-01-04').titulo, 'Cartão: valor a conferir');
  a.equal(m.dividir([c], '2027-01-10', 1000).total, 0);
});
test('contas antigas a conferir não viram atraso, mas são lembradas', () => {
  const c = { id: 'a', nome: 'Cartão', vence: '2027-01-01', centavos: 100 };
  a.match(m.mensagemDoDia([c], '2027-01-01', 8).texto, /^Vence hoje\. Há 8 contas para confirmar se você já pagou\.$/);
  a.equal(m.mensagemDoDia([], '2027-01-03', 2).titulo, 'Nada vence hoje.');
  a.equal(m.mensagemDoDia([], '2027-01-03').titulo, 'Está tudo em dia.');
});
test('parcelas futuras: soma por mês, última parcela e mês do alívio', () => {
  const r = m.resumoFuturo({ inicio: '2027-12', series: [
    { grupo: 'cartao', nome: 'A', ate: '2027-12', meses: { '2027-12': 600 } },
    { grupo: 'consorcio', nome: 'B', ate: '2040-01', meses: { '2027-12': 400, '2028-01': 400 } },
    { grupo: 'salario', nome: 'C', ate: '2030-01', meses: { '2027-12': 900 } } ] });
  a.equal(r.meses[0].total, 1000); a.equal(r.meses[1].mes, '2028-01'); a.equal(r.meses.length, 12);
  a.equal(r.meses[0].itens[0].ultima, true); a.equal(r.salario, 900); a.equal(r.alivio.mes, '2028-01');
  a.equal(m.mesTexto('2028-01'), 'janeiro de 2028');
  a.equal(m.resumoFuturo({ inicio: '2027-12', series: [] }).alivio, null);
});
test('parcelas por cartão: soma e número de cada parcela', () => {
  const r = m.resumoFuturo({ inicio: '2027-01', series: [
    { grupo: 'cartao', cartao: 'X', nome: 'A', ate: '2027-02', total: 10, faltam: 2, meses: { '2027-01': 100, '2027-02': 100 } },
    { grupo: 'cartao', cartao: 'Y', nome: 'B', ate: '2027-01', total: 3, faltam: 1, meses: { '2027-01': 900 } } ] });
  a.deepEqual(r.cartoes.map((c) => [c.nome, c.agora]), [['Y', 900], ['X', 100]]);
  a.equal(r.meses[0].itens.find((i) => i.nome === 'A').numero, 9); a.equal(r.meses[1].itens[0].numero, 10); a.equal(r.meses[0].itens.find((i) => i.nome === 'B').numero, 3);
});
test('mês escolhido: separa certo de costuma, sem somar duas vezes o que está no cartão', () => {
  const d = { contas: [{ nome: 'A', centavos: 100, paga: true }, { nome: 'V', centavos: 50, noCartao: true }], previstas: [{ grupo: 'cartao', cartao: 'X', centavos: 10 }, { grupo: 'cartao', cartao: 'Y', centavos: 30 }, { grupo: 'cartao', cartao: 'X', centavos: 5 }, { grupo: 'acordo', centavos: 200 }], habituais: [{ centavos: 70 }, { centavos: 9, noCartao: true }, { centavos: null }] };
  const r = m.resumoMes(d); a.deepEqual([r.certo, r.costuma, r.total, r.pago, r.semValor], [345, 70, 415, 100, 1]); a.deepEqual(r.cartoes.map((c) => [c.nome, c.centavos]), [['Y', 30], ['X', 15]]);
  const p = m.resumoMes(d, true); a.deepEqual([p.total, p.fixas.length, p.cartoes.length, p.usuais.length], [100, 0, 0, 0]);
});
test('mês atual vira 3 dias antes e atravessa o ano', () => { a.equal(m.mesAtual('2026-12-28'), '2026-12'); a.equal(m.mesAtual('2026-12-29'), '2027-01'); a.equal(m.somarMes('2027-01', -1), '2026-12'); a.equal(m.somarMes('2027-11', 3), '2028-02'); });
test('cartão sem parcela aparece no mês, com a última fatura fora da soma', () => {
  const r = m.resumoMes({ contas: [], habituais: [], previstas: [{ grupo: 'cartao', cartao: 'X', centavos: 10 }], cartoes: [{ nome: 'Z', ultima: 900, ultimaEm: '2027-01', dia: 5 }, { nome: 'X', ultima: 700, ultimaEm: '2027-01', dia: 3 }] });
  a.deepEqual(r.cartoes.map((c) => [c.nome, c.centavos, c.ultima, c.itens.length]), [['X', 10, 700, 1], ['Z', 0, 900, 0]]); a.equal(r.total, 10);
});
test('total acumulado do cartão soma tudo o que falta, do maior para o menor', () => {
  const s = (cartao, soma, ate, v) => ({ grupo: 'cartao', cartao, nome: 'n', soma, ate, meses: { '2027-02': v } });
  a.deepEqual(m.resumoFuturo({ inicio: '2027-02', series: [s('X', 100, '2027-03', 90), s('Y', 400, '2027-05', 10), s('X', 50, '2027-09', 5)] }).cartoes, [{ nome: 'Y', agora: 10, total: 400, ate: '2027-05', compras: 1 }, { nome: 'X', agora: 95, total: 150, ate: '2027-09', compras: 2 }]);
});
