<div align="center">

# 👁️ Olhar Livre

**Comunicação Aumentativa e Alternativa (CAA) gratuita, aberta e *offline-first* pelo movimento dos olhos e por piscadas.**

[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-0ea5e9.svg?style=for-the-badge)](LICENSE)
[![PWA Offline-First](https://img.shields.io/badge/PWA-Offline--First-10b981.svg?style=for-the-badge)](#-privacidade-e-modo-offline)
[![Acessibilidade: WCAG AA](https://img.shields.io/badge/Acessibilidade-WCAG_AA_%2F_axe--core-8b5cf6.svg?style=for-the-badge)](#-testes-e-qualidade)
[![Idioma: pt-BR](https://img.shields.io/badge/Idioma-Portugu%C3%AAs_(BR)-f59e0b.svg?style=for-the-badge)](#-como-usar)

![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19.3-61dafb?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Face_Landmarker-00897b?style=flat-square)
![Playwright](https://img.shields.io/badge/Playwright-E2E_%2B_axe-2ead33?style=flat-square)

[Recursos](#-recursos-do-mvp-fase-1) · [Como rodar](#-como-rodar-localmente) · [Como usar](#-como-usar) · [Arquitetura](#-arquitetura) · [Privacidade](#-privacidade-e-modo-offline) · [Roadmap](#-roadmap) · [Contribuir](#-como-contribuir)

</div>

---

O **Olhar Livre** permite que pessoas com paralisia grave e sem fala (como em casos de ELA, AVC, lesão medular alta, paralisia cerebral ou síndrome do encarceramento) se comuniquem **usando apenas uma câmera comum** (webcam ou celular) — sem hardware dedicado obrigatório, sem conta, sem assinatura e com todo o processamento rodando **100% no dispositivo**.

> [!WARNING]
> **Aviso de segurança:** o Olhar Livre é uma ferramenta de apoio à comunicação e **não substitui** campainhas hospitalares, alarmes médicos profissionais ou serviços de emergência.

---

## ✨ Recursos do MVP (Fase 1)

### 👁️ Rastreamento ocular e controle sem as mãos
- **Seleção por permanência (*dwell*):** botões grandes em grade **`1×3`** (padrão) ou **`2×3`**, com barra de progresso visual e trava anti-**"toque de Midas"** (exige desviar o olhar antes de repetir a mesma seleção).
- **Bloqueio com olhos fechados:** ao fechar os olhos para descansar, piscar longo ou pausar, o *dwell* é interrompido para evitar cliques acidentais.
- **Pausa e retomada só com os olhos:** manter os olhos fechados por ~2,2 s pausa ou retoma o rastreamento mesmo sem tocar na tela.
- **Abertura automática da câmera:** se a permissão já foi concedida anteriormente, a câmera liga sozinha ao abrir o app (configurável pelo cuidador).
- **Alertas de qualidade em tempo real:** avisos visuais e sonoros para rosto perdido, muito longe, muito perto, fora do enquadramento ou pouca luz.

### ⌨️ Teclado completo e predição em pt-BR
- **100% operável pelo olhar:** navegação em 3 colunas grandes que alcança todas as **27 letras (`A–Z` + `Ç`)**, **vogais acentuadas**, **números (`0–9`)**, **pontuação (`?`, `!`, `,`, `.`, `:`, `-`, `/`, `@`)** e todas as ações (`Falar`, `Espaço`, `Apagar`, `Limpar`, `Parar voz`, `Sair`).
- **Predição de palavras offline:** dicionário local em `pt-BR` (`public/words-ptbr.json`) com busca insensível a acentos e maiúsculas (`"nao"` → `"não"`, `"ag"` → `"água"`), sugestão de próxima palavra (bigramas) e aprendizado local das palavras mais faladas.
- **Proteção contra erros:** confirmação em duas etapas antes de apagar todo o texto ou sair do teclado com frase digitada.

### 🔊 Síntese de voz e alarme de ajuda
- **Voz nativa offline (`Web Speech API`):** seleção automática de voz `pt-BR` por preferência de gênero e velocidade ajustável.
- **Suporte a Piper TTS local e voz externa (opcional):** com cache em IndexedDB, aviso de privacidade LGPD para endpoints externos e *fallback* automático transparente para a voz do aparelho.
- **Alarme de ajuda:** o botão **AJUDA** dispara um alerta sonoro alto (Web Audio API, 100% offline) e visual pulsante que continua ativo até ser silenciado.

### 🛠️ Painel do Cuidador (`/cuidador`)
- **Personalização completa:** edite páginas, rótulos, frases faladas, cores, tipo de ação (`fala`, `alarme`, `teclado`, `próxima página`, `categorias`), grade (`1×3`/`2×3`), tamanho dos botões, tamanho da fonte, `dwellMs` e `longBlinkMs`.
- **Calibração guiada por voz:** assistente de 3 a 5 pontos (Centro, Esquerda, Direita, Cima, Baixo) com opção de inverter o eixo vertical (`invertY`) e persistência local.
- **Proteção por PIN:** bloqueio opcional por PIN numérico (4–6 dígitos) salvo apenas no aparelho.
- **Compartilhamento e backup:** geração de **QR Code** comprimido (`deflate-raw`) e link (com confirmação obrigatória e bloqueio padrão de servidores externos ao importar), além de exportação/importação em arquivo `.json`.

---

## 🚀 Como rodar localmente

### Pré-requisitos
- **Node.js 20+** (testado no Node 22/24)
- Navegador moderno com suporte a câmera (Chrome, Edge, Safari ou Firefox)

### Instalação e execução

```bash
git clone https://github.com/SEU-USUARIO/olhar-livre.git
cd olhar-livre
npm install
npm run dev
```

Acesse **[http://localhost:3000](http://localhost:3000)** (a tela do cuidador fica em **[http://localhost:3000/cuidador](http://localhost:3000/cuidador)**).

> [!NOTE]
> Por segurança dos navegadores, o acesso à webcam/câmera exige **`localhost`** ou **`HTTPS`**.

### Scripts disponíveis

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe o servidor de desenvolvimento (Turbopack) |
| `npm run build` | Gera o build otimizado de produção |
| `npm run start` | Executa o servidor de produção |
| `npm run lint` | Roda o ESLint (`eslint-config-next`) |
| `npx tsc --noEmit` | Verifica a tipagem TypeScript |
| `npm test` | Roda os 23 testes unitários (`node --test`) |
| `npm run test:e2e` | Sobe o build de produção e roda os testes E2E + `axe-core` |

---

## 📖 Como usar

1. **Na tela inicial (`/`):**
   - Clique em **Ativar câmera** (na 1ª vez) e conceda a permissão.
   - Use **Calibrar** (assistente guiado por voz) ou **Centrar** para ajustar o rastreamento à posição do rosto.
   - Olhe para uma das opções e mantenha o olhar até a barra de progresso completar para falar ou executar a ação.
   - **Piscada longa (~0,65 s):** troca de página (ou volta/fala dentro do teclado).
   - **Olhos fechados (~2,2 s):** pausa ou retoma o rastreamento a qualquer momento.
2. **No Painel do Cuidador (`/cuidador`):**
   - Ajuste tempos, grade, aparência, voz, calibração e PIN.
   - Salve no aparelho atual, exporte um `.json` de backup ou gere o **QR Code** para configurar outro aparelho rapidamente.

---

## 🧱 Arquitetura

Tudo executa no navegador (*client-side*), sem backend obrigatório:

```mermaid
flowchart LR
    Cam[Webcam / Celular] --> MP[MediaPipe Face Landmarker Local]
    MP --> GM[gazeMath: Calibração + Zonas + Qualidade]
    GM --> UI[Interface / Teclado 3 Colunas + Dwell]
    UI --> Pred[Predição pt-BR + Histórico Local]
    UI --> TTS[Voz: Nativa / Piper / Externa + Alarme]
    Cfg[Perfil localStorage + PIN] --> UI
    Cfg --> TTS
```

<details>
<summary><strong>Estrutura de pastas principais</strong></summary>

```text
├── public/
│   ├── mediapipe/          # Modelo face_landmarker.task e WASM locais (offline)
│   ├── sw.js               # Service Worker offline-first (pré-cache na 1ª visita)
│   ├── manifest.json       # Manifesto PWA + ícones 192/512
│   └── words-ptbr.json     # Dicionário local de frequência em pt-BR
├── src/
│   ├── app/
│   │   ├── page.tsx        # Tela principal de comunicação por olhar
│   │   └── cuidador/       # Painel do cuidador (/cuidador) + error boundary
│   ├── components/
│   │   ├── KeyboardScanner.tsx
│   │   ├── keyboardState.ts
│   │   ├── CalibrationWizard.tsx
│   │   └── RegisterSw.tsx
│   └── core/
│       ├── vision/         # eyeTracker.ts, useEyeCamera.ts, gazeMath.ts
│       ├── speech/         # tts.ts (nativa/Piper/nuvem) e alarm.ts
│       ├── prediction/     # predict.ts (autocompletar e bigramas locais)
│       └── storage/        # profile.ts (validação, PIN, QR comprimido, JSON)
└── tests/
    ├── unit/               # Testes unitários (.mts)
    └── e2e/                # Testes Playwright + axe-core (.mts)
```

</details>

---

## 🔒 Privacidade e modo offline

- **Vídeo 100% local:** as imagens da câmera são processadas no navegador pelo MediaPipe e **nunca** são gravadas ou enviadas a servidores.
- **Dados no aparelho:** perfis, frases, calibrações e histórico de palavras ficam exclusivamente no `localStorage` / `IndexedDB`.
- **Offline desde a 1ª visita:** o Service Worker ([`public/sw.js`](public/sw.js)) armazena em cache as páginas, os bundles estáticos do Next.js, os arquivos do MediaPipe e o dicionário local já na primeira instalação.
- **Sem telemetria:** nenhuma ferramenta de rastreamento ou analytics é incluída. Provedores externos de voz são desativados por padrão e exigem opt-in explícito com aviso LGPD.

---

## 🧪 Testes e qualidade

O projeto conta com CI configurado em [`.github/workflows/ci.yml`](.github/workflows/ci.yml) executando:
- Verificação estática (**ESLint** e **TypeScript**)
- **23 testes unitários** cobrindo mapeamento de olhar, alertas de qualidade, máquina de estados do teclado, predição de palavras e validação/segurança de perfis
- **Testes E2E e acessibilidade automática** com **Playwright + `@axe-core/playwright`** (WCAG 2.2 AA) nas telas `/` e `/cuidador`

---

## 🗺️ Roadmap

| Fase | Status | Escopo |
|---|---|---|
| **Fase 1 — MVP** | ✅ Concluída | Interface 1×3/2×3, rastreamento local por webcam, teclado 100% pelo olhar, predição pt-BR, calibração guiada, alarme de ajuda, painel do cuidador com PIN/QR/JSON e PWA offline |
| **Fase 2 — Escrita rápida e símbolos** | 🔜 Planejada | Varredura automática (botão único/piscada), pictogramas (ARASAAC/OpenSymbols), temas/alto contraste adicionais, escala de dor 0–10 com mapa do corpo |
| **Fase 3 — Autonomia e integração** | 📋 Futura | Mensagens, controle do computador, casa inteligente, rastreadores dedicados, Piper WASM no navegador, modo conversa e consulta |
| **Fase 4 — Personalização avançada** | 📋 Futura | Sugestão de frases com IA (sempre com confirmação), banco de voz, adaptação à fadiga ocular |
| **Fase 5 — Comunidade** | 📋 Futura | Tutoriais em vídeo/Libras, biblioteca de perfis compartilháveis e tradução |

Consulte o mapa completo em [`PROJETO.MD`](PROJETO.MD) e o resumo técnico em [`relatorio.md`](relatorio.md).

---

## 🤝 Como contribuir

Contribuições de **pessoas usuárias de CAA, familiares, cuidadores, fonoaudiólogos, terapeutas ocupacionais, designers e desenvolvedores** são muito bem-vindas!

- Leia o [Guia de Contribuição](CONTRIBUTING.md) (inclui modelo para relatos de acessibilidade)
- Confira o [Código de Conduta](CODE_OF_CONDUCT.md)

---

## 📄 Licença

Distribuído sob a licença **MIT**. Veja [`LICENSE`](LICENSE) para mais detalhes.
