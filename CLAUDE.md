# CLAUDE.md

Este arquivo fornece orientações ao trabalhar com o código deste repositório.

@AGENTS.md

## Projeto

O Olhar Livre é um PWA de CAA (Comunicação Aumentativa e Alternativa) gratuito e *offline-first* para pessoas que se comunicam pelo olhar e por piscadas. A interface, os identificadores e os comentários estão majoritariamente em português brasileiro (`falar`, `paginas`, `acoes`, `cuidador`, `pausado`…). Mantenha essa convenção para nomes de domínio e para todo texto voltado ao usuário (pt-BR).

Stack: Next.js 16 (App Router, `cacheComponents` habilitado, Turbopack), React 19, Tailwind CSS v4 (via loader `@tailwindcss/turbopack` em `next.config.ts`), TypeScript, `@mediapipe/tasks-vision`. Alias de caminho `@/*` → `src/*`.

## Comandos

- `npm run dev` — servidor de desenvolvimento em http://localhost:3000 (o acesso à câmera exige `localhost` ou HTTPS)
- `npm run build` / `npm start`
- `npm run lint` — ESLint (configuração flat em `eslint.config.mjs`, ignorando `public/mediapipe/` e `public/sw.js`)
- `npm test` — testes unitários via `node --test tests/unit/*.test.mts`
- `npm run test:e2e` — sobe servidor de produção e roda testes E2E + acessibilidade (`playwright` + `@axe-core/playwright`) em `tests/e2e/*.test.mts`

## Arquitetura

Tudo roda no lado do cliente (*client-side*). As páginas são componentes `"use client"` e não existem rotas de API.

**Offline / PWA** (`public/sw.js`, `src/components/RegisterSw.tsx`, `public/manifest.json`)
- O Service Worker pré-carrega `/`, `/cuidador`, `public/manifest.json`, os ícones (`public/icon-192.png`, `public/icon-512.png`), o dicionário (`public/words-ptbr.json`), todos os bundles `/_next/static/...` descobertos no HTML na 1ª visita e os arquivos do MediaPipe em `public/mediapipe/`.

**Pipeline de visão** (`src/core/vision/`)
- `gazeMath.ts` — funções puras de mapeamento calibrado (3 a 5 pontos + `invertY`), classificação de zonas com histerese (`left`/`center`/`right`/`up`/`down`) e avaliação de qualidade (`too_far`, `too_close`, `off_center`, `low_light`).
- `eyeTracker.ts` — encapsula o `FaceLandmarker` do MediaPipe a partir de arquivos estáticos locais em `/mediapipe/wasm` e `/mediapipe/models/face_landmarker.task` (não troque para CDN). Calcula abertura dos olhos (`eyesClosed`), piscada longa (`longBlinkMs`), gesto de pausa/retomada (~2,2 s) e direção do olhar.
- `useEyeCamera.ts` — hook React que gerencia o stream da webcam (com detecção de queda de trilha), amostragem de luminância, loop `requestAnimationFrame` e calibração.

**Modelo de interação** (`src/app/page.tsx`, `src/components/KeyboardScanner.tsx`, `src/components/keyboardState.ts`, `src/components/CalibrationWizard.tsx`)
- Cada página do perfil tem 3 ações (`1×3`) ou 6 ações (`2×3`), mapeadas para as zonas do olhar. Manter o olhar ou o ponteiro em uma ação (*dwell*, `profile.dwellMs`, mín. 600 ms) dispara a ação, com trava anti-"toque de Midas" e bloqueio enquanto `eyesClosed` for verdadeiro.
- `CalibrationWizard` oferece calibração guiada por voz (Centro, Esquerda, Direita, Cima, Baixo) com opção de `invertY`.
- `KeyboardScanner` + `keyboardState.ts` implementam um teclado em 3 colunas 100% operável pelo olhar (todas as letras `A–Z` + `Ç`, acentos, números, pontuação, ações, confirmação para Limpar/Sair e sugestões de palavras).
- `src/core/prediction/predict.ts` + `public/words-ptbr.json` fazem predição offline de palavras em pt-BR (sem acento/maiúsculas) e aprendizado local de histórico/bigramas no `localStorage`.

**Perfil / cuidador** (`src/core/storage/profile.ts`, `src/app/cuidador/page.tsx`, `src/app/cuidador/error.tsx`)
- `UserProfile` é salvo em `localStorage` (`olhar-livre:profile:v1`), com validação estrita (`validateAndNormalizeProfile`), grade `1×3`/`2×3`, tamanhos de botão/fonte, `autoStartCamera`, `longBlinkMs`, calibração e proteção opcional por **PIN** (`caregiverPinHash`).
- `/cuidador` gera QR Code com compressão (`deflate-raw`, prefixo `z:`) e verifica o limite de caracteres antes de renderizar, além de exportar/importar arquivos `.json`. A importação por QR/link sempre pede confirmação e bloqueia endpoints de voz externos por padrão.

**Voz e alarme** (`src/core/speech/tts.ts`, `src/core/speech/alarm.ts`)
- `falar(texto, options)` suporta `native` (Web Speech API em pt-BR), `piper` (servidor local) e `cloud` (`cloudEndpoint` vazio por padrão, com aviso LGPD). Falhas caem para `native` com aviso na interface.
- `alarm.ts` gera o alarme sonoro de ajuda via Web Audio API (100% offline), repetido até ser silenciado.
