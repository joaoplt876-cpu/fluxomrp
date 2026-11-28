/*
 * Camada de dados do FluxoMRP.
 * - Modo Supabase (produção): login por e-mail e senha e banco PostgreSQL com RLS.
 * - Modo local (sem config): mesma interface, guardando no localStorage. Só para testes.
 */
(function () {
  'use strict';
  const cfg = window.FLUXO_CONFIG || {};
  const TABELAS = ['itens', 'estrutura', 'mps', 'recebimentos'];
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

  /* ---------------- Supabase ---------------- */
  function criarSupabase() {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const erro = (r) => { if (r.error) throw new Error(traduzir(r.error.message)); return r.data; };
    let usuario = null;

    return {
      modo: 'supabase',
      async usuarioAtual() {
        const { data } = await sb.auth.getSession();
        usuario = data.session ? data.session.user : null;
        return usuario && { id: usuario.id, email: usuario.email };
      },
      async entrar(email, senha) {
        const r = erro(await sb.auth.signInWithPassword({ email, password: senha }));
        usuario = r.user; return { id: usuario.id, email: usuario.email };
      },
      async criarConta(email, senha) {
        const r = erro(await sb.auth.signUp({ email, password: senha }));
        if (!r.session) throw new Error('Conta criada. Confirme o e-mail recebido e depois entre.');
        usuario = r.user; return { id: usuario.id, email: usuario.email };
      },
      async sair() { await sb.auth.signOut(); usuario = null; },

      async carregarTudo() {
        const [itens, estrutura, mps, recebimentos, config] = await Promise.all([
          sb.from('itens').select('*').order('created_at'),
          sb.from('estrutura').select('*'),
          sb.from('mps').select('*'),
          sb.from('recebimentos').select('*'),
          sb.from('config').select('*').maybeSingle(),
        ]);
        return {
          itens: erro(itens).map(numerosItem), estrutura: erro(estrutura).map(numeros),
          mps: erro(mps).map(numeros), recebimentos: erro(recebimentos).map(numeros),
          config: erro(config) || { horizonte: 8, empresa: '' },
        };
      },
      async inserir(tabela, linha) { erro(await sb.from(tabela).insert(limpar(linha))); },
      async atualizar(tabela, id, linha) { erro(await sb.from(tabela).update(limpar(linha)).eq('id', id)); },
      async excluir(tabela, id) { erro(await sb.from(tabela).delete().eq('id', id)); },
      async excluirOnde(tabela, campo, valor) { erro(await sb.from(tabela).delete().eq(campo, valor)); },
      async salvarConfig(c) {
        erro(await sb.from('config').upsert({ user_id: usuario.id, horizonte: c.horizonte, empresa: c.empresa || null }));
      },
      async substituirTudo(dados) {
        // apagar os itens apaga BOM, MPS e recebimentos (on delete cascade)
        erro(await sb.from('itens').delete().eq('user_id', usuario.id));
        if (dados.itens.length) erro(await sb.from('itens').insert(dados.itens.map(limpar)));
        if (dados.estrutura.length) erro(await sb.from('estrutura').insert(dados.estrutura.map(limpar)));
        if (dados.mps.length) erro(await sb.from('mps').insert(dados.mps.map(limpar)));
        if (dados.recebimentos.length) erro(await sb.from('recebimentos').insert(dados.recebimentos.map(limpar)));
        await this.salvarConfig(dados.config);
      },
    };
  }

  /* ---------------- Local (localStorage) ---------------- */
  function criarLocal() {
    const CHAVE_USUARIOS = 'fluxomrp_usuarios', CHAVE_SESSAO = 'fluxomrp_sessao';
    const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
    const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    let usuario = ler(CHAVE_SESSAO, null);
    const chaveDados = () => 'fluxomrp_dados_' + usuario.id;
    const dados = () => ler(chaveDados(), { itens: [], estrutura: [], mps: [], recebimentos: [], config: { horizonte: 8, empresa: '' } });
    const salvar = (d) => gravar(chaveDados(), d);
    async function hash(s) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    // Simula as regras do banco: código único, chaves estrangeiras com cascata.
    function cascata(d, antigo, novo) {
      for (const t of ['mps', 'recebimentos']) for (const r of d[t]) if (r.item === antigo) r.item = novo;
      for (const r of d.estrutura) { if (r.pai === antigo) r.pai = novo; if (r.filho === antigo) r.filho = novo; }
    }
    function validar(d, tabela, linha, id) {
      if (tabela === 'itens' && d.itens.some(i => i.codigo === linha.codigo && i.id !== id))
        throw new Error('Já existe um item com o código ' + linha.codigo + '.');
      if (tabela === 'estrutura' && d.estrutura.some(b => b.pai === linha.pai && b.filho === linha.filho && b.id !== id))
        throw new Error('Essa relação pai → filho já existe.');
      if (tabela === 'mps' && d.mps.some(m => m.item === linha.item && m.semana === linha.semana && m.id !== id))
        throw new Error('Já existe demanda desse item nessa semana.');
    }
    return {
      modo: 'local',
      async usuarioAtual() { return usuario; },
      async entrar(email, senha) {
        const u = ler(CHAVE_USUARIOS, {})[email.toLowerCase()];
        if (!u || u.senha !== await hash(senha)) throw new Error('E-mail ou senha incorretos.');
        usuario = { id: u.id, email: email.toLowerCase() }; gravar(CHAVE_SESSAO, usuario); return usuario;
      },
      async criarConta(email, senha) {
        const us = ler(CHAVE_USUARIOS, {}); const e = email.toLowerCase();
        if (us[e]) throw new Error('Esse e-mail já tem conta.');
        if (senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
        us[e] = { id: uid(), senha: await hash(senha) }; gravar(CHAVE_USUARIOS, us);
        usuario = { id: us[e].id, email: e }; gravar(CHAVE_SESSAO, usuario); return usuario;
      },
      async sair() { usuario = null; localStorage.removeItem(CHAVE_SESSAO); },
      async carregarTudo() { return dados(); },
      async inserir(t, linha) { const d = dados(); validar(d, t, linha); d[t].push({ ...linha, id: uid() }); salvar(d); },
      async atualizar(t, id, linha) {
        const d = dados(); validar(d, t, linha, id);
        const r = d[t].find(x => x.id === id);
        if (t === 'itens' && r.codigo !== linha.codigo) cascata(d, r.codigo, linha.codigo);
        Object.assign(r, linha); salvar(d);
      },
      async excluir(t, id) {
        const d = dados(); const r = d[t].find(x => x.id === id);
        d[t] = d[t].filter(x => x.id !== id);
        if (t === 'itens' && r) {
          d.estrutura = d.estrutura.filter(b => b.pai !== r.codigo && b.filho !== r.codigo);
          d.mps = d.mps.filter(m => m.item !== r.codigo);
          d.recebimentos = d.recebimentos.filter(m => m.item !== r.codigo);
        }
        salvar(d);
      },
      async excluirOnde(t, campo, valor) { const d = dados(); d[t] = d[t].filter(x => x[campo] !== valor); salvar(d); },
      async salvarConfig(c) { const d = dados(); d.config = { ...d.config, ...c }; salvar(d); },
      async substituirTudo(novo) {
        const d = { config: novo.config };
        for (const t of TABELAS) d[t] = novo[t].map(r => ({ ...r, id: uid() }));
        salvar(d);
      },
    };
  }

  function limpar(l) { const c = { ...l }; delete c.id; delete c.user_id; delete c.created_at; return c; }
  function numeros(r) { return { ...r, qtd: Number(r.qtd), semana: r.semana == null ? r.semana : Number(r.semana) }; }
  function numerosItem(r) { return { ...r, ei: Number(r.ei), lt: Number(r.lt), es: Number(r.es), lote: r.lote == null ? null : Number(r.lote) }; }
  function traduzir(m) {
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/already registered/i.test(m)) return 'Esse e-mail já tem conta.';
    if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/duplicate key.*itens/i.test(m)) return 'Já existe um item com esse código.';
    if (/duplicate key.*estrutura/i.test(m)) return 'Essa relação pai → filho já existe.';
    if (/duplicate key.*mps/i.test(m)) return 'Já existe demanda desse item nessa semana.';
    if (/estrutura_check|pai <> filho/i.test(m)) return 'Um item não pode ser filho dele mesmo.';
    return m;
  }

  window.DB = (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase) ? criarSupabase() : criarLocal();
})();
