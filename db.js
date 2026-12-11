/*
 * Camada de dados do FluxoMRP.
 * Sem login: os dados ficam no localStorage do navegador, num espaço de trabalho único.
 * As regras do banco (código único, chaves estrangeiras com cascata) são simuladas aqui.
 */
(function () {
  'use strict';
  const TABELAS = ['itens', 'estrutura', 'mps', 'recebimentos'];
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

  /* ---------------- Local (localStorage) ---------------- */
  function criarLocal() {
    const CHAVE_DADOS = 'fluxomrp_dados';
    const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
    const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    const dados = () => ler(CHAVE_DADOS, { itens: [], estrutura: [], mps: [], recebimentos: [], config: { horizonte: 8, empresa: '' } });
    const salvar = (d) => gravar(CHAVE_DADOS, d);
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

  window.DB = criarLocal();
})();
