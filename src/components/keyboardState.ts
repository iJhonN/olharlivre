import { applySuggestedWord } from "../core/prediction/predict.ts";

export type KeyboardView =
    | { kind: "root" }
    | { kind: "group-3"; col: 0 | 1 }
    | { kind: "col-2" }
    | { kind: "col-2-rare" }
    | { kind: "trio"; letters: [string, string, string] }
    | { kind: "actions-1" }
    | { kind: "actions-2" }
    | { kind: "actions-3" }
    | { kind: "num-punct" }
    | { kind: "num-group"; group: 0 | 1 | 2 }
    | { kind: "suggestions"; words: string[] }
    | { kind: "confirm"; pendingAction: "clear" | "exit" };

export type KeyboardCardAction =
    | { type: "navigate"; view: KeyboardView }
    | { type: "char"; value: string }
    | { type: "apply-word"; word: string }
    | { type: "space" }
    | { type: "backspace" }
    | { type: "speak" }
    | { type: "stop" }
    | { type: "request-clear" }
    | { type: "request-exit" }
    | { type: "confirm-clear" }
    | { type: "confirm-exit" };

export interface KeyboardCard {
    id: string;
    title: string;
    subtitle?: string;
    letters?: string[];
    action: KeyboardCardAction;
    cor: string;
}

export interface KeyboardStepResult {
    nextView: KeyboardView;
    nextText: string;
    effect?: "speak" | "stop" | "exit";
    spokenText?: string;
    isTerminalSelection: boolean;
}

export const INITIAL_KEYBOARD_VIEW: KeyboardView = { kind: "root" };

const GROUP_TRIOS: Record<
    0 | 1,
    [[string, string, string], [string, string, string], [string, string, string]]
> = {
    0: [
        ["A", "B", "C"],
        ["D", "E", "F"],
        ["G", "H", "I"],
    ],
    1: [
        ["J", "K", "L"],
        ["M", "N", "O"],
        ["P", "Q", "R"],
    ],
};

const NUM_PUNCT_GROUPS: Record<
    0 | 1 | 2,
    [[string, string, string], [string, string, string], [string, string, string]]
> = {
    0: [
        ["1", "2", "3"],
        ["4", "5", "6"],
        ["7", "8", "9"],
    ],
    1: [
        ["0", ".", ","],
        ["?", "!", ":"],
        ["-", "/", "@"],
    ],
    2: [
        ["Á", "É", "Í"],
        ["Ó", "Ú", "Ã"],
        ["Õ", "Ê", "Ô"],
    ],
};

export function getKeyboardHeaderLabel(view: KeyboardView): string {
    switch (view.kind) {
        case "root":
            return "Alfabeto completo · 1 piscada longa fala a frase";
        case "group-3":
            return view.col === 0
                ? "Bloco A–I · Escolha o trio de letras"
                : "Bloco J–R · Escolha o trio de letras";
        case "col-2":
            return "Bloco S–Ç e Ações · 1 piscada longa volta";
        case "col-2-rare":
            return "Bloco V–Ç · Escolha o trio de letras";
        case "trio":
            return `Escolha (${view.letters.join(" · ")}) · 1 piscada longa volta`;
        case "actions-1":
            return "Ações (1/3) · Falar e Espaço";
        case "actions-2":
            return "Ações (2/3) · Apagar e Sair";
        case "actions-3":
            return "Ações (3/3) · Números, Acentos, Limpar e Parar voz";
        case "num-punct":
            return "Números, Pontuação e Acentos";
        case "num-group":
            return "Escolha o grupo · 1 piscada longa volta";
        case "suggestions":
            return "Sugestões de palavras · Escolha uma ou continue digitando";
        case "confirm":
            return view.pendingAction === "clear"
                ? "Confirmar: apagar todo o texto digitado?"
                : "Confirmar: sair do teclado e voltar às frases?";
    }
}

export function getKeyboardCards(
    view: KeyboardView,
    text: string
): [KeyboardCard, KeyboardCard, KeyboardCard] {
    const trimmed = text.trim();

    switch (view.kind) {
        case "root":
            return [
                {
                    id: "root-0",
                    title: "A–I",
                    subtitle: "Olhe para escolher letras",
                    letters: ["A", "B", "C", "D", "E", "F", "G", "H", "I"],
                    action: { type: "navigate", view: { kind: "group-3", col: 0 } },
                    cor: "bg-sky-700 text-white",
                },
                {
                    id: "root-1",
                    title: "J–R",
                    subtitle: "Olhe para escolher letras",
                    letters: ["J", "K", "L", "M", "N", "O", "P", "Q", "R"],
                    action: { type: "navigate", view: { kind: "group-3", col: 1 } },
                    cor: "bg-indigo-700 text-white",
                },
                {
                    id: "root-2",
                    title: "S–Ç · AÇÕES",
                    subtitle: trimmed
                        ? "Letras + Falar · Espaço · Números"
                        : "Letras + Espaço · Números · Sair",
                    letters: ["S", "T", "U", "V", "W", "X", "Y", "Z", "Ç"],
                    action: { type: "navigate", view: { kind: "col-2" } },
                    cor: "bg-violet-700 text-white",
                },
            ];

        case "group-3": {
            const trios = GROUP_TRIOS[view.col];
            const colors = [
                "bg-sky-700 text-white",
                "bg-indigo-700 text-white",
                "bg-violet-700 text-white",
            ] as const;
            const makeCard = (idx: 0 | 1 | 2): KeyboardCard => ({
                id: `grp-${view.col}-${idx}`,
                title: trios[idx].join(" "),
                subtitle: "Escolha uma letra",
                letters: trios[idx],
                action: { type: "navigate", view: { kind: "trio", letters: trios[idx] } },
                cor: colors[idx],
            });
            return [makeCard(0), makeCard(1), makeCard(2)];
        }

        case "col-2":
            return [
                {
                    id: "col2-stu",
                    title: "S T U",
                    subtitle: "Escolha S, T ou U",
                    letters: ["S", "T", "U"],
                    action: {
                        type: "navigate",
                        view: { kind: "trio", letters: ["S", "T", "U"] },
                    },
                    cor: "bg-sky-700 text-white",
                },
                {
                    id: "col2-rare",
                    title: "V–Ç",
                    subtitle: "V W X Y Z Ç",
                    letters: ["V", "W", "X", "Y", "Z", "Ç"],
                    action: { type: "navigate", view: { kind: "col-2-rare" } },
                    cor: "bg-indigo-700 text-white",
                },
                {
                    id: "col2-actions",
                    title: "AÇÕES",
                    subtitle: "Falar · Espaço · Números · Sair",
                    action: { type: "navigate", view: { kind: "actions-1" } },
                    cor: "bg-emerald-700 text-white",
                },
            ];

        case "col-2-rare":
            return [
                {
                    id: "rare-vwx",
                    title: "V W X",
                    subtitle: "Escolha V, W ou X",
                    letters: ["V", "W", "X"],
                    action: {
                        type: "navigate",
                        view: { kind: "trio", letters: ["V", "W", "X"] },
                    },
                    cor: "bg-sky-700 text-white",
                },
                {
                    id: "rare-yzc",
                    title: "Y Z Ç",
                    subtitle: "Escolha Y, Z ou Ç",
                    letters: ["Y", "Z", "Ç"],
                    action: {
                        type: "navigate",
                        view: { kind: "trio", letters: ["Y", "Z", "Ç"] },
                    },
                    cor: "bg-indigo-700 text-white",
                },
                {
                    id: "rare-back",
                    title: "VOLTAR",
                    subtitle: "Voltar ao alfabeto",
                    action: { type: "navigate", view: { kind: "root" } },
                    cor: "bg-slate-800 text-white",
                },
            ];

        case "trio":
            return view.letters.map((letra) => ({
                id: `char-${letra}`,
                title: letra,
                action: { type: "char" as const, value: letra },
                cor: "bg-slate-800 text-white",
            })) as [KeyboardCard, KeyboardCard, KeyboardCard];

        case "actions-1":
            return [
                {
                    id: "act-speak",
                    title: "FALAR",
                    subtitle: trimmed ? `"${trimmed}"` : "Sem texto",
                    action: { type: "speak" },
                    cor: "bg-emerald-600 text-white",
                },
                {
                    id: "act-space",
                    title: "ESPAÇO",
                    subtitle: "Separar palavras",
                    action: { type: "space" },
                    cor: "bg-cyan-700 text-white",
                },
                {
                    id: "act-more-1",
                    title: "MAIS",
                    subtitle: "Apagar · Números · Sair",
                    action: { type: "navigate", view: { kind: "actions-2" } },
                    cor: "bg-slate-700 text-white",
                },
            ];

        case "actions-2":
            return [
                {
                    id: "act-backspace",
                    title: "APAGAR",
                    subtitle: "Último caractere",
                    action: { type: "backspace" },
                    cor: "bg-amber-500 text-slate-950",
                },
                {
                    id: "act-more-2",
                    title: "OPÇÕES",
                    subtitle: "Números · Acentos · Limpar",
                    action: { type: "navigate", view: { kind: "actions-3" } },
                    cor: "bg-slate-700 text-white",
                },
                {
                    id: "act-exit",
                    title: "SAIR",
                    subtitle: "Voltar às frases",
                    action: { type: "request-exit" },
                    cor: "bg-rose-700 text-white",
                },
            ];

        case "actions-3":
            return [
                {
                    id: "act-num-punct",
                    title: "123 · ?!",
                    subtitle: "Números, pontuação e acentos",
                    action: { type: "navigate", view: { kind: "num-punct" } },
                    cor: "bg-indigo-700 text-white",
                },
                {
                    id: "act-clear",
                    title: "LIMPAR",
                    subtitle: "Apagar tudo",
                    action: { type: "request-clear" },
                    cor: "bg-orange-600 text-white",
                },
                {
                    id: "act-stop",
                    title: "PARAR VOZ",
                    subtitle: "Silenciar fala",
                    action: { type: "stop" },
                    cor: "bg-slate-700 text-white",
                },
            ];

        case "num-punct":
            return [
                {
                    id: "np-numbers",
                    title: "1 – 9",
                    subtitle: "Números de 1 a 9",
                    letters: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
                    action: { type: "navigate", view: { kind: "num-group", group: 0 } },
                    cor: "bg-sky-700 text-white",
                },
                {
                    id: "np-punct",
                    title: "0 · ? ! ,",
                    subtitle: "Zero e pontuação",
                    letters: ["0", ".", ",", "?", "!", ":", "-", "/", "@"],
                    action: { type: "navigate", view: { kind: "num-group", group: 1 } },
                    cor: "bg-indigo-700 text-white",
                },
                {
                    id: "np-accents",
                    title: "Á É Ã Ô",
                    subtitle: "Vogais acentuadas",
                    letters: ["Á", "É", "Í", "Ó", "Ú", "Ã", "Õ", "Ê", "Ô"],
                    action: { type: "navigate", view: { kind: "num-group", group: 2 } },
                    cor: "bg-violet-700 text-white",
                },
            ];

        case "num-group": {
            const trios = NUM_PUNCT_GROUPS[view.group];
            const colors = [
                "bg-sky-700 text-white",
                "bg-indigo-700 text-white",
                "bg-violet-700 text-white",
            ] as const;
            const makeCard = (idx: 0 | 1 | 2): KeyboardCard => ({
                id: `npg-${view.group}-${idx}`,
                title: trios[idx].join(" "),
                letters: trios[idx],
                action: { type: "navigate", view: { kind: "trio", letters: trios[idx] } },
                cor: colors[idx],
            });
            return [makeCard(0), makeCard(1), makeCard(2)];
        }

        case "suggestions": {
            const w1 = view.words[0];
            const w2 = view.words[1];
            return [
                w1
                    ? {
                          id: `sug-0-${w1}`,
                          title: w1.toUpperCase(),
                          subtitle: "Completar palavra",
                          action: { type: "apply-word", word: w1 },
                          cor: "bg-emerald-600 text-white",
                      }
                    : {
                          id: "sug-space",
                          title: "ESPAÇO",
                          action: { type: "space" },
                          cor: "bg-cyan-700 text-white",
                      },
                w2
                    ? {
                          id: `sug-1-${w2}`,
                          title: w2.toUpperCase(),
                          subtitle: "Completar palavra",
                          action: { type: "apply-word", word: w2 },
                          cor: "bg-sky-700 text-white",
                      }
                    : {
                          id: "sug-backspace",
                          title: "APAGAR",
                          action: { type: "backspace" },
                          cor: "bg-amber-500 text-slate-950",
                      },
                {
                    id: "sug-continue",
                    title: "CONTINUAR",
                    subtitle: "Continuar soletrando",
                    action: { type: "navigate", view: { kind: "root" } },
                    cor: "bg-slate-700 text-white",
                },
            ];
        }

        case "confirm":
            return [
                {
                    id: `confirm-yes-${view.pendingAction}`,
                    title: "CONFIRMAR",
                    subtitle:
                        view.pendingAction === "clear"
                            ? "Sim, apagar todo o texto"
                            : "Sim, sair do teclado",
                    action:
                        view.pendingAction === "clear"
                            ? { type: "confirm-clear" }
                            : { type: "confirm-exit" },
                    cor: "bg-rose-600 text-white",
                },
                {
                    id: `confirm-no-${view.pendingAction}`,
                    title: "CANCELAR",
                    subtitle: "Manter e voltar às letras",
                    action: { type: "navigate", view: { kind: "root" } },
                    cor: "bg-emerald-700 text-white",
                },
                {
                    id: `confirm-back-${view.pendingAction}`,
                    title: "VOLTAR",
                    subtitle: "Voltar às ações",
                    action: { type: "navigate", view: { kind: "actions-2" } },
                    cor: "bg-slate-700 text-white",
                },
            ];
    }
}

export function applyKeyboardCard(
    view: KeyboardView,
    text: string,
    card: KeyboardCard,
    nextSuggestions: string[] = []
): KeyboardStepResult {
    const action = card.action;

    switch (action.type) {
        case "navigate":
            return {
                nextView: action.view,
                nextText: text,
                isTerminalSelection: false,
            };

        case "char": {
            const nextText = text + action.value.toLowerCase();
            const currentWord = nextText.split(/\s+/).pop() ?? "";
            if (currentWord.length >= 2 && nextSuggestions.length > 0) {
                return {
                    nextView: { kind: "suggestions", words: nextSuggestions.slice(0, 2) },
                    nextText,
                    isTerminalSelection: true,
                };
            }
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText,
                isTerminalSelection: true,
            };
        }

        case "apply-word":
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: applySuggestedWord(text, action.word),
                isTerminalSelection: true,
            };

        case "space":
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: text.length === 0 || text.endsWith(" ") ? text : `${text} `,
                isTerminalSelection: true,
            };

        case "backspace":
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: text.slice(0, -1),
                isTerminalSelection: true,
            };

        case "speak": {
            const trimmed = text.trim();
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: text,
                effect: trimmed ? "speak" : undefined,
                spokenText: trimmed || undefined,
                isTerminalSelection: true,
            };
        }

        case "stop":
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: text,
                effect: "stop",
                isTerminalSelection: true,
            };

        case "request-clear":
            if (!text.length) {
                return {
                    nextView: INITIAL_KEYBOARD_VIEW,
                    nextText: text,
                    isTerminalSelection: true,
                };
            }
            return {
                nextView: { kind: "confirm", pendingAction: "clear" },
                nextText: text,
                isTerminalSelection: false,
            };

        case "request-exit":
            if (!text.trim()) {
                return {
                    nextView: INITIAL_KEYBOARD_VIEW,
                    nextText: text,
                    effect: "exit",
                    isTerminalSelection: true,
                };
            }
            return {
                nextView: { kind: "confirm", pendingAction: "exit" },
                nextText: text,
                isTerminalSelection: false,
            };

        case "confirm-clear":
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: "",
                isTerminalSelection: true,
            };

        case "confirm-exit":
            return {
                nextView: INITIAL_KEYBOARD_VIEW,
                nextText: text,
                effect: "exit",
                isTerminalSelection: true,
            };
    }
}
