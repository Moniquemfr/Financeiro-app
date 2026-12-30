export class SemSessao extends Error {}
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
    return r.json();
  }
  return {
    entrou: () => !!s,
    async pedirCodigo(email) { const r = await post('/auth/v1/otp', { email, create_user: false }); if (!r.ok) throw Error(r.status === 429 ? 'Muitos pedidos seguidos. Espere um pouco e tente de novo.' : 'Não consegui enviar o código. Confira o e-mail.'); },
    async confirmar(email, codigo) { const r = await post('/auth/v1/verify', { type: 'email', email, token: codigo }); if (!r.ok) throw Error('Código errado ou vencido.'); salvar(await r.json()); },
    async sair() { const t = s?.access_token; salvar(null); if (t) await post('/auth/v1/logout?scope=local', {}, t).catch(() => {}); },
    espacos: () => rpc('financeiro_espacos'), painel: (w) => rpc('app_painel', { p_workspace: w }),
    pagar: (w, c) => rpc('app_marcar_pago', { p_workspace: w, p_conta: c }), desfazer: (w, c) => rpc('app_desfazer_pago', { p_workspace: w, p_conta: c }),
  };
}
