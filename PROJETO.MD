# Comunicação pelo Olhar — Mapa completo do projeto

> **Objetivo:** criar um programa **gratuito, aberto e acessível a todos** que permita a pessoas com paralisia e sem fala **escrever usando o movimento dos olhos** e **ouvir o texto falado em voz alta**.

Este documento reúne tudo o que dá para fazer: ideias, tecnologias, arquitetura, cuidados, plano em fases e projetos existentes para aproveitar. Use como um mapa e escolha o que entra primeiro.

---

## Sumário

1. [Princípios do projeto](#1-princípios-do-projeto)
2. [Quem vai usar](#2-quem-vai-usar)
3. [Formas de entrada (além do olhar)](#3-formas-de-entrada-além-do-olhar)
4. [Rastreamento do olhar: opções técnicas](#4-rastreamento-do-olhar-opções-técnicas)
5. [Como a pessoa "clica" com os olhos](#5-como-a-pessoa-clica-com-os-olhos)
6. [Interfaces de escrita](#6-interfaces-de-escrita)
7. [Predição de texto e inteligência artificial](#7-predição-de-texto-e-inteligência-artificial)
8. [Síntese de voz (o programa falando)](#8-síntese-de-voz-o-programa-falando)
9. [Funcionalidades de comunicação no dia a dia](#9-funcionalidades-de-comunicação-no-dia-a-dia)
10. [Acessibilidade universal e baixo custo](#10-acessibilidade-universal-e-baixo-custo)
11. [Arquitetura técnica sugerida](#11-arquitetura-técnica-sugerida)
12. [Calibração e estabilidade](#12-calibração-e-estabilidade)
13. [Privacidade, segurança e ética](#13-privacidade-segurança-e-ética)
14. [Plano de desenvolvimento em fases](#14-plano-de-desenvolvimento-em-fases)
15. [Testes com usuários reais](#15-testes-com-usuários-reais)
16. [Projetos existentes para estudar ou reaproveitar](#16-projetos-existentes-para-estudar-ou-reaproveitar)
17. [Parcerias, financiamento e sustentabilidade](#17-parcerias-financiamento-e-sustentabilidade)
18. [Riscos e limitações](#18-riscos-e-limitações)
19. [Ideias para o futuro](#19-ideias-para-o-futuro)
20. [Primeiros passos e decisões pendentes](#20-primeiros-passos-e-decisões-pendentes)
21. [Referências](#21-referências)

---

## 1. Princípios do projeto

| Princípio | O que significa na prática |
|---|---|
| **Gratuito e de código aberto** | Sem assinatura, sem anúncios, licença aberta (MIT, Apache 2.0 ou GPL). Qualquer pessoa pode usar, estudar e melhorar. |
| **Funciona com o que a pessoa já tem** | Celular ou notebook comum com câmera. Hardware especial (rastreador ocular) é opcional, nunca obrigatório. |
| **Funciona offline** | Muita gente não tem internet estável. O núcleo (escrever + falar) deve funcionar sem conexão. |
| **Pensado com os usuários, não só para eles** | Pessoas com deficiência, familiares, cuidadores, fonoaudiólogos e terapeutas ocupacionais participam desde o início. |
| **Tolerante a erros** | O olhar é impreciso e cansa. A interface deve perdoar erros, permitir desfazer e nunca punir a pessoa. |
| **Rápido para comunicar o essencial** | Antes de escrever frases longas: "estou com dor", "preciso de ajuda", "sim", "não" em um ou dois olhares. |
| **Privacidade por padrão** | Vídeo do rosto e texto digitado ficam no aparelho. |
| **Configurável pelo cuidador, simples para o usuário** | A pessoa que usa vê pouca coisa; quem ajuda tem um painel de configuração à parte. |

---

## 2. Quem vai usar

Diferentes condições levam à necessidade de comunicação alternativa. Cada uma tem características próprias que afetam o design:

| Perfil | Pontos de atenção para o design |
|---|---|
| **ELA (esclerose lateral amiotrófica)** | Condição progressiva: o programa precisa se adaptar com o tempo (de teclado/mouse até só olhar). Fadiga, olho seco e perda de voz gradual. Vale considerar **banco de voz** antes de perder a fala. |
| **AVC (derrame)** | Pode haver afasia (dificuldade de linguagem) além da paralisia. Símbolos e imagens ajudam mais que texto. Pode haver perda de campo visual de um lado. |
| **Lesão medular alta** | Geralmente a cognição e a fala podem estar preservadas ou parcialmente. Pode usar voz, cabeça, olhar. |
| **Paralisia cerebral** | Movimentos involuntários da cabeça. Rastreamento precisa tolerar movimento. Muitos usuários desde crianças: considerar símbolos e vocabulário infantil. |
| **Síndrome do encarceramento (locked-in)** | Olhos e piscadas podem ser o único canal. Prioridade máxima: sim/não confiável e varredura simples. |
| **Guillain-Barré, distrofias, outras** | Condições temporárias ou progressivas. Precisa ser fácil de ligar e desligar e de reconfigurar. |
| **Crianças** | Interface lúdica, símbolos, frases curtas, apoio de pais e escola. |
| **Idosos** | Letras grandes, poucas opções, tolerância a tremores e a baixa familiaridade com tecnologia. |

> **Importante:** o ideal é que o programa tenha **perfis** (ex.: "Modo símbolos", "Modo letras", "Modo só sim/não") e que cada pessoa encontre o seu, em vez de uma interface única.

---

## 3. Formas de entrada (além do olhar)

Nem todo mundo consegue usar o olhar o tempo todo. Quanto mais formas de entrada, mais gente o programa alcança. Todas devem ser combináveis com a mesma interface:

| Entrada | Como funciona | Observações |
|---|---|---|
| **Olhar (posição)** | Estima para onde a pessoa olha na tela | Foco principal do projeto |
| **Olhar (direção)** | Reconhece olhar para esquerda, direita, cima, baixo | Muito mais robusto com câmera comum; poucas opções por tela |
| **Piscada** | Piscada longa = selecionar; duas piscadas = voltar | Precisa distinguir piscada voluntária da involuntária pelo tempo |
| **Movimento de cabeça** | Inclinar ou girar move o cursor | Útil para quem tem algum controle do pescoço |
| **Expressões faciais** | Levantar sobrancelha, abrir a boca, sorrir | Câmera comum consegue detectar várias expressões |
| **Botão único (switch)** | Um botão físico, de qualquer parte do corpo, aciona a varredura | Padrão consagrado em tecnologia assistiva |
| **Dois botões** | Um avança, outro seleciona | Mais rápido que botão único |
| **Sopro e sucção (sip-and-puff)** | Canudo com sensor | Requer hardware simples |
| **Voz parcial** | Sons, palavras soltas ou comandos curtos | Útil em fases iniciais de algumas condições |
| **Toque** | Para quem ainda mexe um dedo | Mesma interface funciona no celular |
| **Sinais musculares (EMG)** | Sensores detectam contrações mínimas | Futuro / hardware dedicado |
| **Interface cérebro-computador (BCI)** | Sinais cerebrais | Pesquisa; fora do escopo inicial |

---

## 4. Rastreamento do olhar: opções técnicas

### 4.1 Câmera comum (webcam / câmera do celular)

**Vantagem:** qualquer pessoa já tem. **Desvantagem:** precisão limitada.

| Ferramenta | O que faz | Observações |
|---|---|---|
| **WebGazer.js** | Biblioteca JavaScript de código aberto que estima o ponto da tela olhado, usando a webcam e calibração por cliques/olhares | Estudos relatam erro em torno de **4 a 5 graus**, piorando com movimentos de cabeça e pouca luz |
| **MediaPipe Face Landmarker** (Google) | Detecta pontos do rosto, olhos, pálpebras e íris em tempo real, no navegador ou no Android | **Atenção:** o modelo localiza a íris, mas **não diz sozinho para onde a pessoa está olhando**. A estimativa do olhar precisa ser construída por cima |
| **TensorFlow.js face-landmarks-detection** | Mesma família, com pontos de íris e pálpebra | Útil para detectar piscadas e direção aproximada |
| **Modelos de gaze estimation (deep learning)** | Redes neurais treinadas para prever o olhar | Mais precisos, mas mais pesados; avaliar para fase avançada |

**O que o erro de 4–5° significa na prática** (estimativa por trigonometria):
a 50 cm da tela, 1° equivale a cerca de 0,9 cm. Um erro de 4–5° é, portanto, **de 3,5 a 4,5 cm**. Conclusão: os botões precisam ser **grandes** (idealmente 6 a 8 cm ou mais) e **poucos por tela** (por exemplo, grade de 2×3 ou 3×3 em um notebook).

### 4.2 Rastreadores oculares dedicados

Dispositivos com infravermelho, bem mais precisos e estáveis, usados em tecnologia assistiva profissional.

- Funcionam melhor com luz variável e pequenos movimentos de cabeça.
- Custo varia bastante; existem opções de baixo custo para computadores, mas a oferta muda com frequência (alguns modelos populares foram descontinuados). **Pesquise o que está à venda e é compatível antes de recomendar um modelo.**
- O programa deve ter uma **camada de entrada abstrata**: o rastreador (webcam, dispositivo dedicado, mouse simulado) só entrega "x, y e confiança", e o resto do programa não precisa saber de onde vem.
- Muitos rastreadores aparecem para o sistema operacional como um "mouse". Se o programa funcionar bem com **mouse + dwell**, ele já funciona com eles.

### 4.3 Abordagem recomendada: dois níveis

1. **Nível 1 (para todos):** câmera comum + interface de baixa precisão (poucas zonas grandes, seleção em duas etapas, varredura como alternativa).
2. **Nível 2 (para quem tem hardware):** rastreador dedicado, interface mais densa (teclado completo) e maior velocidade.

---

## 5. Como a pessoa "clica" com os olhos

Olhar para algo não é o mesmo que querer selecioná-lo. O problema clássico se chama **"toque de Midas"**: tudo que você olha vira clique. Soluções:

| Método | Descrição | Prós | Contras |
|---|---|---|---|
| **Permanência (dwell)** | Manter o olhar por ~0,8 a 1,5 s sobre o botão; um anel de progresso mostra o tempo | Simples, sem hardware extra | Cansativo; seleções acidentais |
| **Piscada voluntária** | Olhar para o alvo e piscar por mais tempo que o normal | Rápido | Piscadas involuntárias, olho seco, pálpebras caídas |
| **Varredura automática** | O programa destaca cada opção em sequência; a pessoa confirma com uma piscada, olhar ou botão | Funciona mesmo com pouquíssimo controle e baixa precisão | Mais lento |
| **Varredura por grupos (linha/coluna)** | Primeiro escolhe a linha, depois a coluna | Muito mais rápido que a varredura simples | Exige entender o esquema |
| **Gestos de olhar** | Olhar para esquerda/direita para navegar, para cima para confirmar | Robusto com câmera comum | Poucos comandos, precisa aprender |
| **Seleção em duas etapas** | 1º: escolhe o grupo de letras; 2º: escolhe a letra | Perdoa erros de precisão | Mais passos |
| **Confirmação** | Alvo selecionado pede "confirmar?" apenas para ações críticas (ex.: apagar tudo, enviar mensagem) | Evita acidentes | Mais passos |

**Configurações essenciais:** tempo de dwell ajustável, tamanho dos botões, modo de seleção e sons/vibração de feedback. Tudo configurável pelo cuidador e salvo por perfil.

**Boas práticas:**
- Sempre mostrar **feedback visual claro** do que está em foco e do progresso da seleção.
- Botão **"Pausar o rastreamento"** (olhar para um canto) para a pessoa descansar sem selecionar nada.
- **Desfazer** e **apagar última palavra** sempre à vista e fáceis de acionar.
- Evitar colocar botões destrutivos perto de botões muito usados.

---

## 6. Interfaces de escrita

### 6.1 Tipos de teclado

| Tipo | Ideia | Quando usar |
|---|---|---|
| **QWERTY na tela** | Teclado familiar | Quem já digitava; precisa de boa precisão |
| **Ordem alfabética ou por frequência** | Letras mais usadas em posições mais fáceis | Quando a precisão é média |
| **Teclado em grupos** | Ex.: 6 a 9 grupos grandes de letras; depois escolhe a letra | Baixa precisão (câmera comum) |
| **Teclado com varredura** | Linhas e colunas destacadas | Controle mínimo ou um único botão |
| **Dasher** | Letras "fluem" em direção ao cursor; escrever é navegar | Funciona bem com entrada ruidosa; curva de aprendizado alta |
| **Pictogramas/símbolos** | Imagens representam palavras e conceitos | Afasia, crianças, quem não lê ou prefere símbolos |
| **Modo sim/não** | Duas opções gigantes | Fase inicial ou condição muito grave |

### 6.2 Telas e organização

- **Tela inicial minimalista:** Sim, Não, Preciso de ajuda, Escrever, Frases.
- **Frases rápidas por categoria:** necessidades (água, banheiro, posição), dor/saúde, emoções, família, saudações, perguntas úteis.
- **Frases personalizadas:** a família e o usuário podem adicionar frases, nomes de pessoas, apelidos, gírias, expressões regionais.
- **Histórico:** reutilizar frases já ditas com um olhar.
- **Barra de texto grande** no topo, com o que está sendo escrito.
- **Teclado de números e pontuação** em tela separada.
- **Emojis** e expressões para conversa informal.
- **Modo noturno/baixa luz:** quarto de hospital ou cama exige tela suave.

### 6.3 Escrever menos, comunicar mais

Escrever com os olhos é lento, muito mais lento que falar. Então o foco precisa ser **reduzir o número de seleções**:

- Autocompletar palavras e frases.
- Abreviações (ex.: "bd" → "bom dia"), criadas pelo usuário.
- Frases mais usadas no topo, conforme horário e contexto.
- Palavras do dia a dia (nomes de familiares, remédios, lugares) priorizadas.

---

## 7. Predição de texto e inteligência artificial

### 7.1 Predição clássica (leve e offline)

- **Modelos de n-gramas** treinados em português do Brasil.
- **Dicionário pessoal** que aprende as palavras do usuário.
- Sugestão de **próxima palavra** e de **conclusão da palavra** (primeiras letras).
- Ordenação por frequência de uso do próprio usuário.
- Funciona em celular simples, sem internet.

### 7.2 Modelos de linguagem (IA generativa)

Podem multiplicar a velocidade de comunicação, mas exigem cuidado:

| Ideia | Como funciona | Cuidados |
|---|---|---|
| **Palavras-chave → frase completa** | A pessoa seleciona "água, frio, quarto" e a IA propõe "Está frio no quarto, pode me trazer um cobertor e água?" | Sempre mostrar **várias opções** e deixar a pessoa escolher ou recusar. A IA não pode falar por ela sem aprovação |
| **Respostas rápidas** | O programa ouve a pergunta de quem conversa (reconhecimento de fala) e sugere respostas curtas | Privacidade do áudio; erros de reconhecimento |
| **Estilo pessoal** | O modelo aprende como a pessoa escreve (formal, brincalhão, gírias) | Dados ficam no aparelho |
| **Correção automática** | Corrige letras erradas por imprecisão do olhar (ex.: "olá" digitado como "plá") | Pode errar nomes próprios e termos pessoais |
| **Modelo local pequeno** | Roda no aparelho sem internet | Exige hardware razoável; começar com n-gramas |

> **Regra de ouro:** a IA **sugere**, a pessoa **decide**. Nada deve ser falado por ela sem confirmação.

---

## 8. Síntese de voz (o programa falando)

### 8.1 Opções

| Opção | Vantagens | Limitações |
|---|---|---|
| **Web Speech API (`speechSynthesis`)** do navegador | Já vem no navegador, sem instalar nada, grátis | A qualidade e as vozes disponíveis dependem do sistema/dispositivo. Testar pt-BR em Android, iOS, Windows e Linux |
| **Voz do sistema operacional** (Android, iOS, Windows) | Boa qualidade em muitos aparelhos | Varia por aparelho |
| **Piper TTS** (neural, local) | Vozes naturais, **100% offline**, existem vozes em pt-BR; há versões que rodam no navegador via WebAssembly | Verificar a **licença de cada voz** antes de redistribuir; tamanho dos modelos |
| **eSpeak-NG** | Muito leve | Voz robótica |
| **APIs de nuvem** (Google, Azure, Amazon, ElevenLabs etc.) | Vozes muito naturais | Exigem internet, podem ter custo e enviam o texto para fora, o que pesa na privacidade |

**Recomendação:** começar com `speechSynthesis` (zero custo e zero instalação) e oferecer Piper como opção offline de qualidade.

### 8.2 Recursos de fala

- Escolha de voz (masculina, feminina, infantil) e **sotaque brasileiro**.
- Controle de **velocidade, tom e volume**.
- **Falar enquanto escreve:** falar cada palavra completada, a pedido da pessoa.
- **Falar frase pronta** com um único olhar.
- **Fila de fala** e botão **"Parar"** sempre visível.
- **Som de chamada** ("tenho algo a dizer"): um sinal sonoro para chamar a atenção antes de falar.
- **Saída de áudio externa**: caixa de som, Bluetooth, ou saída que alcance o outro cômodo.
- **Voz personalizada (banco de voz):** gravar a própria voz antes de perdê-la e criar uma voz sintética parecida. É um recurso sensível; veja a [seção 13](#13-privacidade-segurança-e-ética).

### 8.3 Exemplo mínimo de fala no navegador

```javascript
function falar(texto) {
  const fala = new SpeechSynthesisUtterance(texto);
  fala.lang = "pt-BR";
  fala.rate = 0.95;   // velocidade
  fala.pitch = 1.0;   // tom
  fala.volume = 1.0;  // volume

  // Tenta usar uma voz em português do Brasil, se existir
  const voz = speechSynthesis.getVoices().find(v => v.lang === "pt-BR");
  if (voz) fala.voice = voz;

  speechSynthesis.cancel(); // evita fila acumulada
  speechSynthesis.speak(fala);
}
```

### 8.4 Exemplo conceitual de seleção por permanência (dwell)

```javascript
const TEMPO_DWELL_MS = 1200;
let alvoAtual = null;
let inicioOlhar = 0;

function aoReceberOlhar(x, y) {
  const alvo = document.elementFromPoint(x, y)?.closest("[data-selecionavel]");

  if (alvo !== alvoAtual) {          // mudou de botão: reinicia
    alvoAtual = alvo;
    inicioOlhar = performance.now();
    return;
  }
  if (!alvoAtual) return;

  const progresso = (performance.now() - inicioOlhar) / TEMPO_DWELL_MS;
  mostrarProgresso(alvoAtual, Math.min(progresso, 1)); // anel de progresso

  if (progresso >= 1) {
    selecionar(alvoAtual);           // dispara a ação
    alvoAtual = null;                // exige sair e voltar para repetir
  }
}
```

---

## 9. Funcionalidades de comunicação no dia a dia

### 9.1 Essenciais (primeiro)

- **Sim / Não / Talvez / Não sei.**
- **Pedir ajuda / chamar cuidador** com alerta sonoro alto e visual.
- **Necessidades básicas:** água, comida, banheiro, mudar de posição, calor/frio, luz, remédio.
- **Dor:** escala de 0 a 10 e mapa do corpo para indicar onde dói.
- **Escrever livremente e falar.**
- **Frases personalizadas** (nomes, remédios, rotinas).

### 9.2 Comunicação com o mundo

- Enviar **mensagens** (WhatsApp, Telegram, SMS, e-mail) por atalhos do sistema ou integração.
- **Ligar para contatos** favoritos.
- **Modo conversa presencial:** tela espelhada para o interlocutor ler, texto grande virado para quem conversa.
- **Modo consulta médica:** perguntas e respostas prontas, histórico de sintomas e lista de medicamentos.
- **Ditado para o interlocutor:** quem conversa fala e o texto aparece para a pessoa responder rápido.

### 9.3 Autonomia

- **Controle do computador:** mouse por olhar, rolagem, clicar, arrastar, abrir aplicativos.
- **Casa inteligente:** luz, TV, ventilador, cortina, porta, campainha, via Home Assistant, Alexa, Google Home ou IR.
- **Entretenimento:** música, vídeos, livros, jogos acessíveis.
- **Leitura:** ler livros e notícias com o olhar para virar páginas.
- **Redes sociais e navegação na web.**

> ⚠️ **Segurança:** o programa **não substitui** um sistema de emergência profissional (campainha de enfermagem, alarme médico, telefone de emergência). Deve ser tratado como **complemento**, nunca como a única via de socorro.

---

## 10. Acessibilidade universal e baixo custo

### 10.1 Acessibilidade da própria interface

Seguir as diretrizes **WCAG 2.2** (nível AA como mínimo) e ir além delas para usuários de olhar:

- **Contraste alto** e **temas** (claro, escuro, alto contraste, daltonismo).
- **Texto e botões grandes e ajustáveis.**
- **Fontes legíveis** e opção de fonte para dislexia.
- **Sem limite de tempo rígido**; tempos ajustáveis.
- **Sem movimentos bruscos** ou animações que causem desconforto; respeitar a configuração do sistema de "reduzir movimento".
- **Compatível com leitores de tela** nos menus do cuidador.
- **Navegação por teclado completa** para o modo de configuração.
- **Tela inicial sem dependência de texto:** ícones, voz e cores.
- Interface em **português do Brasil primeiro** e preparada para **outros idiomas** (i18n), inclusive **Libras** em vídeos de ajuda.
- **Tutoriais curtos em vídeo, em áudio e em texto simples**.

### 10.2 Posições e ambientes reais

- Uso **deitado na cama** (tela acima do rosto) ou **na cadeira de rodas**.
- Suportes e posição da câmera: documentar com fotos como montar com material barato.
- **Orientação retrato ou paisagem**, tela cheia.
- Iluminação ruim, luz de janela atrás, quarto escuro.
- Pessoas de **óculos**, com **pálpebra caída (ptose)**, **olho seco**, **nistagmo** ou **estrabismo**: alertas e ajustes específicos.
- Detecção de **fadiga ocular** com sugestão de pausas.

### 10.3 Baixo custo e acesso amplo

- **Aplicativo web progressivo (PWA):** instala sem loja, roda em qualquer navegador moderno e funciona offline.
- **Roda em celulares Android básicos** e computadores antigos, com modo leve.
- **Sem conta obrigatória e sem login.**
- **Consumo baixo de dados e de bateria.**
- **Guia de montagem barato** (suporte de celular, braço articulado, luz de apoio).
- **Documentação aberta** para que escolas, ONGs e famílias possam adaptar e ensinar.
- **Exportação e importação do perfil** (frases, vocabulário, configurações) em arquivo, para trocar de aparelho.

---

## 11. Arquitetura técnica sugerida

### 11.1 Visão geral

```mermaid
flowchart LR
    A[Câmera ou rastreador] --> B[Detecção de rosto e olhos]
    B --> C[Estimativa do olhar e piscadas]
    C --> D[Filtro de suavização]
    D --> E[Mapeamento para alvos na tela]
    E --> F[Seleção: dwell, piscada, varredura]
    F --> G[Editor de texto e frases]
    G --> H[Predição de texto]
    G --> I[Síntese de voz]
    G --> J[Mensagens e integrações]
    K[Perfil e configurações] --> E
    K --> F
    K --> H
    K --> I
```

### 11.2 Camadas

| Camada | Responsabilidade |
|---|---|
| **Entrada** | Abstração de dispositivos: webcam, rastreador dedicado, mouse, botão, teclado, toque |
| **Rastreamento** | Detecção de olhos, íris, pálpebras; cálculo de olhar e piscadas |
| **Filtro** | Suavização (média móvel, filtro de Kalman, filtro 1€) para reduzir tremor |
| **Interação** | Alvos, dwell, varredura, feedback visual e sonoro |
| **Aplicação** | Teclado, frases, símbolos, tela inicial, modo cuidador |
| **Linguagem** | Predição, abreviações, IA opcional |
| **Voz** | Síntese de fala, fila, controle de voz |
| **Dados** | Perfis, vocabulário, histórico (armazenamento local) |
| **Integrações** | Mensagens, casa inteligente, controle do sistema |

### 11.3 Plataformas possíveis

| Plataforma | Prós | Contras |
|---|---|---|
| **PWA (HTML + JavaScript)** | Multiplataforma, sem loja, offline, atualização fácil, MediaPipe e WebGazer disponíveis | Acesso limitado a recursos do sistema (controlar outros apps, mouse global) |
| **Android nativo (Kotlin)** | Câmera e desempenho melhores, serviços de acessibilidade do Android, MediaPipe nativo | Só Android; distribuição por loja ou APK |
| **Desktop (Electron, Tauri ou Python)** | Pode controlar o mouse do sistema e outros programas | Instalação; mais pesado |
| **iOS** | Alcance em iPhone e iPad | Restrições da Apple; o iPad já tem recursos de controle por olhar do próprio sistema |

**Recomendação:** começar por uma **PWA** (maior alcance, menor custo, protótipo rápido) e depois avaliar um aplicativo **Android** e/ou **desktop** para controlar o computador inteiro.

### 11.4 Tecnologias candidatas

- **Visão computacional:** MediaPipe (Face Landmarker), TensorFlow.js, WebGazer.js, OpenCV.js.
- **Interface:** HTML/CSS/JS puro, ou React/Svelte/Vue; foco em leveza.
- **Voz:** Web Speech API, Piper (WASM), vozes do sistema.
- **Armazenamento local:** IndexedDB, `localStorage` e arquivos exportáveis.
- **Offline:** Service Workers.
- **Predição:** n-gramas próprios; opcionalmente modelo local pequeno.
- **Testes:** Playwright/Cypress para a interface; testes manuais com usuários reais.

---

## 12. Calibração e estabilidade

O olhar por câmera comum é a parte mais difícil. Pontos de atenção:

- **Calibração simples e rápida:** de 5 a 9 pontos, com instruções por voz e imagem. A pessoa ou o cuidador devem conseguir refazê-la facilmente.
- **Recalibração leve contínua:** corrigir a deriva usando seleções confirmadas (quando a pessoa acerta um botão, o sistema aprende).
- **Alertas de qualidade:** "rosto muito longe", "pouca luz", "cabeça fora do enquadramento".
- **Tolerância a movimento de cabeça:** compensar pela posição do rosto.
- **Suavização com cuidado:** muita suavização deixa o cursor lento; pouca deixa tremido. Tornar ajustável.
- **Zona morta e magnetismo:** o cursor "gruda" levemente nos botões para facilitar acertos.
- **Detecção de perda do rosto:** pausar o rastreamento e avisar, em vez de selecionar coisas por acidente.
- **Perfis de calibração salvos** por pessoa, posição e ambiente (cama, cadeira, mesa).
- **Modo de diagnóstico** para o cuidador ver como o sistema "enxerga" a pessoa.

---

## 13. Privacidade, segurança e ética

Dados de saúde e comunicação pessoal são **extremamente sensíveis**.

- **LGPD:** dados de saúde são dados pessoais sensíveis. Planejar desde o início consentimento, finalidade, minimização de dados e direito de exclusão.
- **Processamento local:** o vídeo do rosto **nunca deve sair do aparelho**. Idealmente nem é gravado.
- **Texto digitado, frases e histórico** ficam no dispositivo, preferencialmente criptografados e com opção de apagar tudo.
- **Sem telemetria por padrão.** Se houver coleta de uso para melhorar o programa, deve ser opcional, anônima e explicada em linguagem simples.
- **Integrações com nuvem (IA, vozes) só com aviso claro** e consentimento do usuário ou responsável.
- **Controle de quem acessa:** modo cuidador protegido por PIN para não alterar configurações sem querer.
- **Banco de voz e voz clonada:** exigem **consentimento explícito e documentado** da própria pessoa, armazenamento seguro e proteção contra uso indevido.
- **A pessoa fala por si:** o programa nunca envia mensagens, nem fala, nem toma decisões sem confirmação.
- **Linguagem respeitosa:** evitar termos que tratem a pessoa como "paciente" ou "vítima" dentro da interface.
- **Software e saúde:** se o programa passar a fazer promessas clínicas (diagnóstico, monitoramento), pode se enquadrar como software de dispositivo médico e exigir regularização na **ANVISA**. Para um software apenas de comunicação, vale **confirmar com especialista regulatório** antes de lançar.

---

## 14. Plano de desenvolvimento em fases

### Fase 0 — Descoberta (antes de programar)
- Conversar com **pessoas que usam** comunicação alternativa e com familiares.
- Conversar com **fonoaudiólogos, terapeutas ocupacionais e fisioterapeutas** com experiência em tecnologia assistiva.
- Observar como a comunicação acontece hoje (pranchas de letras, piscadas, apps).
- Definir **um perfil prioritário** de usuário para o primeiro protótipo.
- Definir **metas de sucesso** (ex.: "comunicar sim/não e 10 necessidades básicas em menos de 5 segundos").

### Fase 1 — MVP (protótipo mínimo usável)
- PWA com **interface de poucos botões grandes**.
- Câmera comum com **detecção de olhar aproximada** (zonas) e **seleção por permanência**.
- **Sim / Não / Ajuda** e **frases rápidas** por categoria.
- **Teclado em grupos** com seleção em duas etapas.
- **Fala com `speechSynthesis` em pt-BR.**
- **Calibração básica** e **modo cuidador** com configurações essenciais.
- Funciona **offline**.

### Fase 2 — Escrita mais rápida
- **Predição de palavras** em português.
- **Frases e vocabulário personalizados** e histórico.
- **Piscada** como forma alternativa de seleção.
- **Varredura** (botão único ou piscada).
- **Pictogramas** (ARASAAC / OpenSymbols, verificando licenças).
- **Temas e acessibilidade visual.**
- Exportar e importar perfil.

### Fase 3 — Autonomia e integração
- **Mensagens** (WhatsApp, e-mail, SMS) e chamadas.
- **Controle do computador** (mouse por olhar).
- **Casa inteligente.**
- Suporte a **rastreadores oculares dedicados.**
- **Voz offline de alta qualidade** (Piper).
- Modo conversa e modo consulta médica.

### Fase 4 — Inteligência e personalização
- **Palavras-chave → frases** com IA, sempre com confirmação.
- **Respostas rápidas** a partir da fala do interlocutor.
- **Banco de voz** e voz personalizada.
- **Adaptação automática** ao cansaço, hora do dia e ambiente.
- Versão **Android nativa** e/ou **desktop**.

### Fase 5 — Comunidade
- Documentação aberta, tutoriais, vídeos (com Libras).
- Biblioteca de **perfis e frases compartilháveis** (sem dados pessoais).
- **Tradução** para outros idiomas.
- Rede de voluntários e parceiros.

---

## 15. Testes com usuários reais

Nada substitui testar com quem vai usar. Sugestões:

- **Testes de usabilidade com usuários e terapeutas** desde o primeiro protótipo, em sessões curtas para evitar fadiga.
- **Medir:** tempo para selecionar um botão, taxa de erros, palavras por minuto, esforço percebido, cansaço ocular e satisfação.
- **Testar em condições reais:** cama, cadeira, luz fraca, luz forte, óculos, diferentes tons de pele e formatos de olho (importante para evitar viés dos modelos de visão).
- **Testar em aparelhos modestos:** celulares básicos e computadores antigos.
- **Testar com cuidadores:** a configuração é fácil? Dá para refazer a calibração sozinho?
- **Testes de acessibilidade automáticos** (Lighthouse, axe) e **revisão manual**.
- **Registrar tudo** em um diário de aprendizados para orientar as próximas versões.
- **Ética em pesquisa:** se for publicar resultados ou fazer pesquisa formal, passar por comitê de ética (no Brasil, Plataforma Brasil / CEP).

---

## 16. Projetos existentes para estudar ou reaproveitar

Antes de construir tudo do zero, vale estudar (e talvez **contribuir** ou **fazer fork**) projetos abertos que já resolvem partes do problema:

| Projeto | O que é | Por que olhar |
|---|---|---|
| **OptiKey** | Teclado na tela gratuito e de código aberto para **Windows**, feito para quem tem limitações graves de fala e movimento (como ELA). Funciona com rastreadores oculares de baixo custo, e também com mouse ou webcam | Referência de design, seleção por permanência e funcionalidades. Há suporte a quadros de símbolos |
| **AsTeRICS Grid** | Aplicativo web de código aberto de **comunicação aumentativa e alternativa (CAA)**, PWA que funciona offline e em vários dispositivos. Aceita entradas como clique, varredura, teclado, botões, rastreamento ocular e de cabeça. Integra símbolos ARASAAC e OpenSymbols | **Melhor ponto de partida** para um projeto web, tem muito do que se precisa |
| **Cboard** | Aplicativo web aberto de comunicação por símbolos | Estudar organização por pictogramas e múltiplos idiomas (verificar estado atual do projeto) |
| **Dasher** | Teclado aberto em que se escreve "navegando"; funciona muito bem com entradas ruidosas como rastreadores oculares | Inspiração para entradas imprecisas |
| **WebGazer.js** | Biblioteca JavaScript aberta de rastreamento ocular por webcam, que se autocalibra com a interação do usuário | Protótipo rápido de olhar por webcam |
| **MediaPipe (Google)** | Detecção de rosto, olhos e íris em tempo real, no navegador e no celular | Base para detecção de piscadas e direção do olhar |
| **Project Gameface (Google)** | Controle do cursor por expressões faciais e movimento de cabeça (de código aberto) | Inspiração para entradas por cabeça e expressões (verificar estado atual) |
| **Piper TTS** | Síntese de voz neural local, com vozes em português do Brasil | Fala offline de qualidade (verificar licenças das vozes) |
| **ARASAAC / OpenSymbols** | Bancos de pictogramas para comunicação | Símbolos (verificar termos de uso/licença) |

> **Dica estratégica:** muitas vezes o maior impacto vem de **melhorar um projeto aberto existente** (por exemplo, adicionar um bom modo de olhar por webcam e vozes em pt-BR ao AsTeRICS Grid) em vez de criar tudo novo. Avalie as duas rotas: **criar do zero** ou **contribuir/estender**.

---

## 17. Parcerias, financiamento e sustentabilidade

### 17.1 Parcerias úteis

- **Universidades** (computação, fonoaudiologia, terapia ocupacional, design, engenharia biomédica) para pesquisa, estudantes e testes.
- **Associações de pacientes** (por exemplo, associações de ELA, AVC, paralisia cerebral e de pessoas com deficiência).
- **Hospitais e centros de reabilitação** públicos e filantrópicos.
- **Centros de tecnologia assistiva** e **laboratórios de tecnologia assistiva** de universidades e institutos.
- **Comunidade open source** e grupos de acessibilidade.
- **Empresas** dispostas a doar equipamentos (câmeras, suportes, tablets) ou horas de desenvolvimento.

> Pesquise os contatos e programas atuais na sua região antes de procurar parcerias.

### 17.2 Financiamento

- Editais de **fomento à pesquisa e à inovação** (agências estaduais e federais).
- **Financiamento coletivo** e doações recorrentes.
- Prêmios de **inovação social** e **tecnologia assistiva**.
- **Programas de software livre e acessibilidade** de grandes empresas e fundações.
- Modelo possível: **software 100% gratuito**, com **serviços opcionais** (treinamento, instalação, suporte a instituições), sem cobrar de quem usa.

### 17.3 Licença e governança

- Licença permissiva (**MIT / Apache 2.0**) para máxima adoção, ou **copyleft (GPL / AGPL)** para garantir que melhorias continuem abertas.
- Verificar a **compatibilidade de licenças** de bibliotecas, vozes, símbolos e modelos.
- Documentar em **português e inglês** para atrair colaboradores.
- Ter um **código de conduta**, guia de contribuição e uma forma clara de reportar problemas de acessibilidade.

---

## 18. Riscos e limitações

| Risco | Como reduzir |
|---|---|
| **Câmera comum é imprecisa** | Interface de baixa precisão (botões grandes, duas etapas), varredura como alternativa, suporte a hardware dedicado depois |
| **Fadiga ocular e cansaço** | Pausas, modo de economia de esforço, muitas frases prontas, predição |
| **Seleções acidentais** | Tempo de permanência ajustável, confirmação em ações críticas, botão de pausa |
| **Condições médicas que afetam os olhos** (pálpebra caída, olho seco, nistagmo etc.) | Vários modos de entrada, ajuste fino, orientação de profissionais de saúde |
| **Viés dos modelos de visão** (cor de pele, formato dos olhos, iluminação, óculos) | Testar com pessoas diversas, medir erros por grupo, documentar limitações |
| **Dependência excessiva do software em situação de risco** | Deixar claro que não substitui alarme de emergência ou cuidado humano |
| **Navegadores mudam e APIs mudam** | Manter dependências atualizadas, testes automáticos e alternativas |
| **Vozes e símbolos com licenças restritivas** | Checar licenças antes de incluir; permitir que o usuário escolha as próprias |
| **Projeto depender de uma pessoa só** | Documentar bem, abrir a comunidade e distribuir responsabilidades |
| **Expectativa irreal** | Ser transparente: o programa ajuda a comunicar, mas é mais lento que a fala e exige treino |

---

## 19. Ideias para o futuro

- **Interface cérebro-computador (BCI)** para quem perde o controle dos olhos.
- **Óculos com rastreamento ocular embutido**, mais precisos e portáteis.
- **Reconhecimento de microexpressões** como complemento (sobrancelha, bochecha, boca).
- **Voz clonada com emoção** e entonação (alegre, urgente, carinhosa), escolhida pela pessoa antes de falar.
- **Aprendizado contínuo** que acelera a escrita conforme a pessoa usa.
- **Tradução ao vivo**, para comunicar com pessoas que falam outros idiomas.
- **Integração com cadeiras de rodas motorizadas** e braços robóticos.
- **Modo "conversa em grupo"**, com várias pessoas falando e sugestões de resposta rápida.
- **Aplicativo para o cuidador**, que recebe avisos no próprio celular quando a pessoa pede ajuda.
- **Comunidade para trocar frases, perfis e dicas** entre usuários.
- **Jogos e atividades de treino do olhar**, para aprender a usar o programa de forma divertida.
- **Ferramenta de pesquisa**, com dados anonimizados e consentidos, para melhorar a tecnologia assistiva.

---

## 20. Primeiros passos e decisões pendentes

### Decisões para tomar primeiro

1. **Quem é o primeiro usuário-alvo?** (ex.: ELA, AVC, paralisia cerebral, qualquer pessoa com mobilidade muito reduzida).
2. **Qual plataforma começa?** PWA (recomendado), Android, Windows.
3. **Criar do zero ou estender um projeto aberto?** (por exemplo, AsTeRICS Grid ou OptiKey).
4. **Qual licença?**
5. **Quem vai ajudar?** Desenvolvedores, profissionais de saúde, usuários, designers.
6. **Você já conhece alguém que poderia testar?** Ter uma pessoa real para testar muda tudo.

### Checklist para começar o protótipo

- [ ] Escolher a plataforma (PWA) e criar o repositório aberto (GitHub).
- [ ] Abrir a câmera no navegador e detectar rosto e olhos (MediaPipe).
- [ ] Detectar **piscada** (mais fácil e confiável que o ponto do olhar).
- [ ] Detectar **direção do olhar** em 4 a 6 zonas (esquerda, direita, cima, baixo, centro).
- [ ] Construir a **tela de Sim / Não / Ajuda** com botões gigantes.
- [ ] Implementar **seleção por permanência** com anel de progresso.
- [ ] Integrar **fala em pt-BR** (`speechSynthesis`).
- [ ] Criar **frases rápidas** por categoria.
- [ ] Criar **teclado em grupos** com duas etapas.
- [ ] Adicionar **modo cuidador** (tempos, tamanhos, calibração).
- [ ] Fazer funcionar **offline** (Service Worker).
- [ ] Testar com alguém real e anotar tudo.

### Perguntas que ajudam a refinar

- Você pensa em um aplicativo para **celular**, **computador** ou ambos?
- Há alguém específico que você quer ajudar (um familiar, um paciente)? Qual a condição e que movimentos a pessoa ainda consegue fazer?
- Você tem experiência em programação? Em qual linguagem?
- O projeto será **só no Brasil** (português) ou também em outros idiomas?
- Há **orçamento** para algum hardware (rastreador ocular, suporte, tablet)?

---

## 21. Referências

Fontes consultadas ao montar este documento (confira sempre as versões mais recentes):

- Google / TensorFlow Blog — *Iris landmark tracking in the browser with MediaPipe and TensorFlow.js*: https://blog.tensorflow.org/2020/11/iris-landmark-tracking-in-browser-with-MediaPipe-and-TensorFlowJS.html
- Papoutsaki et al. (IJCAI 2016) — *WebGazer: Scalable Webcam Eye Tracking Using User Interactions*: https://www.ijcai.org/proceedings/2016/540
- Avaliações de precisão de WebGazer: https://pmc.ncbi.nlm.nih.gov/articles/PMC11289017 e https://www.ncbi.nlm.nih.gov/pmc/articles/PMC13600206/
- OptiKey (código aberto): https://github.com/OptiKey/OptiKey
- AsTeRICS Grid (código aberto): https://github.com/asterics/asterics-grid — aplicativo: https://grid.asterics.eu/
- AccessComputing (Univ. de Washington) — *Low Cost Eye Tracking for Computer Access and Speech Synthesis*: https://accesscomputing.uw.edu/publication/accesscomputing-news-september-2018/low-cost-eye-tracking-for-computer-access-and-speech-synthesis/
- Piper TTS (vozes neurais locais): https://github.com/rhasspy/piper e vozes: https://huggingface.co/rhasspy/piper-voices
- WCAG 2.2 (W3C): https://www.w3.org/TR/WCAG22/
- ARASAAC: https://arasaac.org/ — OpenSymbols: https://www.opensymbols.org/

---

*Documento vivo: atualize conforme o projeto evolui e conforme aprender com os usuários reais.*