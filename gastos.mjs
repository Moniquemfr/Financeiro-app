// Gastos de uma fatura agrupados por lugar. Sem rede, sem tela. Valores em centavos.
const CONHECIDOS = [[/^(ifd\s*\*|ifood)/i, 'iFood'], [/\buber\b/i, 'Uber'], [/^99\s?(app|pop|\*)/i, '99'], [/^amazon\s?prime/i, 'Amazon Prime'], [/^amazon(mktplc|\s|\.|$)/i, 'Amazon'], [/^mercado(livre|\*mercadolivre)/i, 'Mercado Livre'],
  [/^shopee/i, 'Shopee'], [/^aliexpress/i, 'AliExpress'], [/^apple\.com/i, 'Apple'], [/^(pague menos|farmacias pa\*)/i, 'Pague Menos'], [/^(drogasil|rd saude|raia)/i, 'Drogasil'], [/^latam/i, 'Latam'], [/^avianca/i, 'Avianca'], [/^airbnb/i, 'Airbnb'],
  [/^cia\*\*azul/i, 'Azul'], [/^ticketmast|^ec \*ticketmast/i, 'Ticketmaster'], [/^netflix/i, 'Netflix'], [/^spotify/i, 'Spotify'], [/boticario/i, 'O Boticário']];
const TIPOS = { encargos: 'Juros e encargos', saldo_anterior: 'Saldo da fatura anterior', tributo_cartao: 'IOF', anuidade: 'Anuidade' };
const semParcela = (n) => n.replace(/\s*[—-]?\s*(parcela\s*)?\d{1,2}\/\d{1,2}\s*$/i, '').replace(/\s+-\s+NuPay$/i, '').trim();
const titulo = (s) => s.toLowerCase().replace(/(^|[\s./&(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E)(?= )/g, (x) => x.toLowerCase());
export const limpo = (n) => { const s = semParcela(n).replace(/^(ifd|mp|mercadopago|ec|pg|hna|haulmer|jim\.com|shopee|mercadolivre|amazonmktplc)\s*\*\s*/i, '').replace(/^pdv\*?\s*(?=shop)/i, '').replace(/\s+/g, ' ').trim(); return titulo(s || semParcela(n)); };
export function lugar(i) { if (TIPOS[i.tipo]) return TIPOS[i.tipo]; if (/^anuidade/i.test(i.nome)) return 'Anuidade'; const b = semParcela(i.nome); return CONHECIDOS.find(([r]) => r.test(b))?.[1] ?? limpo(i.nome); }
/** O banco corta nomes compridos em tamanhos diferentes: "PADARIA DO B" e "PADARIA DO BAIRRO" são o mesmo lugar. */
export function porLugar(itens) {
  const g = new Map();
  for (const i of itens) { const n = lugar(i), k = [...g.keys()].find((x) => x === n || (Math.min(x.length, n.length) >= 10 && (x.startsWith(n) || n.startsWith(x)))) ?? n; if (!g.has(k)) g.set(k, []); g.get(k).push(i); }
  return [...g].map(([nome, l]) => ({ nome: l.map(lugar).sort((a, b) => b.length - a.length)[0], itens: l, centavos: l.reduce((s, x) => s + x.centavos, 0), compras: l.filter((x) => x.centavos > 0).length, estornos: l.filter((x) => x.centavos < 0).length, fixo: !!TIPOS[l[0].tipo] })).sort((a, b) => b.centavos - a.centavos || a.nome.localeCompare(b.nome));
}
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const buscar = (itens, t) => { const q = plano(t.trim()); return q ? itens.filter((i) => plano(`${i.nome} ${lugar(i)}`).includes(q) || (i.centavos / 100).toFixed(2).replace('.', ',').includes(q)) : itens; };
/** Diz se os gastos anotados explicam o total da fatura. */
export function confere({ itens, total }) { const soma = itens.reduce((s, i) => s + i.centavos, 0); return { soma, falta: total == null ? null : total - soma, estado: !itens.length ? 'vazia' : total == null ? 'sem_total' : soma === total ? 'bate' : 'parcial' }; }
/** Nome do gasto na lista: o restaurante ou a loja, e só o lugar quando o banco não diz mais nada. */
export const nomeGasto = (i, comLugar) => { const l = lugar(i), n = limpo(i.nome); return n.toLowerCase().startsWith(l.toLowerCase()) ? (CONHECIDOS.some(([, x]) => x === l) ? l : n) : comLugar && !TIPOS[i.tipo] ? `${l}: ${n}` : TIPOS[i.tipo] && comLugar ? l : n; };
/** Um cartão por linha: o que falta em parcelas e as faturas dele, da mais nova para a mais antiga. */
export function juntarCartoes(parcelados, faturas) {
  const igual = (a, b) => a === b || a.startsWith(`${b} `) && !/\d{4}$/.test(a) || b.startsWith(`${a} `) && !/\d{4}$/.test(b), l = [];
  for (const f of [...faturas].sort((x, y) => y.mes.localeCompare(x.mes))) { let c = l.find((x) => x.codigo === f.cartao); if (!c) l.push(c = { codigo: f.cartao, nome: f.nome, faturas: [], total: 0, agora: 0, ate: null }); c.faturas.push(f); }
  for (const p of parcelados) { let c = l.find((x) => igual(x.nome, p.nome)); if (!c) l.push(c = { codigo: p.nome, nome: p.nome, faturas: [] }); Object.assign(c, { total: p.total, agora: p.agora, ate: p.ate, filtro: p.nome }); }
  return l.sort((a, b) => b.total - a.total || (b.faturas[0]?.total ?? 0) - (a.faturas[0]?.total ?? 0) || a.nome.localeCompare(b.nome));
}
/** Um mês da aba Cartões. Até o mês atual vale a fatura; dali em diante, só o que já está parcelado. */
export function mesDosCartoes({ parcelados, faturas, series, mes, atual }) {
  const futuro = mes > atual, soma = (l, f) => l.reduce((t, x) => t + (f(x) ?? 0), 0), todos = juntarCartoes(parcelados, faturas).map((c) => {
    const s = c.filtro ? series.filter((x) => x.cartao === c.filtro) : [], fatura = futuro ? null : c.faturas.find((f) => f.mes === mes) ?? null;
    // a parcela que já veio numa fatura não conta de novo como compromisso
    return { ...c, fatura, noMes: soma(s, (x) => x.meses[mes]), depois: soma(s, (x) => (x.soma ?? 0) - Object.entries(x.meses).reduce((t, [m, v]) => t + (m < mes || m === mes && (futuro || fatura) ? v : 0), 0)) };
  });
  const lista = todos.filter((c) => futuro ? c.noMes > 0 : c.fatura || mes === atual && c.depois > 0).sort((a, b) => futuro ? b.noMes - a.noMes : !!b.fatura - !!a.fatura || (b.fatura && naoPaga(b.fatura)) - (a.fatura && naoPaga(a.fatura)) || (b.fatura?.total ?? 0) - (a.fatura?.total ?? 0));
  const f = lista.map((c) => c.fatura).filter(Boolean), so = (...s) => soma(f.filter((x) => s.includes(x.situacao)), (x) => x.total);
  return { lista, futuro, total: futuro ? soma(lista, (c) => c.noMes) : soma(f, (x) => x.total), pago: so('paga'), falta: so('aberta', 'agendada'), confirmar: so('sem_confirmacao'), semValor: f.filter((x) => x.total == null).length, depois: soma(todos, (c) => c.depois) };
}
const naoPaga = (f) => f.situacao === 'aberta' || f.situacao === 'agendada';
