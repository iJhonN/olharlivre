"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
    COR_OPCOES,
    DEFAULT_PROFILE,
    QR_MAX_URL_CHARS,
    applyImportedProfile,
    encodeProfileToHashCompressed,
    ensurePageActionCount,
    exportProfileToJson,
    hashPin,
    importProfileFromJson,
    loadProfile,
    saveProfile,
    ttsOptionsFromProfile,
    type ActionItem,
    type ActionType,
    type ButtonSizePref,
    type FontSizePref,
    type GridLayoutPref,
    type UserProfile,
    type ValidatedProfileImport,
} from "@/core/storage/profile";
import {
    falar,
    listarVozesPtBr,
    type AvailableVoice,
    type TtsProvider,
    type VoiceGenderPref,
} from "@/core/speech/tts";

const ACTION_TYPE_OPTIONS: Array<{ value: ActionType; label: string }> = [
    { value: "fala", label: "Falar frase" },
    { value: "alarme", label: "Alarme de ajuda (sonoro + visual)" },
    { value: "teclado", label: "Abrir teclado" },
    { value: "proxima_pagina", label: "Ir para próxima página" },
    { value: "categorias", label: "Abrir menu de páginas" },
];

export default function CuidadorPage() {
    const router = useRouter();
    const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
    const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
        JSON.stringify(DEFAULT_PROFILE)
    );
    const [hydrated, setHydrated] = useState(false);
    const [vozes, setVozes] = useState<AvailableVoice[]>([]);
    const [origin, setOrigin] = useState("");
    const [qrUrl, setQrUrl] = useState("");
    const [salvoMsg, setSalvoMsg] = useState<string | null>(null);
    const [avisoVoz, setAvisoVoz] = useState<string | null>(null);
    const [copiadoMsg, setCopiadoMsg] = useState<string | null>(null);

    // PIN de proteção do modo cuidador
    const [pinDesbloqueado, setPinDesbloqueado] = useState(false);
    const [pinEntrada, setPinEntrada] = useState("");
    const [pinErro, setPinErro] = useState<string | null>(null);
    const [novoPin, setNovoPin] = useState("");
    const [confirmarNovoPin, setConfirmarNovoPin] = useState("");
    const [pinStatusMsg, setPinStatusMsg] = useState<string | null>(null);

    // Confirmação de saída com alterações não salvas
    const [mostrarConfirmarSaida, setMostrarConfirmarSaida] = useState(false);

    // Importação por arquivo JSON
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [importArquivoPendente, setImportArquivoPendente] =
        useState<ValidatedProfileImport | null>(null);
    const [permitirVozExternaArquivo, setPermitirVozExternaArquivo] = useState(false);

    useEffect(() => {
        const initId = window.setTimeout(() => {
            const loaded = loadProfile();
            setProfile(loaded);
            setSavedSnapshot(JSON.stringify(loaded));
            setOrigin(window.location.origin);
            setVozes(listarVozesPtBr());
            setHydrated(true);
        }, 0);

        const atualizarVozes = () => {
            setVozes(listarVozesPtBr());
        };

        if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.addEventListener("voiceschanged", atualizarVozes);
            return () => {
                window.clearTimeout(initId);
                window.speechSynthesis.removeEventListener("voiceschanged", atualizarVozes);
            };
        }

        return () => window.clearTimeout(initId);
    }, []);

    const hasUnsavedChanges = useMemo(
        () => hydrated && JSON.stringify(profile) !== savedSnapshot,
        [hydrated, profile, savedSnapshot]
    );

    // Avisa o navegador antes de fechar a aba se houver edições não salvas
    useEffect(() => {
        if (!hasUnsavedChanges) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
        };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => window.removeEventListener("beforeunload", onBeforeUnload);
    }, [hasUnsavedChanges]);

    useEffect(() => {
        if (!origin) return;
        let cancelled = false;
        void encodeProfileToHashCompressed(profile).then((hash) => {
            if (!cancelled) {
                setQrUrl(`${origin}/#p=${hash}`);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [origin, profile]);

    const qrFits = qrUrl.length > 0 && qrUrl.length <= QR_MAX_URL_CHARS;

    const acaoCount: 3 | 6 = profile.gridLayout === "2x3" ? 6 : 3;

    const atualizarAcao = (
        pageIndex: number,
        acaoIndex: number,
        patch: Partial<ActionItem>
    ) => {
        setProfile((prev) => {
            const count: 3 | 6 = prev.gridLayout === "2x3" ? 6 : 3;
            const paginas = prev.paginas.map((pag, i) => {
                if (i !== pageIndex) return pag;
                const acoes = ensurePageActionCount(pag.acoes, count);
                acoes[acaoIndex] = { ...acoes[acaoIndex], ...patch };
                return { ...pag, acoes };
            });
            return { ...prev, paginas };
        });
    };

    const alterarGridLayout = (layout: GridLayoutPref) => {
        const targetCount: 3 | 6 = layout === "2x3" ? 6 : 3;
        setProfile((prev) => ({
            ...prev,
            gridLayout: layout,
            paginas: prev.paginas.map((pag) => ({
                ...pag,
                acoes: ensurePageActionCount(pag.acoes, targetCount),
            })),
        }));
    };

    const adicionarPagina = () => {
        const id = Date.now();
        const baseAcoes: ActionItem[] = [
            { id: `a1-${id}`, label: "OPÇÃO 1", fala: "Opção um", cor: "bg-sky-600 text-white", tipo: "fala" },
            { id: `a2-${id}`, label: "OPÇÃO 2", fala: "Opção dois", cor: "bg-emerald-600 text-white", tipo: "fala" },
            { id: `a3-${id}`, label: "OPÇÃO 3", fala: "Opção três", cor: "bg-slate-700 text-white", tipo: "fala" },
        ];
        setProfile((prev) => ({
            ...prev,
            paginas: [
                ...prev.paginas,
                {
                    id: `pag-${id}`,
                    titulo: `Página ${prev.paginas.length + 1}`,
                    acoes: ensurePageActionCount(baseAcoes, prev.gridLayout === "2x3" ? 6 : 3),
                },
            ],
        }));
    };

    const removerPagina = (idx: number) => {
        setProfile((prev) => {
            if (prev.paginas.length <= 1) return prev;
            return { ...prev, paginas: prev.paginas.filter((_, i) => i !== idx) };
        });
    };

    const salvarLocal = () => {
        saveProfile(profile);
        setSavedSnapshot(JSON.stringify(profile));
        setSalvoMsg("Configurações salvas neste aparelho.");
        window.setTimeout(() => setSalvoMsg(null), 3000);
    };

    const testarVoz = async () => {
        setAvisoVoz(null);
        const result = await falar(
            "Olá, esta é uma prévia da voz configurada no Olhar Livre.",
            ttsOptionsFromProfile(profile, (reason) => setAvisoVoz(reason))
        );
        if (!result.fellBackToNative) {
            setAvisoVoz(
                result.providerUsed === "native"
                    ? null
                    : `Usando provedor de voz: ${result.providerUsed}.`
            );
        }
    };

    const exportarArquivo = () => {
        const json = exportProfileToJson(profile);
        const blob = new Blob([json], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "olhar-livre-perfil.json";
        a.click();
        URL.revokeObjectURL(url);
        setSalvoMsg("Arquivo de perfil exportado.");
        window.setTimeout(() => setSalvoMsg(null), 2500);
    };

    const aoSelecionarArquivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        try {
            const text = await file.text();
            const parsed = importProfileFromJson(text);
            if (!parsed) {
                setSalvoMsg("Arquivo inválido: verifique se é um JSON exportado do Olhar Livre.");
                return;
            }
            setPermitirVozExternaArquivo(false);
            setImportArquivoPendente(parsed);
        } catch {
            setSalvoMsg("Não foi possível ler o arquivo selecionado.");
        }
    };

    const confirmarImportArquivo = () => {
        if (!importArquivoPendente) return;
        const merged = applyImportedProfile(
            profile,
            importArquivoPendente.profile,
            permitirVozExternaArquivo
        );
        setProfile(merged);
        saveProfile(merged);
        setSavedSnapshot(JSON.stringify(merged));
        setImportArquivoPendente(null);
        setSalvoMsg("Perfil importado do arquivo e salvo neste aparelho.");
        window.setTimeout(() => setSalvoMsg(null), 3000);
    };

    const verificarPin = async (e: React.FormEvent) => {
        e.preventDefault();
        setPinErro(null);
        const hashed = await hashPin(pinEntrada);
        if (hashed === profile.caregiverPinHash) {
            setPinDesbloqueado(true);
            setPinEntrada("");
        } else {
            setPinErro("PIN incorreto. Tente novamente.");
        }
    };

    const definirPin = async (e: React.FormEvent) => {
        e.preventDefault();
        setPinStatusMsg(null);
        const limpo = novoPin.trim();
        if (!/^\d{4,6}$/.test(limpo)) {
            setPinStatusMsg("Use de 4 a 6 números para o PIN.");
            return;
        }
        if (limpo !== confirmarNovoPin.trim()) {
            setPinStatusMsg("Os dois campos de PIN não coincidem.");
            return;
        }
        const hashed = await hashPin(limpo);
        const persisted = loadProfile();
        const persistedWithPin = { ...persisted, caregiverPinHash: hashed };
        saveProfile(persistedWithPin);
        setSavedSnapshot(JSON.stringify(persistedWithPin));
        setProfile((prev) => ({ ...prev, caregiverPinHash: hashed }));
        setNovoPin("");
        setConfirmarNovoPin("");
        setPinDesbloqueado(true);
        setPinStatusMsg("PIN do modo cuidador salvo com sucesso (rascunhos pendentes não foram alterados).");
    };

    const removerPin = () => {
        const persisted = loadProfile();
        const persistedWithoutPin = { ...persisted, caregiverPinHash: "" };
        saveProfile(persistedWithoutPin);
        setSavedSnapshot(JSON.stringify(persistedWithoutPin));
        setProfile((prev) => ({ ...prev, caregiverPinHash: "" }));
        setPinStatusMsg("Proteção por PIN removida.");
    };

    const tentarVoltar = () => {
        if (hasUnsavedChanges) {
            setMostrarConfirmarSaida(true);
        } else {
            router.push("/");
        }
    };

    // Tela de bloqueio por PIN se configurado
    if (hydrated && profile.caregiverPinHash && !pinDesbloqueado) {
        return (
            <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6 flex items-center justify-center">
                <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
                    <div>
                        <h1 className="text-xl font-bold text-cyan-300">
                            Modo Cuidador Protegido
                        </h1>
                        <p className="text-sm text-slate-400 mt-1">
                            Digite o PIN de 4 a 6 números para editar as configurações.
                        </p>
                    </div>

                    <form onSubmit={verificarPin} className="space-y-4">
                        <label className="flex flex-col gap-1 text-sm">
                            <span className="text-slate-300">PIN do cuidador</span>
                            <input
                                type="password"
                                inputMode="numeric"
                                autoComplete="off"
                                maxLength={6}
                                value={pinEntrada}
                                onChange={(e) => setPinEntrada(e.target.value.replace(/\D/g, ""))}
                                placeholder="••••"
                                className="rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-xl tracking-widest text-center"
                            />
                        </label>

                        {pinErro && (
                            <p role="alert" className="text-sm text-rose-300">
                                {pinErro}
                            </p>
                        )}

                        <div className="flex items-center gap-2">
                            <button
                                type="submit"
                                className="flex-1 rounded-xl bg-cyan-700 py-2.5 text-sm font-bold hover:bg-cyan-600"
                            >
                                Desbloquear
                            </button>
                            <Link
                                href="/"
                                className="rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold hover:bg-slate-700"
                            >
                                Voltar ao app
                            </Link>
                        </div>
                    </form>
                </div>
            </main>
        );
    }

    const calibratedCount = Object.keys(profile.calibration ?? {}).length;

    return (
        <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
            <div className="mx-auto max-w-6xl space-y-6">
                <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-4 border border-slate-800">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-bold">Painel do Cuidador</h1>
                            {hasUnsavedChanges && (
                                <span className="rounded-lg bg-amber-950 border border-amber-600/60 px-2 py-0.5 text-xs font-semibold text-amber-200">
                                    Alterações não salvas
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-slate-400">
                            Edite páginas, palavras, tamanhos, tempos, calibração e voz. Tudo fica salvo
                            localmente neste aparelho.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={salvarLocal}
                            className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
                        >
                            Salvar aqui
                        </button>
                        <button
                            type="button"
                            onClick={tentarVoltar}
                            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold hover:bg-slate-700"
                        >
                            Voltar ao app
                        </button>
                    </div>
                </header>

                {salvoMsg && (
                    <div
                        role="status"
                        className="rounded-xl border border-emerald-700/50 bg-emerald-950 px-4 py-2 text-sm text-emerald-200"
                    >
                        {salvoMsg}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
                    <div className="space-y-4">
                        {/* Configurações de interação e aparência */}
                        <section className="rounded-2xl bg-slate-900 p-4 border border-slate-800 space-y-4">
                            <h2 className="text-base font-bold text-cyan-300">
                                Interação, Tempos e Aparência
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Tempo de permanência (ms)</span>
                                    <input
                                        type="number"
                                        min={600}
                                        max={5000}
                                        step={100}
                                        value={profile.dwellMs}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                dwellMs: Number(e.target.value) || 1300,
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    />
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Tempo da piscada longa (ms)</span>
                                    <input
                                        type="number"
                                        min={300}
                                        max={1800}
                                        step={50}
                                        value={profile.longBlinkMs}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                longBlinkMs: Number(e.target.value) || 650,
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    />
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Grade de botões por página</span>
                                    <select
                                        value={profile.gridLayout}
                                        onChange={(e) =>
                                            alterarGridLayout(e.target.value as GridLayoutPref)
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    >
                                        <option value="1x3">1×3 (3 botões gigantes — recomendado)</option>
                                        <option value="2x3">2×3 (6 botões — exige calibração vertical)</option>
                                    </select>
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Tamanho dos botões</span>
                                    <select
                                        value={profile.buttonSize}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                buttonSize: e.target.value as ButtonSizePref,
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    >
                                        <option value="normal">Normal (mais margem)</option>
                                        <option value="large">Grande (padrão)</option>
                                        <option value="xlarge">Extra grande (tela cheia)</option>
                                    </select>
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Tamanho da fonte</span>
                                    <select
                                        value={profile.fontSize}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                fontSize: e.target.value as FontSizePref,
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    >
                                        <option value="normal">Normal</option>
                                        <option value="large">Grande (padrão)</option>
                                        <option value="xlarge">Extra grande</option>
                                    </select>
                                </label>

                                <div className="flex flex-col justify-end gap-2 text-sm">
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={profile.blinkSwitchesPage}
                                            onChange={(e) =>
                                                setProfile((p) => ({
                                                    ...p,
                                                    blinkSwitchesPage: e.target.checked,
                                                }))
                                            }
                                            className="h-4 w-4 accent-cyan-500"
                                        />
                                        <span>Piscada longa muda de página</span>
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={profile.invertY}
                                            onChange={(e) =>
                                                setProfile((p) => ({
                                                    ...p,
                                                    invertY: e.target.checked,
                                                }))
                                            }
                                            className="h-4 w-4 accent-cyan-500"
                                        />
                                        <span>Inverter eixo vertical (Y)</span>
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={profile.autoStartCamera}
                                            onChange={(e) =>
                                                setProfile((p) => ({
                                                    ...p,
                                                    autoStartCamera: e.target.checked,
                                                }))
                                            }
                                            className="h-4 w-4 accent-cyan-500"
                                        />
                                        <span>Ligar câmera ao abrir (se permitida)</span>
                                    </label>
                                </div>
                            </div>
                        </section>

                        {/* Calibração do olhar */}
                        <section className="rounded-2xl bg-slate-900 p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-bold text-cyan-300">
                                    Calibração do Olhar
                                </h2>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    {calibratedCount > 0
                                        ? `Calibração salva com ${calibratedCount} ponto(s).`
                                        : "Ainda não calibrado. Faça a calibração guiada para maior precisão."}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    href="/?calibrar=1"
                                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold hover:bg-indigo-500"
                                >
                                    Abrir calibração guiada
                                </Link>
                                {calibratedCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setProfile((p) => ({ ...p, calibration: {} }))
                                        }
                                        className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
                                    >
                                        Limpar calibração
                                    </button>
                                )}
                            </div>
                        </section>

                        {/* Configurações de voz */}
                        <section className="rounded-2xl bg-slate-900 p-4 border border-slate-800 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-base font-bold text-cyan-300">
                                    Voz e Síntese de Fala
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => void testarVoz()}
                                    className="rounded-xl bg-cyan-700 px-3.5 py-1.5 text-sm font-semibold hover:bg-cyan-600"
                                >
                                    Testar voz
                                </button>
                            </div>

                            {avisoVoz && (
                                <div
                                    role="status"
                                    className="rounded-xl border border-amber-600/60 bg-amber-950/70 px-3 py-2 text-xs text-amber-100"
                                >
                                    {avisoVoz}
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Motor de voz</span>
                                    <select
                                        value={profile.ttsProvider}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                ttsProvider: e.target.value as TtsProvider,
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    >
                                        <option value="native">Nativa do aparelho (offline)</option>
                                        <option value="piper">Piper local (offline)</option>
                                        <option value="cloud">Serviço externo / nuvem (online)</option>
                                    </select>
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Preferência de gênero</span>
                                    <select
                                        value={profile.voiceGenderPref}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                voiceGenderPref: e.target.value as VoiceGenderPref,
                                                voiceURI: "",
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    >
                                        <option value="auto">Automática</option>
                                        <option value="female">Feminina</option>
                                        <option value="male">Masculina</option>
                                    </select>
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Voz do dispositivo</span>
                                    <select
                                        value={profile.voiceURI}
                                        onChange={(e) =>
                                            setProfile((p) => ({ ...p, voiceURI: e.target.value }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    >
                                        <option value="">Usar preferência automática</option>
                                        {vozes.map((v) => (
                                            <option key={v.voiceURI} value={v.voiceURI}>
                                                {v.name} ({v.lang})
                                                {v.genderHint === "female"
                                                    ? " · F"
                                                    : v.genderHint === "male"
                                                        ? " · M"
                                                        : ""}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">
                                        Velocidade ({profile.voiceRate.toFixed(2)}x)
                                    </span>
                                    <input
                                        type="range"
                                        min={0.6}
                                        max={1.4}
                                        step={0.05}
                                        value={profile.voiceRate}
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                voiceRate: Number(e.target.value),
                                            }))
                                        }
                                        className="mt-2 accent-cyan-500"
                                    />
                                </label>
                            </div>

                            {profile.ttsProvider === "piper" && (
                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">
                                        Endereço do servidor Piper local (GET ?text=...)
                                    </span>
                                    <input
                                        type="url"
                                        value={profile.piperEndpoint}
                                        placeholder="http://127.0.0.1:5002/api/tts"
                                        onChange={(e) =>
                                            setProfile((p) => ({
                                                ...p,
                                                piperEndpoint: e.target.value,
                                            }))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    />
                                </label>
                            )}

                            {profile.ttsProvider === "cloud" && (
                                <div className="space-y-3 rounded-xl border border-amber-600/60 bg-amber-950/40 p-3">
                                    <p className="text-xs text-amber-200">
                                        <strong>Aviso de privacidade (LGPD):</strong> ao usar voz na
                                        nuvem, o texto falado será enviado pela internet ao endereço
                                        configurado abaixo. Se o serviço falhar ou estiver sem rede,
                                        o app usa automaticamente a voz nativa do aparelho.
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <label className="flex flex-col gap-1 text-sm">
                                            <span className="text-slate-300">
                                                URL do endpoint de voz (POST JSON)
                                            </span>
                                            <input
                                                type="url"
                                                value={profile.cloudEndpoint}
                                                placeholder="https://seu-servidor/tts"
                                                onChange={(e) =>
                                                    setProfile((p) => ({
                                                        ...p,
                                                        cloudEndpoint: e.target.value,
                                                    }))
                                                }
                                                className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                            />
                                        </label>
                                        <label className="flex flex-col gap-1 text-sm">
                                            <span className="text-slate-300">
                                                ID da voz (opcional)
                                            </span>
                                            <input
                                                type="text"
                                                value={profile.cloudVoiceId}
                                                placeholder="ex.: pt-br-clara"
                                                onChange={(e) =>
                                                    setProfile((p) => ({
                                                        ...p,
                                                        cloudVoiceId: e.target.value,
                                                    }))
                                                }
                                                className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                            />
                                        </label>
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* Páginas */}
                        {profile.paginas.map((pag, pIdx) => {
                            const acoes = ensurePageActionCount(pag.acoes, acaoCount);
                            return (
                                <section
                                    key={pag.id}
                                    className="rounded-2xl bg-slate-900 p-4 border border-slate-800 space-y-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <input
                                            aria-label={`Título da página ${pIdx + 1}`}
                                            value={pag.titulo}
                                            onChange={(e) =>
                                                setProfile((prev) => ({
                                                    ...prev,
                                                    paginas: prev.paginas.map((item, i) =>
                                                        i === pIdx
                                                            ? { ...item, titulo: e.target.value }
                                                            : item
                                                    ),
                                                }))
                                            }
                                            className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-base font-bold"
                                        />
                                        {profile.paginas.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removerPagina(pIdx)}
                                                className="rounded-lg bg-rose-950 border border-rose-800 px-3 py-1 text-xs text-rose-200 hover:bg-rose-900"
                                            >
                                                Remover página
                                            </button>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        {acoes.map((acao, aIdx) => {
                                            const colLabel =
                                                aIdx % 3 === 0
                                                    ? "Esquerda"
                                                    : aIdx % 3 === 1
                                                        ? "Centro"
                                                        : "Direita";
                                            const rowLabel =
                                                acaoCount === 6
                                                    ? aIdx < 3
                                                        ? "Superior · "
                                                        : "Inferior · "
                                                    : "";

                                            return (
                                                <div
                                                    key={`${pag.id}-${aIdx}`}
                                                    className="rounded-xl bg-slate-950 p-3 border border-slate-800 space-y-2"
                                                >
                                                    <div className="text-xs font-semibold text-cyan-300">
                                                        {rowLabel}
                                                        {colLabel}
                                                    </div>
                                                    <input
                                                        aria-label={`Texto no botão ${rowLabel}${colLabel}`}
                                                        value={acao.label}
                                                        placeholder="Texto no botão"
                                                        onChange={(e) =>
                                                            atualizarAcao(pIdx, aIdx, {
                                                                label: e.target.value,
                                                            })
                                                        }
                                                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm"
                                                    />
                                                    <input
                                                        aria-label={`Frase falada ${rowLabel}${colLabel}`}
                                                        value={acao.fala}
                                                        placeholder="Frase falada"
                                                        onChange={(e) =>
                                                            atualizarAcao(pIdx, aIdx, {
                                                                fala: e.target.value,
                                                            })
                                                        }
                                                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm"
                                                    />
                                                    <select
                                                        aria-label={`Tipo de ação ${rowLabel}${colLabel}`}
                                                        value={acao.tipo ?? "fala"}
                                                        onChange={(e) =>
                                                            atualizarAcao(pIdx, aIdx, {
                                                                tipo: e.target.value as ActionType,
                                                            })
                                                        }
                                                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm"
                                                    >
                                                        {ACTION_TYPE_OPTIONS.map((t) => (
                                                            <option key={t.value} value={t.value}>
                                                                {t.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <select
                                                        aria-label={`Cor do botão ${rowLabel}${colLabel}`}
                                                        value={acao.cor}
                                                        onChange={(e) =>
                                                            atualizarAcao(pIdx, aIdx, {
                                                                cor: e.target.value,
                                                            })
                                                        }
                                                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm"
                                                    >
                                                        {COR_OPCOES.map((c) => (
                                                            <option key={c.value} value={c.value}>
                                                                {c.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>
                            );
                        })}

                        <button
                            type="button"
                            onClick={adicionarPagina}
                            className="w-full rounded-xl border border-dashed border-slate-700 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-900"
                        >
                            + Adicionar página
                        </button>

                        {/* Proteção por PIN */}
                        <section className="rounded-2xl bg-slate-900 p-4 border border-slate-800 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base font-bold text-cyan-300">
                                        Proteção do Modo Cuidador (PIN)
                                    </h2>
                                    <p className="text-xs text-slate-400">
                                        {profile.caregiverPinHash
                                            ? "PIN ativo neste aparelho para evitar alterações acidentais."
                                            : "Opcional: defina um PIN de 4 a 6 números para proteger este painel."}
                                    </p>
                                </div>
                                {profile.caregiverPinHash && (
                                    <button
                                        type="button"
                                        onClick={removerPin}
                                        className="rounded-xl bg-rose-950 border border-rose-800 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900"
                                    >
                                        Remover PIN
                                    </button>
                                )}
                            </div>

                            <form
                                onSubmit={definirPin}
                                className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                            >
                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Novo PIN (4–6 dígitos)</span>
                                    <input
                                        type="password"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={novoPin}
                                        onChange={(e) =>
                                            setNovoPin(e.target.value.replace(/\D/g, ""))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">
                                    <span className="text-slate-300">Confirmar PIN</span>
                                    <input
                                        type="password"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={confirmarNovoPin}
                                        onChange={(e) =>
                                            setConfirmarNovoPin(e.target.value.replace(/\D/g, ""))
                                        }
                                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    className="rounded-xl bg-cyan-700 px-4 py-2 text-sm font-semibold hover:bg-cyan-600"
                                >
                                    {profile.caregiverPinHash ? "Alterar PIN" : "Ativar PIN"}
                                </button>
                            </form>

                            {pinStatusMsg && (
                                <p role="status" className="text-xs text-cyan-200">
                                    {pinStatusMsg}
                                </p>
                            )}
                        </section>
                    </div>

                    {/* Coluna lateral: QR Code e Backup em arquivo */}
                    <aside className="space-y-4 h-fit lg:sticky lg:top-6">
                        <div className="rounded-2xl bg-slate-900 p-5 border border-slate-800 flex flex-col items-center gap-4">
                            <h2 className="text-base font-bold">QR Code de Configuração</h2>
                            {qrFits ? (
                                <div className="rounded-2xl bg-white p-4">
                                    <QRCodeSVG
                                        value={qrUrl}
                                        size={220}
                                        level="M"
                                        title="QR Code de configuração do Olhar Livre"
                                    />
                                </div>
                            ) : qrUrl ? (
                                <div className="w-full rounded-xl border border-amber-600/60 bg-amber-950/60 p-4 text-center text-xs text-amber-100">
                                    Perfil grande demais para QR Code ({qrUrl.length} caracteres). Use{" "}
                                    <strong>Exportar perfil (.json)</strong> logo abaixo.
                                </div>
                            ) : null}
                            <p className="text-xs text-slate-400 text-center">
                                Escaneie com a câmera do aparelho do usuário. Por privacidade, o PIN
                                e servidores de voz externos não entram no QR Code, e o aparelho
                                sempre pedirá confirmação antes de aplicar.
                            </p>
                            <button
                                type="button"
                                disabled={!qrUrl}
                                onClick={() => {
                                    void navigator.clipboard?.writeText(qrUrl);
                                    setCopiadoMsg("Link copiado!");
                                    window.setTimeout(() => setCopiadoMsg(null), 2000);
                                }}
                                className="w-full rounded-xl bg-slate-800 py-2 text-sm font-semibold hover:bg-slate-700 disabled:opacity-40"
                            >
                                {copiadoMsg ?? "Copiar link"}
                            </button>
                        </div>

                        <div className="rounded-2xl bg-slate-900 p-5 border border-slate-800 space-y-3">
                            <h2 className="text-base font-bold">Exportar / Importar Arquivo</h2>
                            <p className="text-xs text-slate-400">
                                Salve uma cópia de segurança em arquivo JSON para trocar de aparelho
                                mesmo sem internet.
                            </p>
                            <div className="flex flex-col gap-2">
                                <button
                                    type="button"
                                    onClick={exportarArquivo}
                                    className="w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold hover:bg-indigo-500"
                                >
                                    Exportar perfil (.json)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full rounded-xl bg-slate-800 py-2 text-sm font-semibold hover:bg-slate-700"
                                >
                                    Importar perfil (.json)
                                </button>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="application/json,.json"
                                    aria-label="Selecionar arquivo JSON de perfil"
                                    onChange={(e) => void aoSelecionarArquivo(e)}
                                    className="sr-only"
                                />
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            {/* Modal de confirmação de saída com alterações não salvas */}
            {mostrarConfirmarSaida && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Alterações não salvas"
                    className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
                >
                    <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4">
                        <h2 className="text-lg font-bold text-amber-300">
                            Você tem alterações não salvas
                        </h2>
                        <p className="text-sm text-slate-300">
                            Deseja salvar suas mudanças antes de voltar ao aplicativo?
                        </p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setMostrarConfirmarSaida(false)}
                                className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
                            >
                                Continuar editando
                            </button>
                            <button
                                type="button"
                                onClick={() => router.push("/")}
                                className="rounded-xl bg-rose-800 px-3.5 py-2 text-sm font-semibold hover:bg-rose-700"
                            >
                                Sair sem salvar
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    saveProfile(profile);
                                    setSavedSnapshot(JSON.stringify(profile));
                                    router.push("/");
                                }}
                                className="rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-bold text-white hover:bg-emerald-600"
                            >
                                Salvar e voltar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de confirmação para importação de arquivo JSON */}
            {importArquivoPendente && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Confirmar importação de arquivo"
                    className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
                >
                    <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4">
                        <h2 className="text-lg font-bold text-cyan-300">
                            Importar perfil do arquivo?
                        </h2>
                        <p className="text-sm text-slate-300">
                            O arquivo contém{" "}
                            <strong>{importArquivoPendente.profile.paginas.length} página(s)</strong>{" "}
                            e substituirá o layout atual neste aparelho.
                        </p>

                        {importArquivoPendente.hasExternalVoiceConfig && (
                            <div className="rounded-xl border border-amber-600/70 bg-amber-950/70 p-3 space-y-2 text-xs text-amber-100">
                                <p className="font-bold">Aviso de privacidade:</p>
                                <p>
                                    O arquivo inclui configuração de voz externa (
                                    {importArquivoPendente.profile.ttsProvider}). Marque abaixo apenas
                                    se você confia neste endereço.
                                </p>
                                <label className="flex items-center gap-2 font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={permitirVozExternaArquivo}
                                        onChange={(e) =>
                                            setPermitirVozExternaArquivo(e.target.checked)
                                        }
                                        className="h-4 w-4 accent-amber-400"
                                    />
                                    Importar também o servidor de voz configurado
                                </label>
                            </div>
                        )}

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setImportArquivoPendente(null)}
                                className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold hover:bg-slate-700"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={confirmarImportArquivo}
                                className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-600"
                            >
                                Importar e salvar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
