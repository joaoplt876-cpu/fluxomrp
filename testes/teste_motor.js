/* Testes automáticos do motor: node testes/teste_motor.js */
'use strict';
const path = require('path');
const { calcularMRP, tamanhoLote } = require('../mrp.js');
const EX = require('../exemplos.js');
const luminaria = require('./luminaria.js');
const gabarito = require('../gabarito_planilha.json');

let falhas = 0, ok = 0;
function igual(nome, obtido, esperado) {
  const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
  if (a === b) ok++;
  else { falhas++; console.log(`FALHOU ${nome}\n  obtido:   ${a}\n  esperado: ${b}`); }
}
const reg = (r, c) => r.registros.find(x => x.item === c);
const _ = 0; // "–" nas tabelas do enunciado

// 1) Luminária: tabelas da Seção 6.3 do enunciado (semana 0 só existe no EP)
const lum = calcularMRP(luminaria);
const esperadoLum = {
  'LUM-01': { NB: [_,_,_,_,20,_,30,_,25], RP: [_,_,_,_,_,_,_,_,_], EP: [10,10,10,10,0,0,0,0,0],
              NL: [_,_,_,_,10,_,30,_,25], ROP: [_,_,_,_,10,_,30,_,25], LOP: [_,_,_,10,_,30,_,25,_] },
  'BAS-10': { NB: [_,_,_,10,_,30,_,25,_], RP: [_,_,15,_,_,_,_,_,_], EP: [5,5,20,10,10,0,0,0,0],
              NL: [_,_,_,_,_,20,_,25,_], ROP: [_,_,_,_,_,20,_,25,_], LOP: [_,_,_,20,_,25,_,_,_] },
  'CUP-20': { NB: [_,_,_,10,_,30,_,25,_], RP: [_,_,_,_,_,_,_,_,_], EP: [0,0,0,0,0,0,0,0,0],
              NL: [_,_,_,10,_,30,_,25,_], ROP: [_,_,_,10,_,30,_,25,_], LOP: [_,10,_,30,_,25,_,_,_] },
  'PAR-11': { NB: [_,_,_,80,_,100,_,_,_], RP: [_,_,_,_,_,_,_,_,_], EP: [50,50,50,20,20,20,20,20,20],
              NL: [_,_,_,50,_,100,_,_,_], ROP: [_,_,_,50,_,100,_,_,_], LOP: [_,_,50,_,100,_,_,_,_] },
};
for (const [c, linhas] of Object.entries(esperadoLum))
  for (const [l, v] of Object.entries(linhas)) igual(`luminária ${c} ${l}`, reg(lum, c)[l], v);
igual('luminária sem atraso', lum.atrasos.length, 0);
// Lista consolidada da Seção 6.3 (10 ordens)
const listaLum = lum.ordens.map(o => [o.item, o.tipo, o.qtd, o.liberacao, o.recebimento])
  .sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0]));
igual('luminária lista de ordens', listaLum, [
  ['CUP-20', 'Compra', 10, 1, 3], ['PAR-11', 'Compra', 50, 2, 3],
  ['BAS-10', 'Produção', 20, 3, 5], ['CUP-20', 'Compra', 30, 3, 5], ['LUM-01', 'Produção', 10, 3, 4],
  ['PAR-11', 'Compra', 100, 4, 5],
  ['BAS-10', 'Produção', 25, 5, 7], ['CUP-20', 'Compra', 25, 5, 7], ['LUM-01', 'Produção', 30, 5, 6],
  ['LUM-01', 'Produção', 25, 7, 8],
]);

// 2) BetaTech · Traje Doutor Destino: planilha BetaTech_MRP_planilha.xlsx (pasta documentacao)
{
  const r = calcularMRP(EX.betatech);
  for (const [c, linhas] of Object.entries(gabarito)) {
    const R = reg(r, c);
    for (const l of ['NB', 'RP', 'EP', 'NL', 'ROP', 'LOP']) igual(`BetaTech ${c} ${l}`, R[l], linhas[l]);
    igual(`BetaTech ${c} atraso`, R.atraso, linhas.ATRASO);
  }
  igual('BetaTech: 69 ordens', r.ordens.length, 69);
  igual('BetaTech: plano viável, nenhum alerta', r.atrasos.length, 0);
}

// Alerta de atraso: demanda na semana 1 sem estoque obriga liberação na semana 0
{
  const r = calcularMRP({ horizonte: 4, itens: [{ codigo: 'X', nome: 'X', origem: 'fabricado', ei: 0, lt: 1, es: 0 }],
    mps: [{ item: 'X', semana: 1, qtd: 7 }] });
  igual('alerta de atraso', r.atrasos, [{ item: 'X', nome: 'X', semanaLiberacao: 0, semanaRecebimento: 1, qtd: 7 }]);
}

// 3) Diferenciais: item comum a dois pais (low-level coding) e políticas de lote
const comum = calcularMRP({
  horizonte: 6,
  itens: [
    { codigo: 'A', nome: 'Final', origem: 'fabricado', ei: 0, lt: 1, es: 0 },
    { codigo: 'B', nome: 'Sub', origem: 'fabricado', ei: 0, lt: 1, es: 0 },
    { codigo: 'P', nome: 'Parafuso comum', origem: 'comprado', ei: 0, lt: 1, es: 0 },
  ],
  bom: [{ pai: 'A', filho: 'B', qtd: 1 }, { pai: 'A', filho: 'P', qtd: 2 }, { pai: 'B', filho: 'P', qtd: 4 }],
  mps: [{ item: 'A', semana: 5, qtd: 10 }],
});
igual('LLC do parafuso = 2', comum.nivel.P, 2);
igual('NB do parafuso soma os dois pais', reg(comum, 'P').NB, [0, 0, 0, 40, 20, 0, 0]);
igual('lote mínimo', tamanhoLote(7, 'MINIMO', 20), 20);
igual('lote mínimo (NL maior)', tamanhoLote(27, 'MINIMO', 20), 27);
igual('lote fixo', tamanhoLote(45, 'FIXO', 20), 60);
igual('múltiplo', tamanhoLote(13, 'MULTIPLO', 12), 24);
igual('L4L', tamanhoLote(13, 'L4L', 12), 13);
let ciclo = false;
try { calcularMRP({ itens: [{ codigo: 'X' }, { codigo: 'Y' }], bom: [{ pai: 'X', filho: 'Y', qtd: 1 }, { pai: 'Y', filho: 'X', qtd: 1 }] }); }
catch (e) { ciclo = true; }
igual('detecta ciclo na BOM', ciclo, true);

console.log(`\n${ok} verificações corretas, ${falhas} falhas.`);
process.exit(falhas ? 1 : 0);
