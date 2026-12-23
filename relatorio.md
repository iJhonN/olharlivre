# Relatório de correções — Olhar Livre

Atualizado após a conclusão das correções e validações do MVP (Fase 1).

## Situação atual das verificações

| Verificação | Resultado | Observações |
|---|---|---|
| `npx tsc --noEmit` | ✅ Sem erros | Tipagem estrita validada |
| `npm run lint` | ✅ Sem erros nem avisos | `public/mediapipe/` e `public/sw.js` ignorados no ESLint |
| `npm run build` | ✅ Compila | Rotas estáticas `/` e `/cuidador` |
| `npm test` (unitários) | ✅ 23 de 23 passam | Sem avisos de módulo (`.mts` + `"type": "module"`) |
| `npm run test:e2e` | ✅ 3 de 3 passam | Playwright + `@axe-core/playwright` (WCAG AA) |

---

## 1. Correções implementadas

### QR Code e estabilidade do Painel do Cuidador
- **Compressão e limite de tamanho do QR Code:** `src/core/storage/profile.ts` (`encodeProfileToHashCompressed` / `decodeProfileFromHashAsync`) comprime o JSON com `CompressionStream("deflate-raw")` (prefixo `z:`). Em `src/app/cuidador/page.tsx`, o tamanho de `qrUrl` é verificado antes de renderizar `<QRCodeSVG>` (`<= 2200` caracteres); se ultrapassar o limite, o painel orienta a usar a exportação em `.json`.
- **Error Boundary:** criado `src/app/cuidador/error.tsx` para impedir que qualquer falha de renderização deixe o painel inacessível, oferecendo opção de tentar novamente ou restaurar o perfil padrão.
- **PIN isolado de rascunhos:** `definirPin` e `removerPin` em `src/app/cuidador/page.tsx` agora atualizam apenas `caregiverPinHash` sobre o perfil já salvo no `localStorage`, sem gravar alterações não salvas do formulário.

### Rastreamento ocular, câmera e proteção contra acionamentos acidentais
- **Bloqueio de seleção com olhos fechados:** `src/core/vision/eyeTracker.ts` expõe `eyesClosed`; `src/app/page.tsx` e `src/components/KeyboardScanner.tsx` ignoram o olhar e cancelam o *dwell* enquanto os olhos estiverem fechados (evitando seleções acidentais durante piscadas longas ou ao fechar os olhos para pausar).
- **Abertura automática da câmera:** adicionado `autoStartCamera` (ativado por padrão) em `src/core/storage/profile.ts` e no painel do cuidador. Ao abrir `/`, `src/app/page.tsx` consulta `navigator.permissions.query({ name: "camera" })` e inicia a câmera automaticamente quando a permissão já foi concedida.
- **Detecção de desconexão da câmera:** `src/core/vision/useEyeCamera.ts` escuta o evento `ended` da trilha de vídeo para encerrar o loop com segurança e exibir mensagem clara de reconexão.
- **Bugs menores de interação:** `trocarPagina` em `src/app/page.tsx` não executa efeitos colaterais (`setAviso` e `falarComPerfil`) dentro de `setPageIdx`; o `aviso` do cabeçalho desaparece automaticamente após 4,5 s; e `tocarAlarmeAjuda` em `src/core/speech/alarm.ts` continua pulsando em intervalos até ser silenciado.

### Modo offline (PWA) desde a 1ª visita
- **Pré-cache completo no `install`:** `public/sw.js` pré-carrega `/`, `/cuidador`, `/manifest.json`, `/icon-192.png`, `/icon-512.png`, `/words-ptbr.json`, todos os arquivos de `public/mediapipe/` e extrai/armazena os bundles `/_next/static/...` presentes no HTML logo na primeira instalação do Service Worker.
- **Indicador na interface:** `src/components/RegisterSw.tsx` e `src/app/page.tsx` exibem o selo `"Offline pronto"` quando o Service Worker está ativo.

### Teclado pelo olhar: números, pontuação, acentos e predição de palavras
- **Predição offline em pt-BR:** criado `src/core/prediction/predict.ts` e o dicionário local `public/words-ptbr.json`. O mecanismo faz busca insensível a acentos e maiúsculas (ex.: `"nao"` sugere `"não"`, `"ag"` sugere `"água"`), sugere próxima palavra por contexto (bigramas) e aprende localmente no `localStorage` (`olhar-livre:word-history:v1`) conforme a pessoa fala frases.
- **Números, pontuação e acentos:** `src/components/keyboardState.ts` e `src/components/KeyboardScanner.tsx` agora permitem digitar `0–9`, pontuação (`?`, `!`, `,`, `.`, `:`, `-`, `/`, `@`) e vogais acentuadas (`Á`, `É`, `Í`, `Ó`, `Ú`, `Ã`, `Õ`, `Ê`, `Ô`) exclusivamente pelo olhar em 3 colunas.
- **Sugestões integradas:** a barra superior do teclado exibe sugestões clicáveis em tempo real e, ao digitar 2 ou mais letras de uma palavra, uma tela de sugestões (`[palavra 1] [palavra 2] [CONTINUAR]`) permite completar a palavra com um único olhar.

### Testes, acessibilidade, dependências e documentação
- **Testes E2E e acessibilidade corrigidos:** `tests/e2e/accessibility.test.mts` usa `browser.newContext()` + `context.newPage()` e roda automaticamente com `npm run test:e2e` por meio de `scripts/run-e2e.mjs` (sobe `next start` e executa os testes). Foram corrigidos os 3 apontamentos do `axe-core` no `/cuidador` (contraste `bg-emerald-700` para atingir WCAG AA, `aria-label` no input de arquivo e `title` no `<QRCodeSVG>`).
- **CI configurado:** criado `.github/workflows/ci.yml` executando `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` e `npm run test:e2e`.
- **Extensão dos testes e limpeza:** arquivos de teste renomeados para `.mts` (`gazeMath.test.mts`, `keyboardState.test.mts`, `predict.test.mts`, `profile.test.mts` e `accessibility.test.mts`) com `"type": "module"` no `package.json`; removidas as dependências sem uso (`idb`, `lucide-react`, `serwist`, `@serwist/next`).
- **Licença e documentação:** adicionado `LICENSE` (MIT) e atualizado `CLAUDE.md` com a arquitetura atual.

---

## 2. O que ainda depende de validação presencial / próximas fases

- **Testes com pessoas e situações reais (seção 15 do `PROJETO.MD`):** validar em câmera real com diferentes condições de iluminação, óculos, uso deitado/cadeira de rodas, ajuste de `dwellMs` para evitar fadiga e desempenho em celulares e tablets simples.
- **Fases seguintes (Fase 2 em diante):** varredura automática por botão único/piscada, pictogramas (ARASAAC/OpenSymbols), temas e alto contraste adicionais, escala de dor de 0 a 10 com mapa do corpo, histórico visual de frases, Piper WASM no navegador e integrações externas.
