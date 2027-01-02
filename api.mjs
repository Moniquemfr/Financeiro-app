export class SemSessao extends Error {}
/** Aceita o código ou o link inteiro do e-mail, mesmo embrulhado pela proteção do Outlook. */
export function lerAcesso(texto) {
  let t = texto.trim().replace(/^<|>$/g, '');
  for (let i = 0; i < 3 && /^https?:/i.test(t); i++) {
    let u; try { u = new URL(t); } catch { return null; }
    const h = u.searchParams.get('token_hash') || u.searchParams.get('token'); if (h) return { type: 'email', token_hash: h };
    t = u.searchParams.get('url') || '';
  }
  t = t.replace(/[\s-]/g, ''); return /^\d{6,10}$/.test(t) ? { token: t } : null;
}
export function criarApi({ config, fetchImpl = (...a) => fetch(...a), guarda = localStorage }) {
  const K = 'financeiro.sessao'; let s = null, renovando = null;
  try { s = JSON.parse(guarda.getItem(K)); } catch { s = null; }
  const salvar = (n) => { s = n && { access_token: n.access_token, refresh_token: n.refresh_token, ate: Date.now() + (n.expires_in ?? 3600) * 1000 }; try { s ? guarda.setItem(K, JSON.stringify(s)) : guarda.removeItem(K); } catch { /* sem armazenamento: vale até fechar */ } };
  const post = (c, corpo, token) => fetchImpl(config.url + c, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(corpo), cache: 'no-store' });
  async function token(forcar) {
    if (!s) throw new SemSessao('Entre para continuar.');
    if (!forcar && s.ate - Date.now() > 60000) return s.access_token;
    renovando ??= (async () => {
      const r = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token });
      if (r.status >= 400 && r.status < 500 && r.status !== 429) { salvar(null); throw new SemSessao('Entre de novo para continuar.'); }
      if (!r.ok) throw Error('Sem conexão com a base agora.');
      salvar(await r.json());
    })().finally(() => { renovando = null; });
    await renovando; return s.access_token;
  }
  async function rpc(nome, corpo = {}) {
    let r = await post('/rest/v1/rpc/' + nome, corpo, await token());
    if (r.status === 401) r = await post('/rest/v1/rpc/' + nome, corpo, await token(true));
    if (!r.ok) throw Error((await r.json().catch(() => ({}))).message || 'A base não respondeu.');
    return r.status === 204 ? null : r.json();
  }
  async function aviso(corpo) {
    const chama = async (f) => post('/functions/v1/aviso', corpo, await token(f));
    let r = await chama(); if (r.status === 401) r = await chama(true);
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Error('Não consegui ligar os avisos agora. Tente de novo.'); return j;
  }
  return {
    aviso,
    entrou: () => !!s,
    async pedirCodigo(email) { const r = await post('/auth/v1/otp', { email, create_user: false }); if (!r.ok) throw Error(r.status === 429 ? 'Muitos pedidos seguidos. Espere um pouco e tente de novo.' : 'Não consegui enviar o código. Confira o e-mail.'); },
    async confirmar(email, texto) { const a = lerAcesso(texto); if (!a) throw Error('Não reconheci. Cole o código ou o link inteiro do e-mail.'); const r = await post('/auth/v1/verify', a.token_hash ? a : { type: 'email', email, token: a.token }); if (!r.ok) throw Error('Código ou link vencido, ou já usado. Peça outro.'); salvar(await r.json()); },
    async sair() { const t = s?.access_token; salvar(null); if (t) await post('/auth/v1/logout?scope=local', {}, t).catch(() => {}); },
    espacos: () => rpc('financeiro_espacos'), dividas: (w) => rpc('app_dividas', { p_workspace: w }), resumo: (w) => rpc('app_resumo', { p_workspace: w }), renda: (w, c) => rpc('app_renda', { p_workspace: w, p_centavos: c }), analiseFeita: (w, a, f) => rpc('app_analise_feita', { p_workspace: w, p_analise: a, p_feita: f }),
    futuro: (w) => rpc('app_futuro', { p_workspace: w }), painel: (w) => rpc('app_painel', { p_workspace: w }), mamae: (w, m) => rpc('app_mamae', { p_workspace: w, p_mes: m }),
    pagar: (w, c) => rpc('app_marcar_pago', { p_workspace: w, p_conta: c }), preencher: (w, c, centavos, vence) => rpc('app_preencher', { p_workspace: w, p_conta: c, p_centavos: centavos, p_vence: vence }),
    patrimonio: (w) => rpc('app_patrimonio', { p_workspace: w }), patrimonioValor: (w, t, i, c) => rpc('app_patrimonio_valor', { p_workspace: w, p_tipo: t, p_id: i, p_centavos: c }),
    mes: (w, m) => rpc('app_mes', { p_workspace: w, p_mes: m }),
    faturas: (w) => rpc('app_faturas', { p_workspace: w }), fatura: (w, f) => rpc('app_fatura', { p_workspace: w, p_fatura: f }),
    naoPaga: (w, c) => rpc('app_nao_paga', { p_workspace: w, p_conta: c }),
    desfazer: (w, c) => rpc('app_desfazer_pago', { p_workspace: w, p_conta: c }),
  };
}
