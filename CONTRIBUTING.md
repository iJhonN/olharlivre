# Guia de Contribuição — Olhar Livre

Obrigado por querer contribuir com o **Olhar Livre**! Este é um projeto aberto e gratuito de Comunicação Aumentativa e Alternativa (CAA), construído **com** pessoas usuárias, familiares, cuidadores, fonoaudiólogos, terapeutas ocupacionais e desenvolvedores.

---

## Como contribuir

Você pode ajudar mesmo sem programar:

- **Relatos de uso real e acessibilidade:** contar dificuldades com iluminação, óculos, fadiga ocular, contraste, textos confusos ou fluxos difíceis de operar só pelo olhar.
- **Sugestões de vocabulário e perfis:** conjuntos de frases úteis para diferentes contextos (casa, hospital, escola, consulta médica).
- **Documentação e tutoriais:** guias simples para cuidadores, montagem de suportes acessíveis e traduções.
- **Código e testes:** correção de bugs, melhorias de rastreamento, desempenho em aparelhos modestos e acessibilidade (WCAG 2.2 AA).

---

## Como reportar problemas de acessibilidade

Problemas de acessibilidade têm **prioridade máxima**. Ao abrir um relato, inclua se possível:

1. **Quem estava usando e em qual contexto** (sem expor dados pessoais sensíveis): ex. uso deitado, cadeira de rodas, óculos, pouca luz, leitor de tela no painel do cuidador.
2. **Aparelho e navegador:** ex. Android + Chrome, notebook Windows + Edge.
3. **O que aconteceu e o que era esperado:** ex. "a seleção repetiu sozinha" ou "não deu para voltar sem clicar".
4. **Forma de entrada usada:** olhar, piscada longa, toque, mouse ou teclado.

---

## Fluxo de desenvolvimento

1. Faça um fork ou crie uma branch descritiva (`fix/...`, `feat/...`, `docs/...`).
2. Instale as dependências e rode o projeto:
   ```bash
   npm install
   npm run dev
   ```
3. Siga as convenções do projeto:
   - Mantenha nomes de domínio e todos os textos voltados ao usuário em **português brasileiro (pt-BR)**, usando linguagem respeitosa (evite tratar a pessoa usuária como "paciente" ou "vítima" na interface).
   - Nunca troque os arquivos locais de `public/mediapipe/` por CDNs externos (o funcionamento **offline** é requisito central).
   - Nunca envie vídeo do rosto ou texto digitado para servidores externos sem aviso explícito e opt-in.
4. Antes de abrir um Pull Request, valide localmente:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## Código de Conduta

Todas as interações neste projeto seguem o nosso [Código de Conduta](CODE_OF_CONDUCT.md).
