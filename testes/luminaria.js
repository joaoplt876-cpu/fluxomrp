/* Exemplo resolvido da Seção 6.3 do enunciado (luminária de mesa): usado só nos testes do motor. */
module.exports = {
  horizonte: 8,
  itens: [
    { codigo: 'LUM-01', nome: 'Luminária de mesa', tipo: 'produto final', origem: 'fabricado', ei: 10, lt: 1, es: 0, politica: 'L4L' },
    { codigo: 'BAS-10', nome: 'Base montada', tipo: 'subconjunto', origem: 'fabricado', ei: 5, lt: 2, es: 0, politica: 'L4L' },
    { codigo: 'CUP-20', nome: 'Cúpula', tipo: 'componente', origem: 'comprado', ei: 0, lt: 2, es: 0, politica: 'L4L' },
    { codigo: 'PAR-11', nome: 'Parafuso M4', tipo: 'componente', origem: 'comprado', ei: 50, lt: 1, es: 20, politica: 'L4L' },
  ],
  bom: [
    { pai: 'LUM-01', filho: 'BAS-10', qtd: 1 },
    { pai: 'LUM-01', filho: 'CUP-20', qtd: 1 },
    { pai: 'BAS-10', filho: 'PAR-11', qtd: 4 },
  ],
  mps: [
    { item: 'LUM-01', semana: 4, qtd: 20 },
    { item: 'LUM-01', semana: 6, qtd: 30 },
    { item: 'LUM-01', semana: 8, qtd: 25 },
  ],
  rp: [{ item: 'BAS-10', semana: 2, qtd: 15 }],
};
