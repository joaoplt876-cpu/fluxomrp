/* Cenário do botão "Carregar exemplo": BetaTech · Traje Doutor Destino. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EXEMPLOS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const item = (codigo, nome, tipo, origem, ei, lt, es, politica = 'L4L', lote = null) =>
    ({ codigo, nome, tipo, origem, ei, lt, es, politica, lote });

  // BetaTech Industrial: traje cenográfico completo (15 itens, 3 níveis)
  // [código, nome, tipo, origem, pai, qtd por pai, LT, ES, estoque inicial]
  const betatechBase = [
    ['TRA-000', 'Traje completo', 'produto final', 'fabricado', null, 1, 1, 0, 80],
    ['CAB-100', 'Conjunto da cabeça', 'subconjunto', 'fabricado', 'TRA-000', 1, 1, 5, 5],
    ['TRC-200', 'Conjunto do tronco', 'subconjunto', 'fabricado', 'TRA-000', 1, 1, 5, 5],
    ['MSU-300', 'Conjunto dos membros superiores', 'subconjunto', 'fabricado', 'TRA-000', 1, 1, 5, 5],
    ['MIN-400', 'Conjunto dos membros inferiores', 'subconjunto', 'fabricado', 'TRA-000', 1, 1, 5, 5],
    ['CAP-500', 'Conjunto da capa', 'subconjunto', 'fabricado', 'TRA-000', 1, 2, 5, 8],
    ['CAB-110', 'Casco estrutural do capacete', 'componente', 'fabricado', 'CAB-100', 1, 2, 10, 58],
    ['CAB-120', 'Máscara facial cenográfica', 'componente', 'fabricado', 'CAB-100', 1, 2, 10, 58],
    ['TRC-210', 'Placas do peitoral e dorso', 'componente', 'fabricado', 'TRC-200', 1, 2, 10, 58],
    ['TRC-220', 'Colete interno respirável', 'componente', 'comprado', 'TRC-200', 1, 2, 5, 53],
    ['MSU-310', 'Par de luvas e proteções dos braços', 'componente', 'fabricado', 'MSU-300', 1, 2, 10, 58],
    ['MIN-410', 'Proteção de perna individual', 'componente', 'fabricado', 'MIN-400', 2, 2, 20, 116],
    ['MIN-420', 'Par de botas-base', 'componente', 'comprado', 'MIN-400', 1, 3, 2, 80],
    ['CAP-510', 'Kit de tecido verde para capa e capuz', 'componente', 'comprado', 'CAP-500', 1, 2, 5, 75],
    ['CAP-520', 'Kit de medalhões e fechos removíveis', 'componente', 'comprado', 'CAP-500', 1, 1, 2, 47],
  ];
  const demandaBetaTech = [15, 28, 40, 45, 30, 25, 12, 17];

  // Estoque inicial = mínimo que torna o plano viável (ES + consumo das semanas 1 a LT − RP),
  // exceto o traje pronto (80), que adia a primeira montagem para a semana 2.
  const betatech = {
      nome: 'BetaTech · Traje Doutor Destino',
      horizonte: 8,
      itens: betatechBase.map(r => item(r[0], r[1], r[2], r[3], r[8], r[6], r[7])),
      bom: betatechBase.filter(r => r[4]).map(r => ({ pai: r[4], filho: r[0], qtd: r[5] })),
      mps: demandaBetaTech.map((q, i) => ({ item: 'TRA-000', semana: i + 1, qtd: q })),
      rp: [{ item: 'CAP-510', semana: 2, qtd: 5 }],
  };

  return { betatech };
});
