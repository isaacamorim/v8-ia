# Simulador de Payback NH — Alterações

**Arquivo:** `simulador-payback-nh.html`
**Data:** 12/08/2026

---

## 1. Mensagem de desperdício removida

Removida a mensagem da faixa intermediária (desperdício entre R$ 300 e R$ 1.000/mês):

> ⚠ Você está perdendo R$ 820/mês em energia desperdiçada pelo sistema pneumático.

A mensagem de desperdício acima de R$ 1.000/mês **continua ativa**:

> 💸 R$ X/mês estão sendo perdidos sem gerar produção — energia que o compressor consome mas não converte em trabalho útil.

Local: função `gerarMensagens()`, bloco `// CUSTO OCULTO`.

---

## 2. Mensagem de pressão removida

Removido todo o bloco `// PRESSÃO` da função `gerarMensagens()`, que exibia:

> ⚠ Pressão 10.0 bar está aumentando seu consumo em +23% desnecessariamente. Reduzir para 7 bar pode reduzir o custo energético.

---

## 3. Pressão padrão 8 bar + configurável no avançado

**Antes:** constante fixa `const bar = 10;` (não exposta ao usuário).

**Agora:**

```js
// pressão: padrão 8 bar; configurável apenas no modo avançado
const bar = currentMode === 'avancado' ? (+document.getElementById('s_bar').value || 8) : 8;
```

- **Modo simples:** sempre 8 bar.
- **Modo avançado:** slider `s_bar` — faixa 5 a 12 bar, passo 0,5, valor inicial 8.

O slider foi inserido como `.field.adv-only` logo acima do campo "Custo da Energia", com label `v_bar` atualizado em `updateLabels()` e registrado em `allSliders` para recalcular a cada movimento.

### Impacto no cálculo

A penalidade de pressão usa referência de 7 bar com coeficiente de 7,5% por bar:

```
custoPressaoExtra = custoBase * 0,075 * (bar - 7) / maq
```

Com o padrão caindo de 10 para 8 bar, o delta passou de 3 bar para 1 bar. Consequência: **o custo pneumático simulado e o payback ficam menores** do que na versão anterior.

---

## 4. Nota de validação em campo

Adicionado bloco fixo (sempre visível) logo abaixo do painel de mensagens dinâmicas, com o estilo `msg-item info`:

> ℹ Os parâmetros deste simulador foram validados em teste real realizado na NH. Ainda assim, cada caso deve ser estudado individualmente, de acordo com as necessidades e as condições de cada operação.

Ficou fora de `gerarMensagens()` de propósito: o painel dinâmico se esconde quando não há payback válido, e a nota precisa aparecer sempre.

---

## Resumo dos pontos tocados

| Onde | O quê |
|---|---|
| HTML — bloco de campos | Novo slider `s_bar` (`adv-only`) + label `v_bar` |
| HTML — abaixo de `#painel-mensagem` | Nota fixa de validação em campo |
| JS — `calc()` | `bar` deixa de ser constante 10; vira 8 fixo / slider no avançado |
| JS — `updateLabels()` | Atualiza o label da pressão |
| JS — `allSliders` | Inclui `s_bar` |
| JS — `gerarMensagens()` | Removidos o `else if` de desperdício e o bloco `// PRESSÃO` |
