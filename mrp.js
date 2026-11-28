/*
 * Motor de cálculo do MRP (Seção 6.2 do enunciado)
 *
 * Para cada item, em ordem de nível mais baixo (low-level code), e para cada semana t = 1..H:
 *   Disponível(t) = EP(t−1) + RP(t) − NB(t)
 *   NL(t)  = máx(0 ; ES − Disponível(t))
 *   ROP(t) = tamanho do lote aplicado a NL(t)   (lote a lote: ROP = NL)
 *   EP(t)  = Disponível(t) + ROP(t)
 *   LOP(t − LT) = ROP(t)          → se t − LT < 1, a ordem está em atraso (alerta)
 *   NB_filho(t) = Σ LOP_pai(t) × qtd_por_pai   (explosão: usa a LIBERAÇÃO do pai, na mesma semana)
 *   EP(0) = estoque inicial
 *
 * O arquivo funciona no navegador (window.MRP) e no Node (require), para os testes automáticos.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MRP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const POLITICAS = {
    L4L: 'Lote a lote (L4L)',
    MINIMO: 'Lote mínimo',
    FIXO: 'Lote fixo',
    MULTIPLO: 'Múltiplo de embalagem',
  };

  /** Tamanho da ordem para uma necessidade líquida nl > 0. */
  function tamanhoLote(nl, politica, param) {
    if (nl <= 0) return 0;
    const q = Number(param) || 0;
    switch (politica) {
      case 'MINIMO':   // pede o maior entre a NL e o lote mínimo
        return Math.max(nl, q);
      case 'FIXO':     // pede quantos lotes fixos forem necessários para cobrir a NL
      case 'MULTIPLO': // arredonda a NL para cima até o múltiplo da embalagem
        return q > 0 ? Math.ceil(nl / q) * q : nl;
      case 'L4L':
      default:
        return nl;
    }
  }

  /**
   * Low-level code: o nível mais baixo em que cada item aparece em qualquer estrutura.
   * Um item comum a dois pais só é calculado depois que TODOS os pais foram calculados.
   */
  function calcularNiveis(itens, bom) {
    const codigos = new Set(itens.map(i => i.codigo));
    const filhosDe = new Map();
    const temPai = new Set();
    for (const b of bom) {
      if (!codigos.has(b.pai) || !codigos.has(b.filho)) continue;
      if (!filhosDe.has(b.pai)) filhosDe.set(b.pai, []);
      filhosDe.get(b.pai).push(b.filho);
      temPai.add(b.filho);
    }
    const nivel = new Map();
    for (const c of codigos) nivel.set(c, 0);
    // Relaxação de caminho mais longo; se não estabilizar em |itens| passagens há ciclo na BOM.
    let mudou = true, passadas = 0;
    while (mudou) {
      mudou = false;
      if (++passadas > codigos.size + 1) {
        throw new Error('A estrutura (BOM) tem um ciclo: um item aparece como componente dele mesmo.');
      }
      for (const [pai, filhos] of filhosDe) {
        for (const f of filhos) {
          if (nivel.get(f) < nivel.get(pai) + 1) { nivel.set(f, nivel.get(pai) + 1); mudou = true; }
        }
      }
    }
    return { nivel, temPai };
  }

  /**
   * Executa o MRP.
   * @param {object} d
   *   d.horizonte  número de semanas (H)
   *   d.itens      [{codigo, nome, tipo, origem:'fabricado'|'comprado', ei, lt, es, politica, lote}]
   *   d.bom        [{pai, filho, qtd}]
   *   d.mps        [{item, semana, qtd}]          (demanda independente; NB do produto final)
   *   d.rp         [{item, semana, qtd}]          (recebimentos programados)
   */
  function calcularMRP(d) {
    const H = Math.max(1, Math.floor(Number(d.horizonte) || 8));
    const itens = d.itens || [];
    const bom = d.bom || [];
    const { nivel } = calcularNiveis(itens, bom);
    const porCodigo = new Map(itens.map(i => [i.codigo, i]));
    const vetor = () => new Array(H + 1).fill(0); // índice 0 = semana 0, 1..H = semanas

    const nb = new Map(), rp = new Map();
    for (const i of itens) { nb.set(i.codigo, vetor()); rp.set(i.codigo, vetor()); }
    const avisos = [];
    for (const m of d.mps || []) {
      const s = Number(m.semana);
      if (!nb.has(m.item)) continue;
      if (s >= 1 && s <= H) nb.get(m.item)[s] += Number(m.qtd) || 0;
      else avisos.push(`Demanda de ${m.item} na semana ${s} está fora do horizonte (1 a ${H}) e foi ignorada.`);
    }
    for (const r of d.rp || []) {
      const s = Number(r.semana);
      if (!rp.has(r.item)) continue;
      if (s >= 1 && s <= H) rp.get(r.item)[s] += Number(r.qtd) || 0;
      else avisos.push(`Recebimento programado de ${r.item} na semana ${s} está fora do horizonte e foi ignorado.`);
    }

    const ordemCalculo = [...itens].sort((a, b) =>
      nivel.get(a.codigo) - nivel.get(b.codigo) || String(a.codigo).localeCompare(String(b.codigo)));

    const registros = [];
    const ordens = [];
    const atrasos = [];

    for (const item of ordemCalculo) {
      const c = item.codigo;
      const LT = Math.max(0, Math.floor(Number(item.lt) || 0));
      const ES = Number(item.es) || 0;
      const NB = nb.get(c), RP = rp.get(c);
      const EP = vetor(), NL = vetor(), ROP = vetor(), LOP = vetor();
      EP[0] = Number(item.ei) || 0;
      const lopAtraso = []; // liberações que cairiam antes da semana 1

      for (let t = 1; t <= H; t++) {
        const disp = EP[t - 1] + RP[t] - NB[t];
        NL[t] = Math.max(0, ES - disp);
        ROP[t] = tamanhoLote(NL[t], item.politica, item.lote);
        EP[t] = disp + ROP[t];
        if (ROP[t] > 0) {
          const lib = t - LT;
          if (lib >= 1) LOP[lib] += ROP[t];
          else lopAtraso.push({ semanaLiberacao: lib, semanaRecebimento: t, qtd: ROP[t] });
          ordens.push({
            item: c, nome: item.nome,
            tipo: item.origem === 'comprado' ? 'Compra' : 'Produção',
            qtd: ROP[t], liberacao: lib, recebimento: t, atrasada: lib < 1,
          });
        }
      }
      for (const a of lopAtraso) atrasos.push({ item: c, nome: item.nome, ...a });

      // Explosão: LOP do pai × quantidade por pai → NB do filho, na mesma semana.
      for (const b of bom) {
        if (b.pai !== c || !nb.has(b.filho)) continue;
        const q = Number(b.qtd) || 0;
        const nbF = nb.get(b.filho);
        for (let t = 1; t <= H; t++) nbF[t] += LOP[t] * q;
      }

      registros.push({
        item: c, nome: item.nome, tipo: item.tipo, origem: item.origem,
        nivel: nivel.get(c), ei: EP[0], lt: LT, es: ES,
        politica: item.politica || 'L4L', lote: item.lote || null,
        NB, RP, EP, NL, ROP, LOP,
        atraso: lopAtraso.reduce((s, a) => s + a.qtd, 0),
      });
    }

    ordens.sort((a, b) => a.liberacao - b.liberacao || a.recebimento - b.recebimento ||
      String(a.item).localeCompare(String(b.item)));

    return { horizonte: H, registros, ordens, atrasos, avisos, nivel: Object.fromEntries(nivel) };
  }

  /** Árvore da BOM a partir de um item (para a visualização). */
  function arvore(codigo, itens, bom, qtd = 1, caminho = []) {
    const item = itens.find(i => i.codigo === codigo) || { codigo, nome: '?' };
    if (caminho.includes(codigo)) return { item, qtd, filhos: [], ciclo: true };
    const filhos = bom.filter(b => b.pai === codigo)
      .map(b => arvore(b.filho, itens, bom, b.qtd, [...caminho, codigo]));
    return { item, qtd, filhos };
  }

  return { calcularMRP, calcularNiveis, tamanhoLote, arvore, POLITICAS };
});
