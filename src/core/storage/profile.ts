import type { TtsOptions, TtsProvider, VoiceGenderPref } from "@/core/speech/tts";
import type { CalibrationSamples } from "@/core/vision/gazeMath";

export type ActionType = "fala" | "alarme" | "teclado" | "proxima_pagina" | "categorias";
export type ButtonSizePref = "normal" | "large" | "xlarge";
export type FontSizePref = "normal" | "large" | "xlarge";
export type GridLayoutPref = "1x3" | "2x3";

export interface ActionItem {
    id: string;
    label: string;
    fala: string;
    cor: string;
    tipo?: ActionType;
}

export interface ProfilePage {
    id: string;
    titulo: string;
    acoes: ActionItem[];
}

export interface UserProfile {
    version: 1;
    dwellMs: number;
    longBlinkMs: number;
    blinkSwitchesPage: boolean;
    autoStartCamera: boolean;
    gridLayout: GridLayoutPref;
    buttonSize: ButtonSizePref;
    fontSize: FontSizePref;
    invertY: boolean;
    calibration: CalibrationSamples;
    caregiverPinHash: string;
    ttsProvider: TtsProvider;
    piperEndpoint: string;
    cloudEndpoint: string;
    cloudVoiceId: string;
    voiceGenderPref: VoiceGenderPref;
    voiceURI: string;
    voiceRate: number;
    paginas: ProfilePage[];
}

export interface ValidatedProfileImport {
    profile: UserProfile;
    hasExternalVoiceConfig: boolean;
}

const STORAGE_KEY = "olhar-livre:profile:v1";

export const COR_OPCOES = [
    { label: "Verde", value: "bg-emerald-600 text-white" },
    { label: "Amarelo", value: "bg-amber-500 text-slate-950" },
    { label: "Vermelho", value: "bg-rose-600 text-white" },
    { label: "Azul", value: "bg-sky-600 text-white" },
    { label: "Laranja", value: "bg-orange-600 text-white" },
    { label: "Roxo", value: "bg-violet-600 text-white" },
    { label: "Cinza", value: "bg-slate-700 text-white" },
] as const;

const VALID_COLORS = new Set<string>(COR_OPCOES.map((c) => c.value));
const VALID_ACTION_TYPES = new Set<ActionType>([
    "fala",
    "alarme",
    "teclado",
    "proxima_pagina",
    "categorias",
]);

export const DEFAULT_PIPER_ENDPOINT = "http://127.0.0.1:5002/api/tts";

export const DEFAULT_PROFILE: UserProfile = {
    version: 1,
    dwellMs: 1300,
    longBlinkMs: 650,
    blinkSwitchesPage: true,
    autoStartCamera: true,
    gridLayout: "1x3",
    buttonSize: "large",
    fontSize: "large",
    invertY: false,
    calibration: {},
    caregiverPinHash: "",
    ttsProvider: "native",
    piperEndpoint: DEFAULT_PIPER_ENDPOINT,
    cloudEndpoint: "",
    cloudVoiceId: "",
    voiceGenderPref: "auto",
    voiceURI: "",
    voiceRate: 0.95,
    paginas: [
        {
            id: "essenciais",
            titulo: "Essenciais",
            acoes: [
                { id: "sim", label: "SIM", fala: "Sim", cor: "bg-emerald-600 text-white", tipo: "fala" },
                {
                    id: "ajuda",
                    label: "AJUDA",
                    fala: "Preciso de ajuda",
                    cor: "bg-amber-500 text-slate-950",
                    tipo: "alarme",
                },
                { id: "nao", label: "NÃO", fala: "Não", cor: "bg-rose-600 text-white", tipo: "fala" },
            ],
        },
        {
            id: "necessidades",
            titulo: "Necessidades",
            acoes: [
                { id: "agua", label: "ÁGUA", fala: "Quero água", cor: "bg-sky-600 text-white", tipo: "fala" },
                { id: "dor", label: "DOR", fala: "Estou com dor", cor: "bg-orange-600 text-white", tipo: "fala" },
                {
                    id: "banheiro",
                    label: "BANHEIRO",
                    fala: "Preciso ir ao banheiro",
                    cor: "bg-violet-600 text-white",
                    tipo: "fala",
                },
            ],
        },
        {
            id: "comunicacao",
            titulo: "Comunicação",
            acoes: [
                {
                    id: "abrir-teclado",
                    label: "ESCREVER",
                    fala: "Abrindo teclado",
                    cor: "bg-sky-600 text-white",
                    tipo: "teclado",
                },
                {
                    id: "posicao",
                    label: "POSIÇÃO",
                    fala: "Preciso mudar de posição",
                    cor: "bg-emerald-600 text-white",
                    tipo: "fala",
                },
                {
                    id: "categorias",
                    label: "PÁGINAS",
                    fala: "Escolher categoria",
                    cor: "bg-slate-700 text-white",
                    tipo: "categorias",
                },
            ],
        },
    ],
};

function clampNum(value: unknown, fallback: number, min: number, max: number): number {
    if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
    return Math.min(Math.max(value, min), max);
}

function isCalibrationPoint(value: unknown): value is { x: number; y: number } {
    if (!value || typeof value !== "object") return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.x === "number" &&
        Number.isFinite(obj.x) &&
        typeof obj.y === "number" &&
        Number.isFinite(obj.y)
    );
}

function normalizeCalibration(raw: unknown): CalibrationSamples {
    if (!raw || typeof raw !== "object") return {};
    const obj = raw as Record<string, unknown>;
    const out: CalibrationSamples = {};
    for (const key of ["center", "left", "right", "up", "down"] as const) {
        if (isCalibrationPoint(obj[key])) {
            out[key] = { x: obj[key].x, y: obj[key].y };
        }
    }
    return out;
}

function normalizeAction(raw: unknown, fallbackIdx: number): ActionItem | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;
    const label = typeof obj.label === "string" ? obj.label.trim().slice(0, 48) : "";
    const fala = typeof obj.fala === "string" ? obj.fala.trim().slice(0, 240) : "";
    if (!label && !fala) return null;

    const id =
        typeof obj.id === "string" && obj.id.trim()
            ? obj.id.trim().slice(0, 64)
            : `acao-${fallbackIdx}`;

    const rawColor = typeof obj.cor === "string" ? obj.cor : "";
    const cor = VALID_COLORS.has(rawColor) ? rawColor : COR_OPCOES[fallbackIdx % COR_OPCOES.length].value;

    let tipo: ActionType = "fala";
    if (typeof obj.tipo === "string" && VALID_ACTION_TYPES.has(obj.tipo as ActionType)) {
        tipo = obj.tipo as ActionType;
    } else if (id === "ajuda") {
        tipo = "alarme";
    }

    return {
        id,
        label: label || fala.slice(0, 20),
        fala: fala || label,
        cor,
        tipo,
    };
}

export function ensurePageActionCount(acoes: ActionItem[], targetCount: 3 | 6): ActionItem[] {
    const result = acoes.slice(0, targetCount);
    while (result.length < targetCount) {
        const idx = result.length;
        result.push({
            id: `extra-${idx + 1}`,
            label: `OPÇÃO ${idx + 1}`,
            fala: `Opção ${idx + 1}`,
            cor: COR_OPCOES[idx % COR_OPCOES.length].value,
            tipo: "fala",
        });
    }
    return result;
}

export function validateAndNormalizeProfile(raw: unknown): ValidatedProfileImport | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;

    if (!Array.isArray(obj.paginas) || obj.paginas.length === 0) {
        return null;
    }

    const gridLayout: GridLayoutPref = obj.gridLayout === "2x3" ? "2x3" : "1x3";
    const expectedActions: 3 | 6 = gridLayout === "2x3" ? 6 : 3;

    const paginas: ProfilePage[] = [];
    for (let i = 0; i < Math.min(obj.paginas.length, 20); i++) {
        const rawPage = obj.paginas[i];
        if (!rawPage || typeof rawPage !== "object") continue;
        const pageObj = rawPage as Record<string, unknown>;
        if (!Array.isArray(pageObj.acoes) || pageObj.acoes.length < 3) continue;

        const acoes: ActionItem[] = [];
        for (let j = 0; j < Math.min(pageObj.acoes.length, 6); j++) {
            const norm = normalizeAction(pageObj.acoes[j], j);
            if (norm) acoes.push(norm);
        }
        if (acoes.length < 3) continue;

        const titulo =
            typeof pageObj.titulo === "string" && pageObj.titulo.trim()
                ? pageObj.titulo.trim().slice(0, 48)
                : `Página ${i + 1}`;
        const id =
            typeof pageObj.id === "string" && pageObj.id.trim()
                ? pageObj.id.trim().slice(0, 64)
                : `pag-${i + 1}`;

        paginas.push({
            id,
            titulo,
            acoes: gridLayout === "2x3" ? ensurePageActionCount(acoes, 6) : acoes.slice(0, expectedActions),
        });
    }

    if (paginas.length === 0) return null;

    const ttsProvider: TtsProvider =
        obj.ttsProvider === "piper" || obj.ttsProvider === "cloud" ? obj.ttsProvider : "native";

    const voiceGenderPref: VoiceGenderPref =
        obj.voiceGenderPref === "female" || obj.voiceGenderPref === "male"
            ? obj.voiceGenderPref
            : "auto";

    const buttonSize: ButtonSizePref =
        obj.buttonSize === "normal" || obj.buttonSize === "xlarge" ? obj.buttonSize : "large";

    const fontSize: FontSizePref =
        obj.fontSize === "normal" || obj.fontSize === "xlarge" ? obj.fontSize : "large";

    const piperEndpoint =
        typeof obj.piperEndpoint === "string" ? obj.piperEndpoint.trim().slice(0, 300) : DEFAULT_PIPER_ENDPOINT;
    const rawCloudEndpoint =
        typeof obj.cloudEndpoint === "string" ? obj.cloudEndpoint.trim().slice(0, 300) : "";
    // Migra o antigo default inexistente "/api/tts" para vazio
    const cloudEndpoint = rawCloudEndpoint === "/api/tts" ? "" : rawCloudEndpoint;
    const cloudVoiceId =
        typeof obj.cloudVoiceId === "string" ? obj.cloudVoiceId.trim().slice(0, 120) : "";

    const hasExternalVoiceConfig =
        ttsProvider !== "native" ||
        Boolean(cloudEndpoint) ||
        (Boolean(piperEndpoint) && piperEndpoint !== DEFAULT_PIPER_ENDPOINT);

    const profile: UserProfile = {
        version: 1,
        dwellMs: clampNum(obj.dwellMs, DEFAULT_PROFILE.dwellMs, 600, 5000),
        longBlinkMs: clampNum(obj.longBlinkMs, DEFAULT_PROFILE.longBlinkMs, 300, 1800),
        blinkSwitchesPage:
            typeof obj.blinkSwitchesPage === "boolean"
                ? obj.blinkSwitchesPage
                : DEFAULT_PROFILE.blinkSwitchesPage,
        autoStartCamera:
            typeof obj.autoStartCamera === "boolean"
                ? obj.autoStartCamera
                : DEFAULT_PROFILE.autoStartCamera,
        gridLayout,
        buttonSize,
        fontSize,
        invertY: typeof obj.invertY === "boolean" ? obj.invertY : false,
        calibration: normalizeCalibration(obj.calibration),
        caregiverPinHash:
            typeof obj.caregiverPinHash === "string" ? obj.caregiverPinHash.slice(0, 128) : "",
        ttsProvider,
        piperEndpoint,
        cloudEndpoint,
        cloudVoiceId,
        voiceGenderPref,
        voiceURI: typeof obj.voiceURI === "string" ? obj.voiceURI.slice(0, 200) : "",
        voiceRate: clampNum(obj.voiceRate, DEFAULT_PROFILE.voiceRate, 0.5, 1.5),
        paginas,
    };

    return { profile, hasExternalVoiceConfig };
}

export function applyImportedProfile(
    current: UserProfile,
    imported: UserProfile,
    allowExternalVoice: boolean
): UserProfile {
    return {
        ...imported,
        // Preserva o PIN local do aparelho
        caregiverPinHash: current.caregiverPinHash,
        // Preserva a calibração local se o perfil importado não tiver calibração
        calibration:
            Object.keys(imported.calibration).length > 0
                ? imported.calibration
                : current.calibration,
        // Só aplica provedores/endpoints externos de voz com consentimento explícito
        ttsProvider: allowExternalVoice ? imported.ttsProvider : "native",
        piperEndpoint: allowExternalVoice ? imported.piperEndpoint : current.piperEndpoint,
        cloudEndpoint: allowExternalVoice ? imported.cloudEndpoint : current.cloudEndpoint,
        cloudVoiceId: allowExternalVoice ? imported.cloudVoiceId : current.cloudVoiceId,
    };
}

export function ttsOptionsFromProfile(
    profile: UserProfile,
    onFallback?: (reason: string) => void
): TtsOptions {
    return {
        rate: profile.voiceRate,
        voiceURI: profile.voiceURI || undefined,
        genderPref: profile.voiceGenderPref,
        provider: profile.ttsProvider,
        piperEndpoint: profile.piperEndpoint || undefined,
        cloudEndpoint: profile.cloudEndpoint || undefined,
        cloudVoiceId: profile.cloudVoiceId || undefined,
        onFallback,
    };
}

export function loadProfile(): UserProfile {
    if (typeof window === "undefined") return DEFAULT_PROFILE;
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_PROFILE;
        const parsed = JSON.parse(raw) as unknown;
        const validated = validateAndNormalizeProfile(parsed);
        return validated ? validated.profile : DEFAULT_PROFILE;
    } catch {
        return DEFAULT_PROFILE;
    }
}

export function saveProfile(profile: UserProfile): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export function stripSensitiveForShare(profile: UserProfile): UserProfile {
    return {
        ...profile,
        caregiverPinHash: "",
        // Por privacidade, links/QR não enviam endpoints de voz externa nem calibração específica de outra câmera
        ttsProvider: "native",
        piperEndpoint: DEFAULT_PIPER_ENDPOINT,
        cloudEndpoint: "",
        cloudVoiceId: "",
        calibration: {},
    };
}

export const QR_MAX_URL_CHARS = 2200;

function bytesToBase64Url(bytes: Uint8Array): string {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value: string): Uint8Array {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLen));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function encodeProfileToHash(profile: UserProfile): string {
    const safeProfile = stripSensitiveForShare(profile);
    const json = JSON.stringify(safeProfile);
    return bytesToBase64Url(new TextEncoder().encode(json));
}

export async function encodeProfileToHashCompressed(profile: UserProfile): Promise<string> {
    const plain = encodeProfileToHash(profile);
    if (typeof CompressionStream === "undefined") {
        return plain;
    }
    try {
        const safeProfile = stripSensitiveForShare(profile);
        const rawBytes = new TextEncoder().encode(JSON.stringify(safeProfile));
        const stream = new Blob([rawBytes])
            .stream()
            .pipeThrough(new CompressionStream("deflate-raw"));
        const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
        const encoded = `z:${bytesToBase64Url(compressed)}`;
        return encoded.length < plain.length ? encoded : plain;
    } catch {
        return plain;
    }
}

export function decodeProfileFromHash(hashValue: string): ValidatedProfileImport | null {
    try {
        if (hashValue.startsWith("z:")) return null;
        const bytes = base64UrlToBytes(hashValue);
        const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
        return validateAndNormalizeProfile(parsed);
    } catch {
        return null;
    }
}

export async function decodeProfileFromHashAsync(
    hashValue: string
): Promise<ValidatedProfileImport | null> {
    if (!hashValue.startsWith("z:")) {
        return decodeProfileFromHash(hashValue);
    }
    if (typeof DecompressionStream === "undefined") {
        return null;
    }
    try {
        const compressed = base64UrlToBytes(hashValue.slice(2));
        const copy = new Uint8Array(compressed.byteLength);
        copy.set(compressed);
        const stream = new Blob([copy])
            .stream()
            .pipeThrough(new DecompressionStream("deflate-raw"));
        const decompressed = await new Response(stream).text();
        const parsed = JSON.parse(decompressed) as unknown;
        return validateAndNormalizeProfile(parsed);
    } catch {
        return null;
    }
}

export function exportProfileToJson(profile: UserProfile): string {
    const exportable = {
        ...profile,
        caregiverPinHash: "",
    };
    return JSON.stringify(exportable, null, 2);
}

export function importProfileFromJson(jsonText: string): ValidatedProfileImport | null {
    try {
        const parsed = JSON.parse(jsonText) as unknown;
        return validateAndNormalizeProfile(parsed);
    } catch {
        return null;
    }
}

export async function hashPin(pin: string): Promise<string> {
    const clean = pin.trim();
    if (!clean) return "";
    const payload = `olhar-livre-pin-v1:${clean}`;

    if (typeof crypto !== "undefined" && crypto.subtle) {
        const digest = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(payload)
        );
        return Array.from(new Uint8Array(digest))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
    }

    // Fallback determinístico caso crypto.subtle não esteja disponível (HTTP não-localhost)
    let h = 2166136261;
    for (let i = 0; i < payload.length; i++) {
        h ^= payload.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return `fnv1a:${(h >>> 0).toString(16)}`;
}
