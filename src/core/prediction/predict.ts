export interface WordHistoryStore {
    counts: Record<string, number>;
    bigrams: Record<string, Record<string, number>>;
}

const HISTORY_STORAGE_KEY = "olhar-livre:word-history:v1";

export const DEFAULT_PTBR_WORDS: string[] = [
    "não", "sim", "eu", "você", "quero", "preciso", "estou", "com", "sem", "de",
    "para", "por", "favor", "obrigado", "obrigada", "desculpa", "olá", "oi", "bom", "boa",
    "dia", "tarde", "noite", "tudo", "bem", "mal", "melhor", "pior", "mais", "menos",
    "muito", "pouco", "agora", "depois", "antes", "hoje", "amanhã", "ontem", "sempre", "nunca",
    "água", "comida", "fome", "sede", "banheiro", "banho", "cabeça", "costas", "barriga", "estômago",
    "dor", "sono", "dormir", "descansar", "deitar", "sentar", "virar", "posição", "lado", "ajuda",
    "médico", "enfermeiro", "cuidador", "remédio", "remédios", "febre", "frio", "calor", "quente", "gelado",
    "cobertor", "travesseiro", "cama", "cadeira", "óculos", "colírio", "luz", "janela", "porta", "ventilador",
    "barulho", "silêncio", "música", "televisão", "celular", "mensagem", "ligar", "chamar", "família", "mãe",
    "pai", "filho", "filha", "irmão", "irmã", "amigo", "visita", "casa", "quarto", "hospital",
    "café", "leite", "chá", "suco", "pão", "sopa", "talvez", "entendi", "repetir", "falar",
    "ouvir", "ler", "escrever", "ver", "pegar", "trazer", "mudar", "esperar", "ir", "voltar",
    "parar", "amo", "feliz", "triste", "calmo", "medo", "saudade", "abraço", "beijo", "saúde",
    "coração", "também", "ainda", "obrigado", "obrigada", "atenção", "paciência", "obrigado",
];

const DEFAULT_BIGRAMS: Record<string, string[]> = {
    quero: ["água", "ir", "dormir", "descansar", "comer", "mudar"],
    preciso: ["de", "ir", "mudar", "descansar", "ajuda", "remédio"],
    estou: ["com", "bem", "cansado", "melhor", "sem", "aqui"],
    com: ["dor", "sede", "fome", "frio", "calor", "sono"],
    bom: ["dia", "trabalho"],
    boa: ["tarde", "noite"],
    por: ["favor"],
    tudo: ["bem"],
    muito: ["obrigado", "obrigada", "bem", "calor", "frio"],
    nao: ["quero", "preciso", "estou", "sei", "consigo"],
    não: ["quero", "preciso", "estou", "sei", "consigo"],
};

export function normalizeForSearch(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

export function extractTypingContext(text: string): {
    prefix: string;
    previousWord: string;
} {
    if (!text) return { prefix: "", previousWord: "" };
    const endedWithSpace = /\s$/.test(text);
    const parts = text.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { prefix: "", previousWord: "" };

    if (endedWithSpace) {
        return {
            prefix: "",
            previousWord: normalizeForSearch(parts[parts.length - 1]),
        };
    }

    return {
        prefix: normalizeForSearch(parts[parts.length - 1]),
        previousWord: parts.length >= 2 ? normalizeForSearch(parts[parts.length - 2]) : "",
    };
}

export function applySuggestedWord(text: string, chosenWord: string): string {
    const clean = chosenWord.trim();
    if (!clean) return text;
    if (!text || /\s$/.test(text)) {
        return `${text}${clean} `;
    }
    const lastSpace = text.lastIndexOf(" ");
    if (lastSpace === -1) {
        return `${clean} `;
    }
    return `${text.slice(0, lastSpace + 1)}${clean} `;
}

export function sugerirPalavras(
    prefixo: string,
    palavraAnterior = "",
    options: {
        dictionary?: string[];
        history?: WordHistoryStore;
        limit?: number;
    } = {}
): string[] {
    const limit = options.limit ?? 3;
    const dict = options.dictionary && options.dictionary.length > 0
        ? options.dictionary
        : DEFAULT_PTBR_WORDS;
    const history = options.history ?? { counts: {}, bigrams: {} };

    const normPrefix = normalizeForSearch(prefixo);
    const normPrev = normalizeForSearch(palavraAnterior);

    if (!normPrefix && !normPrev) {
        return ["sim", "não", "quero"].slice(0, limit);
    }

    if (!normPrefix && normPrev) {
        const fromHistory = history.bigrams[normPrev] ?? {};
        const historyNext = Object.entries(fromHistory)
            .sort((a, b) => b[1] - a[1])
            .map(([w]) => w);
        const defaults = DEFAULT_BIGRAMS[normPrev] ?? [];
        const merged = Array.from(new Set([...historyNext, ...defaults]));
        return merged.slice(0, limit);
    }

    const candidates = new Map<string, number>();

    const scoreWord = (word: string, baseRank: number) => {
        const normWord = normalizeForSearch(word);
        if (!normWord.startsWith(normPrefix)) return;

        let score = baseRank;
        const histCount = history.counts[word] ?? history.counts[normWord] ?? 0;
        score += histCount * 25;

        if (normPrev && history.bigrams[normPrev]?.[word]) {
            score += history.bigrams[normPrev][word] * 40;
        }
        if (normPrev && DEFAULT_BIGRAMS[normPrev]?.includes(word)) {
            score += 30;
        }
        if (normWord === normPrefix) {
            score += 15;
        }

        const prevScore = candidates.get(word) ?? -1;
        if (score > prevScore) {
            candidates.set(word, score);
        }
    };

    // Palavras do histórico do usuário têm prioridade máxima
    for (const word of Object.keys(history.counts)) {
        scoreWord(word, 120);
    }

    // Dicionário local ordenado por frequência
    for (let i = 0; i < dict.length; i++) {
        scoreWord(dict[i], Math.max(100 - i * 0.2, 10));
    }

    return Array.from(candidates.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([w]) => w);
}

export function loadWordHistory(): WordHistoryStore {
    if (typeof window === "undefined") return { counts: {}, bigrams: {} };
    try {
        const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
        if (!raw) return { counts: {}, bigrams: {} };
        const parsed = JSON.parse(raw) as Partial<WordHistoryStore>;
        return {
            counts: parsed?.counts && typeof parsed.counts === "object" ? parsed.counts : {},
            bigrams: parsed?.bigrams && typeof parsed.bigrams === "object" ? parsed.bigrams : {},
        };
    } catch {
        return { counts: {}, bigrams: {} };
    }
}

export function recordWordHistory(text: string): WordHistoryStore {
    const words = text
        .trim()
        .split(/\s+/)
        .map((w) => w.replace(/[.,!?;:()"]/g, "").toLowerCase())
        .filter((w) => w.length >= 2);

    const store = loadWordHistory();
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        store.counts[w] = (store.counts[w] ?? 0) + 1;
        if (i > 0) {
            const prev = normalizeForSearch(words[i - 1]);
            store.bigrams[prev] = store.bigrams[prev] ?? {};
            store.bigrams[prev][w] = (store.bigrams[prev][w] ?? 0) + 1;
        }
    }

    if (typeof window !== "undefined") {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(store));
    }
    return store;
}
