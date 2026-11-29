/* FluxoMRP · interface (telas, cadastros e saídas). O cálculo fica em mrp.js. */
(function () {
  'use strict';
  const NOME = 'FluxoMRP';
  const GUIA = 'docs/FluxoMRP_guia_do_usuario.pdf';
  const $app = document.getElementById('app');
  const S = { usuario: null, dados: null, resultado: null, erroMRP: null, itemMRP: '__todos', filtroOrdens: 'todas', edicao: null };
  const LINHAS = [
    ['NB', 'Necessidade bruta'], ['RP', 'Recebimentos programados'], ['EP', 'Estoque projetado (final)'],
    ['NL', 'Necessidade líquida'], ['ROP', 'Recebimento de ordem planejada'], ['LOP', 'Liberação de ordem planejada'],
  ];
  const TIPOS = ['produto final', 'subconjunto', 'componente'];

  /* ---------- utilidades ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 }));
  const cel = (n) => (Number(n) === 0 ? '<span class="zero">–</span>' : fmt(n));
  const horizonte = () => Number(S.dados?.config?.horizonte) || 8;
  const itemPor = (c) => S.dados.itens.find(i => i.codigo === c);
  function toast(msg, tipo = 'ok') {
    const t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast ' + tipo;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast oculto'), 3500);
  }
  function confirmar(titulo, texto, rotuloOk = 'Confirmar') {
    return new Promise((ok) => {
      const m = document.getElementById('modal');
      m.innerHTML = `<div class="modal-caixa"><h3>${esc(titulo)}</h3><p>${esc(texto)}</p>
        <div class="acoes"><button class="btn sec" data-r="0">Cancelar</button><button class="btn perigo" data-r="1">${esc(rotuloOk)}</button></div></div>`;
      m.className = 'modal';
      m.onclick = (e) => { const r = e.target.dataset.r; if (r != null || e.target === m) { m.className = 'modal oculto'; ok(r === '1'); } };
    });
  }
  async function executar(fn, sucesso) {
    try { await fn(); if (sucesso) toast(sucesso); await recarregar(); }
    catch (e) { toast(e.message || String(e), 'erro'); }
  }
  async function recarregar() { S.dados = await DB.carregarTudo(); calcular(); render(); }
  function entradaMRP() {
    const d = S.dados;
    return {
      horizonte: horizonte(), itens: d.itens,
      bom: d.estrutura.map(b => ({ pai: b.pai, filho: b.filho, qtd: b.qtd })),
      mps: d.mps, rp: d.recebimentos,
    };
  }
  function calcular() {
    try { S.resultado = MRP.calcularMRP(entradaMRP()); S.erroMRP = null; }
    catch (e) { S.resultado = null; S.erroMRP = e.message; }
  }
  function baixar(nome, texto, mime = 'text/csv;charset=utf-8') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + texto], { type: mime }));
    a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const csv = (linhas) => linhas.map(l => l.map(v => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(';')).join('\r\n');

  /* ---------- rotas ---------- */
  const rota = () => (location.hash.replace(/^#\/?/, '') || 'inicio');
  window.addEventListener('hashchange', render);
  function ir(r) { location.hash = '#/' + r; }

  function render() {
    const r = rota();
    if (!S.usuario) {
      $app.innerHTML = r === 'entrar' || r === 'criar' ? telaLogin(r === 'criar') : telaInicio();
      return;
    }
    if (r === 'inicio' || r === 'entrar' || r === 'criar') { ir('painel'); return; }
    const telas = { painel: telaPainel, itens: telaItens, bom: telaBOM, mps: telaMPS, rp: telaRP, mrp: telaMRP, ordens: telaOrdens, ajuda: telaAjuda };
    const f = telas[r] || telaPainel;
    $app.innerHTML = moldura(r, f());
    if (r === 'mrp') desenharGraficos();
  }

  /* ---------- tela inicial (identidade e proposta de valor) ---------- */
  function telaInicio() {
    const ic = {
      problema: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
      publico: '<path d="M3 21V9l6 4V9l6 4V5l6 4v12z"/><path d="M7 17h2M13 17h2"/>',
      faz: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v5M12 12l-6 5M12 12l6 5"/>',
    };
    return `
    <header class="topo publico"><div class="marca">${logo()}<span>Fluxo<em>MRP</em></span></div>
      <nav><a class="link-guia" href="${GUIA}" target="_blank" rel="noopener">Guia do usuário (PDF)</a><a class="btn sec" href="#/entrar">Entrar</a><a class="btn" href="#/criar">Criar conta grátis</a></nav></header>
    <main class="landing">
      <section class="hero">
        <div>
          <span class="selo-topo"><i></i>MRP · lote a lote · multinível</span>
          <h1>Do plano mestre às <em>ordens planejadas</em>, sem planilha solta.</h1>
          <p class="lead">${NOME} é um micro SaaS de MRP para pequenas e médias indústrias. Você cadastra os itens, a estrutura do produto, a demanda e os recebimentos já programados. O sistema diz o que comprar, o que produzir, quanto e em que semana liberar cada ordem.</p>
          <div class="acoes"><a class="btn grande" href="#/criar">Começar agora</a><a class="btn sec grande" href="#/entrar">Já tenho conta</a></div>
          <p class="pequeno guia-hero">Primeira vez com MRP? Leia o <a href="${GUIA}" target="_blank" rel="noopener">guia do usuário ilustrado (PDF, 16 páginas)</a>.</p>
          <p class="formula-hero"><i>NL</i>(<i>t</i>) <span class="op">=</span> máx(0 ; <i>ES</i> <span class="op">−</span> <i>Disp</i>(<i>t</i>)) &nbsp;·&nbsp; <i>LOP</i>(<i>t</i> <span class="op">−</span> <i>LT</i>) <span class="op">=</span> <i>ROP</i>(<i>t</i>)</p>
        </div>
        <div class="palco">${ilustracao()}</div>
      </section>
      <section class="numeros">
        <div><b>3+</b><span>níveis de estrutura (BOM)</span></div>
        <div><b>6</b><span>linhas no registro MRP</span></div>
        <div><b>4</b><span>políticas de lote</span></div>
        <div><b>1</b><span>clique para o plano completo</span></div>
      </section>
      <section class="tres">
        <div class="cartao"><div class="icone"><svg viewBox="0 0 24 24">${ic.problema}</svg></div><h3>O problema</h3><p class="pequeno">Ora falta um componente na linha de montagem, ora sobra material parado no almoxarifado. O planejamento em planilhas soltas não liga a demanda dos produtos às compras de componentes.</p></div>
        <div class="cartao"><div class="icone"><svg viewBox="0 0 24 24">${ic.publico}</svg></div><h3>Para quem</h3><p class="pequeno">Pequenas e médias indústrias que fabricam ou montam produtos com vários níveis de componentes e que ainda planejam materiais à mão.</p></div>
        <div class="cartao"><div class="icone"><svg viewBox="0 0 24 24">${ic.faz}</svg></div><h3>O que faz</h3><p class="pequeno">Explode a demanda pela estrutura do produto, desconta estoques e recebimentos, respeita o estoque de segurança e defasa cada ordem pelo lead time. Avisa quando uma ordem já deveria ter sido liberada.</p></div>
      </section>
      <section class="passos">
        <h2>Como funciona</h2>
        <div class="fluxo">
          <div><b>Itens</b><span>Origem, estoque inicial, lead time, estoque de segurança e política de lote.</span></div>
          <div><b>Estrutura (BOM)</b><span>Quanto de cada filho vai em uma unidade do pai, em quantos níveis forem necessários.</span></div>
          <div><b>MPS e recebimentos</b><span>A demanda do produto final semana a semana e as ordens já emitidas.</span></div>
          <div><b>Rodar MRP</b><span>Registro de seis linhas por item, lista de ordens e alertas de atraso.</span></div>
        </div>
      </section>
    </main>
    <footer class="rodape">${NOME} · Trabalho da disciplina PRO3402 Gestão de Sistemas de Produção I · UFRN</footer>`;
  }

  /* Ilustração animada: a liberação do produto final desce pela BOM e vira ordens no tempo. */
  function ilustracao() {
    const no = (x, y, t, cls, d) => `<g class="no-i ${cls} ${d}"><rect x="${x - 40}" y="${y - 13}" width="80" height="26" rx="7"/><text x="${x}" y="${y + 4}" text-anchor="middle">${t}</text></g>`;
    const semanas = [1, 2, 3, 4, 5, 6, 7, 8].map((s, i) => `<text class="sem" x="${84 + i * 34}" y="356" text-anchor="middle">S${s}</text>`).join('');
    const ordem = (y, x, w, cls, o, rot) => `<text class="rotulo" x="16" y="${y + 9}">${rot}</text><rect class="ordem ${cls} ${o}" x="${x}" y="${y}" width="${w}" height="12" rx="4"/>`;
    return `<svg class="ilu" viewBox="0 0 360 370" role="img" aria-label="Ilustração: estrutura do produto explodindo em ordens planejadas por semana">
      <defs><linearGradient id="gradVerdeH" x1="0" x2="1"><stop offset="0" stop-color="#6fdc9f"/><stop offset="1" stop-color="#1f7a4d"/></linearGradient></defs>
      <path class="aresta" d="M180 44 V70 H90 V92 M180 70 H270 V92 M90 118 V140 H50 V160 M90 140 H130 V160 M270 118 V160"/>
      <path class="pulso" d="M180 44 V70 H90 V92 M90 118 V140 H50 V160"/>
      <path class="pulso p2" d="M180 44 V70 H270 V92 M270 118 V160"/>
      <path class="pulso p3" d="M90 118 V140 H130 V160"/>
      ${no(180, 31, 'TRA-000', 'raiz', '')}
      ${no(90, 105, 'MIN-400', '', 'd1')}${no(270, 105, 'CAP-500', '', 'd1')}
      ${no(50, 173, 'MIN-410', '', 'd2')}${no(130, 173, 'MIN-420', 'comp', 'd2')}${no(270, 173, 'CAP-510', 'comp', 'd3')}
      <text class="rotulo" x="16" y="222">ORDENS PLANEJADAS</text>
      <line class="eixo-t" x1="66" y1="340" x2="344" y2="340"/>
      ${ordem(236, 101, 34, 'fin', '', 'TRA')}
      ${ordem(258, 67, 68, 'prod', 'o2', 'MIN')}
      ${ordem(280, 67, 34, 'prod', 'o3', 'CAP')}
      ${ordem(302, 67, 102, 'comp', 'o4', 'BOT')}
      ${ordem(324, 67, 68, 'comp', 'o5', 'TEC')}
      <line class="agora" x1="67" y1="230" x2="67" y2="342"/>
      ${semanas}
    </svg>`;
  }

  function telaLogin(criar) {
    return `
    <header class="topo publico"><a class="marca" href="#/inicio">${logo()}<span>Fluxo<em>MRP</em></span></a></header>
    <main class="login">
      <div class="login-lado">
        <span class="selo-topo"><i></i>Planejamento de materiais</span>
        <h2>Cada número do plano, com a conta que o gerou.</h2>
        <p>Clique em qualquer célula do registro MRP para ver a fórmula aplicada, com os valores daquela semana. Dúvidas? Veja o <a href="${GUIA}" target="_blank" rel="noopener">guia do usuário (PDF)</a>.</p>
        <div class="palco">${ilustracao()}</div>
      </div>
      <form class="cartao" id="form-login">
        <h2>${criar ? 'Criar conta' : 'Entrar'}</h2>
        <label>E-mail<input type="email" name="email" required autocomplete="username"></label>
        <label>Senha<input type="password" name="senha" required minlength="6" autocomplete="${criar ? 'new-password' : 'current-password'}"></label>
        <button class="btn grande" type="submit">${criar ? 'Criar conta e entrar' : 'Entrar'}</button>
        <p class="pequeno">${criar ? 'Já tem conta? <a href="#/entrar">Entrar</a>' : 'Ainda não tem conta? <a href="#/criar">Criar conta</a>'}</p>
        ${DB.modo === 'local' ? '<p class="aviso">Modo local de teste: os dados ficam só neste navegador.</p>' : ''}
      </form>
    </main>`;
  }

  /* ---------- moldura do app ---------- */
  function moldura(r, conteudo) {
    const menu = [['painel', 'Painel'], ['itens', 'Itens'], ['bom', 'Estrutura (BOM)'], ['mps', 'MPS'], ['rp', 'Recebimentos'], ['mrp', 'Rodar MRP'], ['ordens', 'Ordens'], ['ajuda', 'Como usar']];
    const nAtraso = S.resultado ? new Set(S.resultado.atrasos.map(a => a.item)).size : 0;
    return `
    <header class="topo"><a class="marca" href="#/painel">${logo()}<span>Fluxo<em>MRP</em></span></a>
      <div class="usuario"><span class="empresa">${esc(S.dados.config.empresa || '')}</span><span class="email">${esc(S.usuario.email)}</span>
      <button class="btn sec peq" data-acao="sair">Sair</button></div></header>
    <nav class="menu">${menu.map(([k, t]) => `<a href="#/${k}" class="${k === r ? 'ativo' : ''}">${t}${k === 'mrp' && nAtraso ? ` <span class="selo">${nAtraso}</span>` : ''}</a>`).join('')}<a href="${GUIA}" target="_blank" rel="noopener" class="menu-guia">Guia (PDF) ↗</a></nav>
    <main class="conteudo">${conteudo}</main>`;
  }
  const logo = () => `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="gradVerde" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fdc9f"/><stop offset="1" stop-color="#1f7a4d"/></linearGradient></defs><path class="l" d="M16 9v4M16 13H7v1M16 13h9v1M7 20v2h9v2M25 20v2h-9"/><rect class="n n0" x="12.5" y="2.5" width="7" height="7" rx="2"/><rect class="n" x="3.5" y="14" width="7" height="6" rx="2"/><rect class="n" x="21.5" y="14" width="7" height="6" rx="2"/><rect class="n" x="12.5" y="24" width="7" height="6" rx="2"/></svg>`;

  /* ---------- painel ---------- */
  function telaPainel() {
    const d = S.dados, r = S.resultado;
    const compras = r ? r.ordens.filter(o => o.tipo === 'Compra').length : 0;
    const prod = r ? r.ordens.filter(o => o.tipo === 'Produção').length : 0;
    const niveis = r && d.itens.length ? Math.max(...Object.values(r.nivel)) + 1 : 0;
    const etapas = [
      [d.itens.length > 0, 'Cadastrar os itens', 'itens'],
      [d.estrutura.length > 0, 'Montar a estrutura (BOM)', 'bom'],
      [d.mps.length > 0, 'Informar o MPS do produto final', 'mps'],
      [d.recebimentos.length > 0, 'Registrar recebimentos programados (se houver)', 'rp'],
      [r && r.ordens.length > 0, 'Rodar o MRP e conferir as ordens', 'mrp'],
    ];
    return `
    <h1>Painel</h1>
    ${S.erroMRP ? `<div class="alerta erro">${esc(S.erroMRP)}</div>` : ''}
    <div class="kpis">
      ${kpi('Itens cadastrados', d.itens.length)}${kpi('Níveis na BOM', niveis)}
      ${kpi('Ordens de produção', prod)}${kpi('Ordens de compra', compras)}
      ${kpi('Itens com ordem em atraso', r ? new Set(r.atrasos.map(a => a.item)).size : 0, r && r.atrasos.length ? 'ruim' : 'bom')}
    </div>
    ${r && r.atrasos.length ? `<div class="alerta erro"><b>Plano inviável com os parâmetros atuais.</b> ${r.atrasos.length} ordem(ns) precisariam ser liberadas antes da semana 1. <a href="#/mrp">Ver os registros</a></div>` : ''}
    <div class="grade2">
      <section class="cartao"><h2>Primeiros passos</h2><ol class="etapas">
        ${etapas.map(([f, t, k]) => `<li class="${f ? 'feito' : ''}"><a href="#/${k}">${t}</a></li>`).join('')}</ol>
        <p class="pequeno">Dúvidas sobre os cálculos? Veja <a href="#/ajuda">Como usar</a>.</p></section>
      <section class="cartao"><h2>Configuração</h2>
        <form id="form-config" class="linha-form">
          <label>Nome da empresa<input name="empresa" value="${esc(d.config.empresa || '')}" placeholder="Ex.: BetaTech Industrial"></label>
          <label>Horizonte (semanas)<input name="horizonte" type="number" min="1" max="52" value="${horizonte()}" required></label>
          <button class="btn" type="submit">Salvar</button>
        </form></section>
    </div>
    <section class="cartao"><h2>Carregar exemplo</h2>
      <p class="pequeno">Substitui todos os dados desta conta pelo exemplo do traje do Doutor Destino (15 itens, plano viável).</p>
      <div class="exemplos">
        <button class="btn sec" data-acao="exemplo" data-ex="betatech">BetaTech · Traje Doutor Destino</button>
        <button class="btn sec perigo-txt" data-acao="limpar">Apagar todos os dados</button>
      </div></section>`;
  }
  const kpi = (t, v, c = '') => `<div class="kpi ${c}"><span>${t}</span><b>${fmt(v)}</b></div>`;

  /* ---------- itens ---------- */
  function telaItens() {
    const e = S.edicao?.t === 'itens' ? S.dados.itens.find(i => i.id === S.edicao.id) : null;
    const v = e || { codigo: '', nome: '', tipo: 'componente', origem: 'comprado', ei: 0, lt: 1, es: 0, politica: 'L4L', lote: '' };
    const opt = (lista, sel) => lista.map(([k, t]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${t}</option>`).join('');
    const niv = S.resultado?.nivel || {};
    return `
    <h1>Itens</h1>
    <form id="form-item" class="cartao form-grade">
      <h2>${e ? 'Editar item ' + esc(e.codigo) : 'Novo item'}</h2>
      <label>Código<input name="codigo" required value="${esc(v.codigo)}" placeholder="TRA-000"></label>
      <label class="largo">Nome<input name="nome" required value="${esc(v.nome)}"></label>
      <label>Tipo<select name="tipo">${opt(TIPOS.map(t => [t, t[0].toUpperCase() + t.slice(1)]), v.tipo)}</select></label>
      <label>Origem<select name="origem">${opt([['fabricado', 'Fabricado'], ['comprado', 'Comprado']], v.origem)}</select></label>
      <label>Estoque inicial<input name="ei" type="number" min="0" step="any" required value="${v.ei}"></label>
      <label>Lead time (semanas)<input name="lt" type="number" min="0" step="1" required value="${v.lt}"></label>
      <label>Estoque de segurança<input name="es" type="number" min="0" step="any" required value="${v.es}"></label>
      <label>Política de lote<select name="politica" id="sel-politica">${opt(Object.entries(MRP.POLITICAS), v.politica)}</select></label>
      <label id="campo-lote" class="${v.politica === 'L4L' ? 'oculto' : ''}">Tamanho do lote<input name="lote" type="number" min="0" step="any" value="${v.lote ?? ''}"></label>
      <div class="acoes largo"><button class="btn" type="submit">${e ? 'Salvar alterações' : 'Incluir item'}</button>
        ${e ? '<button class="btn sec" type="button" data-acao="cancelar">Cancelar</button>' : ''}</div>
    </form>
    <div class="tabela-rol"><table class="tabela">
      <thead><tr><th>Código</th><th>Nome</th><th>Tipo</th><th>Origem</th><th>Nível</th><th class="num">EI</th><th class="num">LT</th><th class="num">ES</th><th>Lote</th><th></th></tr></thead>
      <tbody>${S.dados.itens.length ? [...S.dados.itens].sort((a, b) => (niv[a.codigo] ?? 0) - (niv[b.codigo] ?? 0) || a.codigo.localeCompare(b.codigo)).map(i => `
        <tr><td><b>${esc(i.codigo)}</b></td><td>${esc(i.nome)}</td><td>${esc(i.tipo)}</td><td>${esc(i.origem)}</td><td>${niv[i.codigo] ?? '–'}</td>
        <td class="num">${fmt(i.ei)}</td><td class="num">${fmt(i.lt)}</td><td class="num">${fmt(i.es)}</td>
        <td>${i.politica === 'L4L' ? 'L4L' : esc(MRP.POLITICAS[i.politica]) + ' ' + fmt(i.lote)}</td>
        <td class="acoes-linha"><button class="btn sec peq" data-acao="editar" data-t="itens" data-id="${i.id}">Editar</button>
        <button class="btn sec peq perigo-txt" data-acao="excluir" data-t="itens" data-id="${i.id}">Excluir</button></td></tr>`).join('')
        : '<tr><td colspan="10" class="vazio">Nenhum item. Cadastre acima ou carregue um exemplo no Painel.</td></tr>'}</tbody></table></div>`;
  }

  /* ---------- estrutura (BOM) ---------- */
  function telaBOM() {
    const d = S.dados, niv = S.resultado?.nivel || {};
    const e = S.edicao?.t === 'estrutura' ? d.estrutura.find(b => b.id === S.edicao.id) : null;
    const opts = (sel) => d.itens.map(i => `<option value="${esc(i.codigo)}" ${i.codigo === sel ? 'selected' : ''}>${esc(i.codigo)} · ${esc(i.nome)}</option>`).join('');
    const filhos = new Set(d.estrutura.map(b => b.filho));
    const raizes = d.itens.filter(i => !filhos.has(i.codigo) && d.estrutura.some(b => b.pai === i.codigo));
    const nome = (c) => itemPor(c)?.nome || c;
    const linhas = [...d.estrutura].sort((a, b) => (niv[a.filho] ?? 0) - (niv[b.filho] ?? 0) || a.pai.localeCompare(b.pai) || a.filho.localeCompare(b.filho));
    return `
    <h1>Estrutura do produto (BOM)</h1>
    ${S.erroMRP ? `<div class="alerta erro">${esc(S.erroMRP)}</div>` : ''}
    <form id="form-bom" class="cartao linha-form">
      <h2 class="largo">${e ? 'Editar relação' : 'Nova relação pai → filho'}</h2>
      <label>Item pai<select name="pai" required>${opts(e?.pai)}</select></label>
      <label>Item filho<select name="filho" required>${opts(e?.filho)}</select></label>
      <label>Qtd. por unidade do pai<input name="qtd" type="number" min="0" step="any" required value="${e?.qtd ?? 1}"></label>
      <button class="btn" type="submit">${e ? 'Salvar' : 'Incluir'}</button>
      ${e ? '<button class="btn sec" type="button" data-acao="cancelar">Cancelar</button>' : ''}
    </form>
    <div class="grade2">
      <section class="cartao"><h2>Árvore</h2>
        ${raizes.length ? raizes.map(rz => `<ul class="arvore">${noArvore(MRP.arvore(rz.codigo, d.itens, d.estrutura), niv)}</ul>`).join('') : '<p class="vazio">Cadastre relações para ver a árvore.</p>'}
      </section>
      <section class="cartao"><h2>Tabela</h2><div class="tabela-rol"><table class="tabela">
        <thead><tr><th>Código</th><th>Descrição</th><th>Nível</th><th>Tipo</th><th>Item pai</th><th class="num">Qtd/pai</th><th></th></tr></thead>
        <tbody>${linhas.length ? linhas.map(b => { const f = itemPor(b.filho) || {}; return `
          <tr><td><b>${esc(b.filho)}</b></td><td>${esc(nome(b.filho))}</td><td>${niv[b.filho] ?? '–'}</td><td>${esc(f.origem || '')}</td>
          <td>${esc(b.pai)}</td><td class="num">${fmt(b.qtd)}</td>
          <td class="acoes-linha"><button class="btn sec peq" data-acao="editar" data-t="estrutura" data-id="${b.id}">Editar</button>
          <button class="btn sec peq perigo-txt" data-acao="excluir" data-t="estrutura" data-id="${b.id}">Excluir</button></td></tr>`; }).join('')
          : '<tr><td colspan="7" class="vazio">Nenhuma relação cadastrada.</td></tr>'}</tbody></table></div>
        <p class="pequeno">Nível = codificação de nível mais baixo (low-level code). Um item usado por dois pais fica no nível mais baixo em que aparece e soma as necessidades dos dois.</p>
      </section>
    </div>`;
  }
  function noArvore(n, niv) {
    const i = n.item;
    return `<li><span class="no ${i.origem === 'comprado' ? 'comprado' : 'fabricado'}"><b>${esc(i.codigo)}</b> ${esc(i.nome)} <em>×${fmt(n.qtd)}</em>
      <small>nível ${niv[i.codigo] ?? 0} · ${esc(i.origem || '')} · LT ${fmt(i.lt)}</small></span>
      ${n.filhos.length ? `<ul>${n.filhos.map(f => noArvore(f, niv)).join('')}</ul>` : ''}</li>`;
  }

  /* ---------- MPS ---------- */
  function telaMPS() {
    const H = horizonte();
    const finais = S.dados.itens.filter(i => i.tipo === 'produto final');
    const q = (c, s) => S.dados.mps.find(m => m.item === c && Number(m.semana) === s)?.qtd ?? '';
    const fora = S.dados.mps.filter(m => m.semana > H);
    return `
    <h1>MPS · demanda do produto final</h1>
    <p>O MPS é a necessidade bruta do item de nível 0: a quantidade que deve estar pronta em cada semana. Deixe em branco as semanas sem demanda.</p>
    ${fora.length ? `<div class="alerta">${fora.length} lançamento(s) estão além do horizonte de ${H} semanas e não entram no cálculo.</div>` : ''}
    ${finais.length ? `<form id="form-mps" class="cartao"><div class="tabela-rol"><table class="tabela grade-mps">
      <thead><tr><th>Produto final</th>${sem(H).map(s => `<th class="num">S${s}</th>`).join('')}<th class="num">Total</th></tr></thead>
      <tbody>${finais.map(i => `<tr><td><b>${esc(i.codigo)}</b><br><small>${esc(i.nome)}</small></td>
        ${sem(H).map(s => `<td><input type="number" min="0" step="any" name="${esc(i.codigo)}|${s}" value="${q(i.codigo, s)}" aria-label="${esc(i.codigo)} semana ${s}"></td>`).join('')}
        <td class="num"><b>${fmt(S.dados.mps.filter(m => m.item === i.codigo && m.semana <= H).reduce((a, m) => a + m.qtd, 0))}</b></td></tr>`).join('')}</tbody>
      </table></div><div class="acoes"><button class="btn" type="submit">Salvar MPS</button></div></form>`
      : '<div class="alerta">Cadastre um item do tipo "produto final" em <a href="#/itens">Itens</a>.</div>'}`;
  }
  const sem = (H) => Array.from({ length: H }, (_, k) => k + 1);

  /* ---------- recebimentos programados ---------- */
  function telaRP() {
    const d = S.dados;
    const e = S.edicao?.t === 'recebimentos' ? d.recebimentos.find(r => r.id === S.edicao.id) : null;
    return `
    <h1>Recebimentos programados</h1>
    <p>Ordens já emitidas antes do planejamento, com chegada confirmada. São entradas certas que aumentam o estoque na semana de chegada.</p>
    <form id="form-rp" class="cartao linha-form">
      <label>Item<select name="item" required>${d.itens.map(i => `<option value="${esc(i.codigo)}" ${i.codigo === e?.item ? 'selected' : ''}>${esc(i.codigo)} · ${esc(i.nome)}</option>`).join('')}</select></label>
      <label>Semana de chegada<input name="semana" type="number" min="1" step="1" required value="${e?.semana ?? 1}"></label>
      <label>Quantidade<input name="qtd" type="number" min="0" step="any" required value="${e?.qtd ?? ''}"></label>
      <button class="btn" type="submit">${e ? 'Salvar' : 'Incluir'}</button>
      ${e ? '<button class="btn sec" type="button" data-acao="cancelar">Cancelar</button>' : ''}
    </form>
    <div class="tabela-rol"><table class="tabela"><thead><tr><th>Item</th><th>Nome</th><th class="num">Semana</th><th class="num">Quantidade</th><th></th></tr></thead>
    <tbody>${d.recebimentos.length ? [...d.recebimentos].sort((a, b) => a.semana - b.semana).map(r => `
      <tr><td><b>${esc(r.item)}</b></td><td>${esc(itemPor(r.item)?.nome)}</td><td class="num">${r.semana}</td><td class="num">${fmt(r.qtd)}</td>
      <td class="acoes-linha"><button class="btn sec peq" data-acao="editar" data-t="recebimentos" data-id="${r.id}">Editar</button>
      <button class="btn sec peq perigo-txt" data-acao="excluir" data-t="recebimentos" data-id="${r.id}">Excluir</button></td></tr>`).join('')
      : '<tr><td colspan="5" class="vazio">Nenhum recebimento programado.</td></tr>'}</tbody></table></div>`;
  }

  /* ---------- rodar MRP: registros por item ---------- */
  function telaMRP() {
    if (S.erroMRP) return `<h1>Rodar MRP</h1><div class="alerta erro">${esc(S.erroMRP)}</div>`;
    const r = S.resultado;
    if (!r || !r.registros.length) return `<h1>Rodar MRP</h1><div class="alerta">Cadastre itens, BOM e MPS, ou carregue um exemplo no <a href="#/painel">Painel</a>.</div>`;
    const lista = S.itemMRP === '__todos' ? r.registros : r.registros.filter(x => x.item === S.itemMRP);
    return `
    <div class="titulo-acoes"><h1>Rodar MRP</h1>
      <div class="acoes nao-imprimir">
        <label class="inline">Horizonte <input id="mrp-h" type="number" min="1" max="52" value="${r.horizonte}"> semanas</label>
        <select id="mrp-item"><option value="__todos">Todos os itens (${r.registros.length})</option>
          ${r.registros.map(x => `<option value="${esc(x.item)}" ${x.item === S.itemMRP ? 'selected' : ''}>${esc(x.item)} · ${esc(x.nome)}</option>`).join('')}</select>
        <button class="btn sec" data-acao="csv-mrp">Exportar CSV</button>
        <button class="btn sec" data-acao="imprimir">PDF / imprimir</button>
      </div></div>
    ${r.atrasos.length ? `<div class="alerta erro"><b>Alerta: ordem em atraso.</b> ${r.atrasos.length} liberação(ões) cairiam antes da semana 1, em ${new Set(r.atrasos.map(a => a.item)).size} item(ns). O plano é inviável com os parâmetros atuais: ajuste o MPS (empurrando a demanda) ou o estoque inicial.
      <ul>${r.atrasos.map(a => `<li><b>${esc(a.item)}</b>: ${fmt(a.qtd)} un. para receber na semana ${a.semanaRecebimento} deveriam ter sido liberadas na semana ${a.semanaLiberacao}.</li>`).join('')}</ul></div>`
      : '<div class="alerta ok">Plano viável: nenhuma ordem precisa ser liberada antes da semana 1.</div>'}
    ${r.avisos.map(a => `<div class="alerta">${esc(a)}</div>`).join('')}
    <p class="pequeno nao-imprimir">Clique em qualquer número para ver como ele foi calculado.</p>
    ${lista.map(registroHTML).join('')}`;
  }
  function registroHTML(g) {
    const H = S.resultado.horizonte;
    const pol = g.politica === 'L4L' ? 'Lote a lote' : `${MRP.POLITICAS[g.politica]} ${fmt(g.lote)}`;
    const pais = S.dados.estrutura.filter(b => b.filho === g.item).map(b => `${fmt(b.qtd)} por ${esc(b.pai)}`).join(', ');
    return `<section class="cartao registro ${g.atraso ? 'com-atraso' : ''}" data-item="${esc(g.item)}">
      <div class="reg-cab"><h3>${esc(g.item)} · ${esc(g.nome)} <span class="etq ${g.origem}">${g.origem === 'comprado' ? 'comprado' : 'fabricado'}</span></h3>
      <span class="meta">Nível ${g.nivel}${pais ? ' · ' + pais : ''} · LT = ${g.lt} sem · EI = ${fmt(g.ei)} · ES = ${fmt(g.es)} · ${pol}</span></div>
      <div class="tabela-rol"><table class="tabela mrp"><thead><tr><th>Semana</th>${Array.from({ length: H + 1 }, (_, t) => `<th class="num">${t}</th>`).join('')}${g.atraso ? '<th class="num atraso">Atraso</th>' : ''}</tr></thead>
      <tbody>${LINHAS.map(([k, t]) => `<tr class="l-${k}"><th>${t}</th>${Array.from({ length: H + 1 }, (_, s) =>
        s === 0 ? `<td class="num">${k === 'EP' ? `<button class="v" data-exp="${esc(g.item)}|EP|0">${fmt(g.EP[0])}</button>` : ''}</td>`
          : `<td class="num"><button class="v" data-exp="${esc(g.item)}|${k}|${s}">${cel(g[k][s])}</button></td>`).join('')}
        ${g.atraso ? `<td class="num atraso">${k === 'LOP' ? fmt(g.atraso) : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      <div class="explica oculto"></div>
      <svg class="grafico" data-item="${esc(g.item)}" role="img" aria-label="Estoque projetado de ${esc(g.item)}"></svg>
    </section>`;
  }
  /* Memória de cálculo de uma célula: mostra a fórmula da Seção 6.2 com os números. */
  function explicar(codigo, linha, t) {
    const g = S.resultado.registros.find(x => x.item === codigo), n = (v) => (v < 0 ? `(${fmt(v)})` : fmt(v));
    if (linha === 'EP' && t === 0) return `EP(0) = estoque inicial = <b>${n(g.ei)}</b>`;
    const disp = g.EP[t - 1] + g.RP[t] - g.NB[t];
    switch (linha) {
      case 'NB': {
        const partes = [];
        const dem = S.dados.mps.filter(m => m.item === codigo && Number(m.semana) === t).reduce((a, m) => a + m.qtd, 0);
        if (dem) partes.push(`demanda do MPS na semana ${t} = ${n(dem)}`);
        for (const b of S.dados.estrutura.filter(b => b.filho === codigo)) {
          const p = S.resultado.registros.find(x => x.item === b.pai);
          if (p) partes.push(`LOP de ${esc(b.pai)} na semana ${t} (${n(p.LOP[t])}) × ${n(b.qtd)} = ${n(p.LOP[t] * b.qtd)}`);
        }
        return `NB(${t}) = ${partes.length ? partes.join(' + ') : 'sem demanda nem pai'} → <b>${n(g.NB[t])}</b>. A explosão usa a liberação do pai, na mesma semana.`;
      }
      case 'RP': return `RP(${t}) = recebimentos programados cadastrados para a semana ${t} = <b>${n(g.RP[t])}</b>`;
      case 'NL': return `Disponível(${t}) = EP(${t - 1}) + RP(${t}) − NB(${t}) = ${n(g.EP[t - 1])} + ${n(g.RP[t])} − ${n(g.NB[t])} = ${n(disp)}.<br>NL(${t}) = máx(0 ; ES − Disponível) = máx(0 ; ${n(g.es)} − ${n(disp)}) = <b>${n(g.NL[t])}</b>`;
      case 'ROP': return g.politica === 'L4L' || !g.politica
        ? `Lote a lote: ROP(${t}) = NL(${t}) = <b>${n(g.ROP[t])}</b>`
        : `${MRP.POLITICAS[g.politica]} de ${n(g.lote)}: NL(${t}) = ${n(g.NL[t])} vira ROP(${t}) = <b>${n(g.ROP[t])}</b>`;
      case 'EP': return `EP(${t}) = EP(${t - 1}) + RP(${t}) − NB(${t}) + ROP(${t}) = ${n(g.EP[t - 1])} + ${n(g.RP[t])} − ${n(g.NB[t])} + ${n(g.ROP[t])} = <b>${n(g.EP[t])}</b>`;
      case 'LOP': {
        const tr = t + g.lt;
        return tr <= S.resultado.horizonte
          ? `LOP(${t}) = ROP(${t} + LT) = ROP(${tr}) = <b>${n(g.LOP[t])}</b>: a ordem é liberada ${g.lt} semana(s) antes de precisar chegar.`
          : `LOP(${t}) = ROP(${tr}), semana fora do horizonte de ${S.resultado.horizonte} → <b>0</b>`;
      }
    }
    return '';
  }
  /* Gráfico de estoque projetado × estoque de segurança (SVG simples). */
  function desenharGraficos() {
    if (S.itemMRP === '__todos') { document.querySelectorAll('svg.grafico').forEach(s => s.remove()); return; }
    document.querySelectorAll('svg.grafico').forEach(svg => {
      const g = S.resultado.registros.find(x => x.item === svg.dataset.item); if (!g) return;
      const H = S.resultado.horizonte, W = 640, A = 200, m = { e: 44, d: 12, t: 14, b: 30 };
      const max = Math.max(1, ...g.EP, g.es, ...g.NB) * 1.1;
      const x = (t) => m.e + (t / H) * (W - m.e - m.d), y = (v) => A - m.b - (v / max) * (A - m.t - m.b);
      const bw = Math.max(4, (W - m.e - m.d) / H * 0.35);
      const ticks = [0, max / 2, max].map(v => Math.round(v));
      svg.setAttribute('viewBox', `0 0 ${W} ${A}`);
      svg.innerHTML = `
        ${ticks.map(v => `<line x1="${m.e}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${m.e - 6}" y="${y(v) + 4}" class="eixo" text-anchor="end">${v}</text>`).join('')}
        ${g.NB.map((v, t) => t && v ? `<rect x="${x(t) - bw / 2}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" class="barra"><title>NB semana ${t}: ${v}</title></rect>` : '').join('')}
        ${g.es ? `<line x1="${m.e}" x2="${W - m.d}" y1="${y(g.es)}" y2="${y(g.es)}" class="es"/><text x="${W - m.d}" y="${y(g.es) - 5}" class="eixo es-t" text-anchor="end">ES ${g.es}</text>` : ''}
        <polyline points="${g.EP.map((v, t) => `${x(t)},${y(v)}`).join(' ')}" class="linha-ep"/>
        ${g.EP.map((v, t) => `<circle cx="${x(t)}" cy="${y(v)}" r="3.5" class="ponto"><title>EP semana ${t}: ${v}</title></circle>`).join('')}
        ${g.EP.map((_, t) => `<text x="${x(t)}" y="${A - 10}" class="eixo" text-anchor="middle">${t}</text>`).join('')}
        <text x="${m.e}" y="10" class="eixo leg"><tspan class="leg-ep">● Estoque projetado</tspan>   <tspan class="leg-nb">■ Necessidade bruta</tspan></text>`;
    });
  }

  /* ---------- lista consolidada de ordens ---------- */
  function telaOrdens() {
    const r = S.resultado;
    if (!r) return `<h1>Ordens planejadas</h1><div class="alerta erro">${esc(S.erroMRP || 'Sem dados.')}</div>`;
    const f = S.filtroOrdens;
    const lista = r.ordens.filter(o => f === 'todas' || (f === 'atraso' ? o.atrasada : o.tipo === f));
    return `
    <div class="titulo-acoes"><h1>Ordens planejadas</h1><div class="acoes nao-imprimir">
      <select id="filtro-ordens">${[['todas', 'Todas'], ['Compra', 'Só compras'], ['Produção', 'Só produção'], ['atraso', 'Só em atraso']].map(([k, t]) => `<option value="${k}" ${k === f ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn sec" data-acao="csv-ordens">Exportar CSV</button><button class="btn sec" data-acao="imprimir">PDF / imprimir</button></div></div>
    <p>${lista.length} ordem(ns), em ordem de liberação. Liberar = semana em que a ordem deve ser emitida; receber = semana em que o item fica disponível.</p>
    <div class="tabela-rol"><table class="tabela"><thead><tr><th>Item</th><th>Nome</th><th>Tipo de ordem</th><th class="num">Quantidade</th><th class="num">Liberar na semana</th><th class="num">Receber na semana</th><th>Situação</th></tr></thead>
    <tbody>${lista.length ? lista.map(o => `<tr class="${o.atrasada ? 'linha-atraso' : ''}"><td><b>${esc(o.item)}</b></td><td>${esc(o.nome)}</td>
      <td><span class="etq ${o.tipo === 'Compra' ? 'comprado' : 'fabricado'}">${o.tipo}</span></td><td class="num">${fmt(o.qtd)}</td>
      <td class="num">${o.liberacao}</td><td class="num">${o.recebimento}</td><td>${o.atrasada ? '<b>Em atraso</b>' : 'OK'}</td></tr>`).join('')
      : '<tr><td colspan="7" class="vazio">Nenhuma ordem.</td></tr>'}</tbody></table></div>`;
  }

  /* ---------- ajuda / tutorial ---------- */
  function telaAjuda() {
    return `<h1>Como usar</h1>
    <section class="cartao guia-cartao"><div><h2>Guia do usuário ilustrado</h2>
      <p class="pequeno">16 páginas com o MRP explicado de forma simples, os termos, uma conta passo a passo e cada tela do sistema, usando o exemplo BetaTech · Traje Doutor Destino.</p></div>
      <div class="acoes"><a class="btn" href="${GUIA}" target="_blank" rel="noopener">Abrir o guia (PDF)</a><a class="btn sec" href="${GUIA}" download>Baixar</a></div></section>
    <section class="cartao"><h2>Passo a passo</h2><ol>
      <li>No <a href="#/painel">Painel</a>, defina o horizonte (semanas) ou carregue um exemplo para ver o sistema funcionando.</li>
      <li>Em <a href="#/itens">Itens</a>, cadastre o produto final, os subconjuntos e os componentes com estoque inicial (EI), lead time (LT), estoque de segurança (ES) e política de lote.</li>
      <li>Em <a href="#/bom">Estrutura (BOM)</a>, ligue cada filho ao pai com a quantidade por unidade do pai.</li>
      <li>Em <a href="#/mps">MPS</a>, informe a demanda do produto final em cada semana.</li>
      <li>Em <a href="#/rp">Recebimentos</a>, registre as ordens já emitidas e a semana de chegada.</li>
      <li>Em <a href="#/mrp">Rodar MRP</a>, confira o registro de cada item e clique nos números para ver a conta. A lista final está em <a href="#/ordens">Ordens</a>.</li>
    </ol></section>
    <section class="cartao"><h2>A lógica do cálculo (lote a lote)</h2>
    <pre class="formulas">Para cada item, do nível 0 ao mais baixo, e cada semana t = 1..H:
  Disponível(t) = EP(t−1) + RP(t) − NB(t)
  NL(t)         = máx(0 ; ES − Disponível(t))
  ROP(t)        = NL(t)                 (lote a lote)
  EP(t)         = Disponível(t) + ROP(t)
  LOP(t − LT)   = ROP(t)                (se t − LT &lt; 1 → alerta de ordem em atraso)
  NB_filho(t)   = Σ LOP_pai(t) × qtd_por_pai
  EP(0)         = estoque inicial</pre>
    <p><b>Outras políticas de lote.</b> Lote mínimo: ROP = máx(NL ; lote). Lote fixo e múltiplo de embalagem: ROP = NL arredondada para cima até um múltiplo do lote. A sobra fica no estoque projetado.</p>
    <p><b>Item comum a vários pais.</b> Cada item é calculado no seu nível mais baixo (low-level code), depois de todos os pais. Assim, as necessidades brutas vindas de pais diferentes são somadas antes da necessidade líquida.</p>
    <p><b>Ordem em atraso.</b> Quando a liberação cairia antes da semana 1, a ordem aparece no alerta e na coluna "Atraso", mas não é explodida para os filhos, porque está fora do horizonte. O plano é inviável: empurre a demanda para mais tarde ou aumente o estoque inicial.</p>
    </section>`;
  }

  /* ---------- eventos ---------- */
  document.addEventListener('submit', async (e) => {
    const f = e.target; e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    if (f.id === 'form-login') {
      const criar = rota() === 'criar';
      try { S.usuario = criar ? await DB.criarConta(v.email.trim(), v.senha) : await DB.entrar(v.email.trim(), v.senha); await recarregar(); ir('painel'); }
      catch (err) { toast(err.message, 'erro'); }
    } else if (f.id === 'form-config') {
      const h = Math.max(1, Math.min(52, Math.floor(Number(v.horizonte) || 8)));
      await executar(() => DB.salvarConfig({ horizonte: h, empresa: v.empresa.trim() }), 'Configuração salva.');
    } else if (f.id === 'form-item') {
      const linha = { codigo: v.codigo.trim().toUpperCase(), nome: v.nome.trim(), tipo: v.tipo, origem: v.origem,
        ei: Number(v.ei), lt: Math.floor(Number(v.lt)), es: Number(v.es), politica: v.politica,
        lote: v.politica === 'L4L' ? null : (Number(v.lote) || null) };
      if (linha.politica !== 'L4L' && !linha.lote) return toast('Informe o tamanho do lote para essa política.', 'erro');
      const ed = S.edicao?.t === 'itens' ? S.edicao.id : null;
      await executar(async () => { ed ? await DB.atualizar('itens', ed, linha) : await DB.inserir('itens', linha); S.edicao = null; },
        ed ? 'Item atualizado.' : 'Item incluído.');
    } else if (f.id === 'form-bom') {
      const linha = { pai: v.pai, filho: v.filho, qtd: Number(v.qtd) };
      if (linha.pai === linha.filho) return toast('Um item não pode ser filho dele mesmo.', 'erro');
      if (!(linha.qtd > 0)) return toast('A quantidade por pai deve ser maior que zero.', 'erro');
      const ed = S.edicao?.t === 'estrutura' ? S.edicao.id : null;
      // impede ciclos antes de gravar
      const teste = S.dados.estrutura.filter(b => b.id !== ed).concat([linha]);
      try { MRP.calcularNiveis(S.dados.itens, teste); } catch (err) { return toast(err.message, 'erro'); }
      await executar(async () => { ed ? await DB.atualizar('estrutura', ed, linha) : await DB.inserir('estrutura', linha); S.edicao = null; }, 'Estrutura salva.');
    } else if (f.id === 'form-mps') {
      await executar(async () => {
        const H = horizonte();
        for (const i of S.dados.itens.filter(i => i.tipo === 'produto final')) {
          const atuais = S.dados.mps.filter(m => m.item === i.codigo);
          for (let s = 1; s <= H; s++) {
            const q = Number(v[`${i.codigo}|${s}`]) || 0, ex = atuais.find(m => Number(m.semana) === s);
            if (ex && !q) await DB.excluir('mps', ex.id);
            else if (ex && q !== ex.qtd) await DB.atualizar('mps', ex.id, { item: i.codigo, semana: s, qtd: q });
            else if (!ex && q) await DB.inserir('mps', { item: i.codigo, semana: s, qtd: q });
          }
        }
      }, 'MPS salvo.');
    } else if (f.id === 'form-rp') {
      const linha = { item: v.item, semana: Math.floor(Number(v.semana)), qtd: Number(v.qtd) };
      if (!(linha.qtd > 0) || !(linha.semana >= 1)) return toast('Informe semana ≥ 1 e quantidade > 0.', 'erro');
      const ed = S.edicao?.t === 'recebimentos' ? S.edicao.id : null;
      await executar(async () => { ed ? await DB.atualizar('recebimentos', ed, linha) : await DB.inserir('recebimentos', linha); S.edicao = null; }, 'Recebimento salvo.');
    }
  });

  document.addEventListener('click', async (e) => {
    const exp = e.target.closest('[data-exp]');
    if (exp) {
      const [c, l, t] = exp.dataset.exp.split('|');
      const caixa = exp.closest('.registro').querySelector('.explica');
      document.querySelectorAll('button.v.sel').forEach(b => b.classList.remove('sel'));
      exp.classList.add('sel');
      caixa.innerHTML = explicar(c, l, Number(t)); caixa.classList.remove('oculto');
      return;
    }
    const b = e.target.closest('[data-acao]'); if (!b) return;
    const a = b.dataset.acao;
    if (a === 'sair') { await DB.sair(); S.usuario = null; S.dados = null; ir('inicio'); render(); }
    else if (a === 'editar') { S.edicao = { t: b.dataset.t, id: b.dataset.id }; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (a === 'cancelar') { S.edicao = null; render(); }
    else if (a === 'excluir') {
      const t = b.dataset.t;
      const txt = t === 'itens' ? 'O item, as relações da BOM, a demanda e os recebimentos dele serão apagados.' : 'O registro será apagado.';
      if (await confirmar('Excluir?', txt, 'Excluir')) await executar(() => DB.excluir(t, b.dataset.id), 'Excluído.');
    }
    else if (a === 'exemplo') {
      const ex = EXEMPLOS[b.dataset.ex];
      if (!(await confirmar('Carregar exemplo?', `Os dados atuais desta conta serão substituídos por: ${ex.nome}.`, 'Carregar'))) return;
      await executar(() => DB.substituirTudo({
        itens: ex.itens.map(i => ({ ...i })), estrutura: ex.bom.map(x => ({ ...x })),
        mps: ex.mps.map(x => ({ ...x })), recebimentos: ex.rp.map(x => ({ ...x })),
        config: { horizonte: ex.horizonte, empresa: S.dados.config.empresa || 'BetaTech Industrial' },
      }), 'Exemplo carregado.');
      S.itemMRP = '__todos';
    }
    else if (a === 'limpar') {
      if (await confirmar('Apagar todos os dados?', 'Itens, BOM, MPS e recebimentos desta conta serão apagados.', 'Apagar tudo'))
        await executar(() => DB.substituirTudo({ itens: [], estrutura: [], mps: [], recebimentos: [], config: S.dados.config }), 'Dados apagados.');
    }
    else if (a === 'imprimir') window.print();
    else if (a === 'csv-mrp') {
      const r = S.resultado, H = r.horizonte, linhas = [];
      for (const g of r.registros) {
        linhas.push([`${g.item} · ${g.nome} · nível ${g.nivel} · LT ${g.lt} · EI ${g.ei} · ES ${g.es}`]);
        linhas.push(['Semana', ...Array.from({ length: H + 1 }, (_, t) => t), 'Atraso']);
        for (const [k, t] of LINHAS) linhas.push([`${t} (${k})`, ...g[k].map((v, s) => (s === 0 && k !== 'EP') ? '' : v), k === 'LOP' ? g.atraso : '']);
        linhas.push([]);
      }
      baixar('registros_mrp.csv', csv(linhas));
    }
    else if (a === 'csv-ordens') {
      baixar('ordens_planejadas.csv', csv([['Item', 'Nome', 'Tipo de ordem', 'Quantidade', 'Liberar na semana', 'Receber na semana', 'Situação'],
        ...S.resultado.ordens.map(o => [o.item, o.nome, o.tipo, o.qtd, o.liberacao, o.recebimento, o.atrasada ? 'Em atraso' : 'OK'])]));
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'mrp-item') { S.itemMRP = t.value; render(); }
    else if (t.id === 'filtro-ordens') { S.filtroOrdens = t.value; render(); }
    else if (t.id === 'sel-politica') document.getElementById('campo-lote').classList.toggle('oculto', t.value === 'L4L');
    else if (t.id === 'mrp-h') {
      const h = Math.max(1, Math.min(52, Math.floor(Number(t.value) || 8)));
      await executar(() => DB.salvarConfig({ horizonte: h, empresa: S.dados.config.empresa }), `Horizonte de ${h} semanas.`);
    }
  });

  /* ---------- início ---------- */
  (async function iniciar() {
    try {
      S.usuario = await DB.usuarioAtual();
      if (S.usuario) await recarregar(); else render();
    } catch (e) { $app.innerHTML = `<p class="alerta erro">Erro ao iniciar: ${esc(e.message)}</p>`; }
  })();
})();
