# A11y Radar

**A11y Radar** é um *overlay* de acessibilidade em **HTML/CSS/JS puro** que escaneia a própria página e destaca problemas comuns:

- **Contraste de texto** (WCAG AA: 4.5:1 / 3:1 para texto grande)
- **`alt` em imagens**
- **Labels / accessible name** para campos, links e botões
- **Links problemáticos** (`href="#"`, `javascript:`)
- **Ordem de headings** (evita pular níveis)
- **`tabindex` positivo** (ordem de tab customizada)

Extras:
- **Simulação de daltonismo** (protanopia, deuteranopia, tritanopia)
- **Overlay** com retângulos e *badges* sobre os elementos problemáticos
- **Painel** com contadores, lista clicável e *scroll-to* do elemento

> ⚠️ É uma ferramenta de **apoio**. Nem todo problema pode ser detectado estaticamente, e falsos positivos podem ocorrer (ex.: *backgrounds* complexos).

## Como usar
1. Abra `index.html` no navegador.
2. Clique em **🔎 Escanear**.
3. Use a lista para focar e ver dicas (**💡**).
4. Ative/desative a **simulação de daltonismo**.
5. Opcional: o botão “🎯 Alternar demo com problemas” esconde/mostra uma seção de exemplos já com falhas (ótimo para screenshots).

## O que checamos
- **Contraste**: pega `color` do elemento, estima *background* subindo na árvore; calcula razão (WCAG). Usa limiar 4.5:1 (texto normal) e 3:1 (texto grande: `>=24px` ou `>=18.66px` e `bold`).
- **Imagens**: `<img>` sem `alt` (a não ser que `role="presentation"` ou `aria-hidden="true"`).
- **Form**: `input`, `select`, `textarea` sem *accessible name* (`<label for>`, `aria-label`, `aria-labelledby`, título válido, conteúdo textual).
- **Links/Botões**: sem *accessible name* (texto/`aria-label`/`aria-labelledby`/`title`/`img[alt]`).
- **Links inseguros**: `href="#"` e `javascript:`.
- **Headings**: salto de nível (ex.: `h2` → `h4`).
- **Tabindex**: valores `> 0` são sinalizados (ordem de tab customizada é geralmente desaconselhada).

## Limitações
- *Backgrounds* com gradientes/imagens/padrões não são estimados com precisão total.
- Estados de foco e “*keyboard trap*” exigem interação e não são verificados no v1.
- Simulação de daltonismo é aproximada (matrizes comuns de correção).

## Licença
MIT — veja `LICENSE`.
