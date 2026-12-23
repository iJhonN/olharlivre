export type VoiceGenderPref = "auto" | "female" | "male";
export type TtsProvider = "native" | "piper" | "cloud";

export interface TtsOptions {
    rate?: number;
    pitch?: number;
    voiceURI?: string;
    genderPref?: VoiceGenderPref;
    provider?: TtsProvider;
    piperEndpoint?: string; // Ex.: http://127.0.0.1:5002/api/tts (local/offline)
    cloudEndpoint?: string; // Ex.: URL de servidor próprio (opcional, requer rede)
    cloudVoiceId?: string;
    onFallback?: (reason: string) => void;
}

export interface SpeakResult {
    providerRequested: TtsProvider;
    providerUsed: TtsProvider;
    fellBackToNative: boolean;
    fallbackReason?: string;
}

export interface AvailableVoice {
    voiceURI: string;
    name: string;
    lang: string;
    genderHint: "female" | "male" | "unknown";
}

const DB_NAME = "olhar-livre-tts-cache";
const STORE_NAME = "audio";
const FEMALE_HINTS = [
    "luciana",
    "camila",
    "vitoria",
    "vitória",
    "fernanda",
    "francisca",
    "raquel",
    "helena",
    "female",
    "mulher",
];
const MALE_HINTS = [
    "felipe",
    "daniel",
    "rafael",
    "gustavo",
    "antonio",
    "antônio",
    "fabio",
    "fábio",
    "male",
    "homem",
];

let currentAudio: HTMLAudioElement | null = null;
let speakSeq = 0;

function inferGender(name: string): "female" | "male" | "unknown" {
    const lower = name.toLowerCase();
    if (FEMALE_HINTS.some((h) => lower.includes(h))) return "female";
    if (MALE_HINTS.some((h) => lower.includes(h))) return "male";
    return "unknown";
}

export function listarVozesPtBr(): AvailableVoice[] {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];

    return window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith("pt"))
        .map((v) => ({
            voiceURI: v.voiceURI,
            name: v.name,
            lang: v.lang,
            genderHint: inferGender(v.name),
        }));
}

function escolherVoz(
    voices: SpeechSynthesisVoice[],
    options: TtsOptions
): SpeechSynthesisVoice | undefined {
    if (options.voiceURI) {
        const exata = voices.find((v) => v.voiceURI === options.voiceURI);
        if (exata) return exata;
    }

    const ptBr = voices.filter((v) => v.lang.toLowerCase() === "pt-br");
    const pool =
        ptBr.length > 0
            ? ptBr
            : voices.filter((v) => v.lang.toLowerCase().startsWith("pt"));
    if (pool.length === 0) return undefined;

    if (options.genderPref === "female") {
        return pool.find((v) => inferGender(v.name) === "female") ?? pool[0];
    }
    if (options.genderPref === "male") {
        return pool.find((v) => inferGender(v.name) === "male") ?? pool[0];
    }

    return pool[0];
}

function openAudioDb(): Promise<IDBDatabase | null> {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
        return Promise.resolve(null);
    }
    return new Promise((resolve) => {
        const req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE_NAME)) {
                req.result.createObjectStore(STORE_NAME);
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
    });
}

async function getCachedAudio(key: string): Promise<Blob | null> {
    const db = await openAudioDb();
    if (!db) return null;
    return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
        req.onerror = () => resolve(null);
    });
}

async function setCachedAudio(key: string, blob: Blob): Promise<void> {
    const db = await openAudioDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(blob, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
    });
}

function buildCacheKey(texto: string, options: TtsOptions): string {
    const provider = options.provider ?? "native";
    const voice =
        provider === "cloud"
            ? options.cloudVoiceId ?? options.genderPref ?? "auto"
            : options.voiceURI ?? options.genderPref ?? "auto";
    const rate = options.rate ?? 0.95;
    return `${provider}|${voice}|${rate}|${texto.trim().toLowerCase()}`;
}

async function playBlob(blob: Blob, seq: number): Promise<void> {
    if (seq !== speakSeq) return;
    pararAudioElemento();

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;

    audio.onended = () => {
        URL.revokeObjectURL(url);
        if (currentAudio === audio) currentAudio = null;
    };
    audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (currentAudio === audio) currentAudio = null;
    };

    await audio.play();
}

function pararAudioElemento(): void {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
    }
}

async function fetchNeuralAudio(
    texto: string,
    options: TtsOptions
): Promise<{ blob: Blob | null; reason?: string }> {
    const provider = options.provider ?? "native";

    if (provider === "piper") {
        if (!options.piperEndpoint?.trim()) {
            return {
                blob: null,
                reason: "Endereço do servidor Piper local não configurado; usando voz do aparelho.",
            };
        }
        const url = new URL(options.piperEndpoint);
        url.searchParams.set("text", texto);
        const res = await fetch(url.toString(), { method: "GET" });
        if (!res.ok) {
            return {
                blob: null,
                reason: `Servidor Piper respondeu com erro (${res.status}); usando voz do aparelho.`,
            };
        }
        return { blob: await res.blob() };
    }

    if (provider === "cloud") {
        if (!options.cloudEndpoint?.trim()) {
            return {
                blob: null,
                reason: "Endereço de voz na nuvem não configurado; usando voz do aparelho.",
            };
        }
        const res = await fetch(options.cloudEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                text: texto,
                voiceId: options.cloudVoiceId,
                genderPref: options.genderPref ?? "auto",
                rate: options.rate ?? 0.95,
            }),
        });
        if (!res.ok) {
            return {
                blob: null,
                reason: `Serviço de voz na nuvem indisponível (${res.status}); usando voz do aparelho.`,
            };
        }
        return { blob: await res.blob() };
    }

    return { blob: null };
}

function falarNativo(texto: string, options: TtsOptions): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = "pt-BR";
    fala.rate = options.rate ?? 0.95;
    fala.pitch = options.pitch ?? 1.0;

    const voices = window.speechSynthesis.getVoices();
    const voz = escolherVoz(voices, options);
    if (voz) fala.voice = voz;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(fala);
}

export async function falar(
    texto: string,
    options: TtsOptions = {}
): Promise<SpeakResult> {
    const limpo = texto.trim();
    const provider = options.provider ?? "native";

    if (!limpo) {
        return {
            providerRequested: provider,
            providerUsed: provider,
            fellBackToNative: false,
        };
    }

    const seq = ++speakSeq;

    pararAudioElemento();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    let fallbackReason: string | undefined;

    if (provider === "piper" || provider === "cloud") {
        const cacheKey = buildCacheKey(limpo, options);

        try {
            const cached = await getCachedAudio(cacheKey);
            if (cached) {
                await playBlob(cached, seq);
                return {
                    providerRequested: provider,
                    providerUsed: provider,
                    fellBackToNative: false,
                };
            }

            const { blob: fresh, reason } = await fetchNeuralAudio(limpo, options);
            if (fresh && seq === speakSeq) {
                await setCachedAudio(cacheKey, fresh);
                await playBlob(fresh, seq);
                return {
                    providerRequested: provider,
                    providerUsed: provider,
                    fellBackToNative: false,
                };
            }
            fallbackReason =
                reason ??
                (provider === "piper"
                    ? "Servidor Piper local indisponível; usando voz do aparelho."
                    : "Serviço de voz na nuvem indisponível; usando voz do aparelho.");
        } catch {
            fallbackReason =
                provider === "piper"
                    ? "Não foi possível conectar ao servidor Piper local; usando voz do aparelho."
                    : "Falha de rede no serviço de voz na nuvem; usando voz do aparelho.";
        }
    }

    if (seq === speakSeq) {
        falarNativo(limpo, options);
        if (fallbackReason) {
            options.onFallback?.(fallbackReason);
        }
    }

    return {
        providerRequested: provider,
        providerUsed: "native",
        fellBackToNative: provider !== "native",
        fallbackReason,
    };
}

export function pararFala(): void {
    speakSeq++;
    pararAudioElemento();
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
}
