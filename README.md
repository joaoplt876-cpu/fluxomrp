# FluxoMRP · micro SaaS de MRP

Aplicação web de Planejamento das Necessidades de Materiais (MRP) para pequenas e médias indústrias.
**Link:** https://joaoplt876-cpu.github.io/fluxomrp/

Trabalho da Unidade III de PRO3402 Gestão de Sistemas de Produção I (UFRN).

O sistema transforma o MPS do produto final em ordens planejadas de produção e de compra, semana a semana,
explodindo a demanda pela estrutura do produto (BOM) e considerando estoque inicial, recebimentos programados,
estoque de segurança, lead time e política de lote.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.html`, `style.css` | Página única e visual (responsivo, com impressão em PDF) |
| `app.js` | Telas: início, login, painel, cadastros, registros MRP, ordens, ajuda |
| `mrp.js` | **Motor de cálculo do MRP** (fórmulas da Seção 6.2 do enunciado) |
| `db.js` | Login e banco de dados (Supabase); modo local para testes |
| `exemplos.js` | Exemplo do botão "Carregar exemplo": BetaTech · Traje Doutor Destino |
| `config.js` | URL e chave pública do Supabase |
| `supabase/schema.sql` | Tabelas, chaves e regras de acesso por usuário (RLS) |
| `testes/teste_motor.js` | Testes automáticos: luminária da Seção 6.3 (`testes/luminaria.js`) e planilha BetaTech |
| `gabarito_planilha.json` | Valores extraídos da planilha de validação (BetaTech · Traje Doutor Destino) |

## Lógica (lote a lote)

```
Disponível(t) = EP(t−1) + RP(t) − NB(t)
NL(t)         = máx(0 ; ES − Disponível(t))
ROP(t)        = NL(t)
EP(t)         = Disponível(t) + ROP(t)
LOP(t − LT)   = ROP(t)          → se t − LT < 1: alerta de ordem em atraso
NB_filho(t)   = Σ LOP_pai(t) × qtd_por_pai
EP(0)         = estoque inicial
```

Itens são processados por low-level code, então um componente comum a vários pais soma as necessidades de todos.
Políticas extras: lote mínimo, lote fixo e múltiplo de embalagem.

## Rodar os testes

```
node testes/teste_motor.js
```

## Publicar

1. Supabase: criar projeto, rodar `supabase/schema.sql` no SQL Editor, desligar "Confirm email"
   em Authentication → Providers → Email, e copiar Project URL e anon key para `config.js`.
2. GitHub Pages: Settings → Pages → Deploy from a branch → `main` / raiz.
