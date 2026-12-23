"use client";

import {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
} from "react";
import type { HorizontalZone } from "@/core/vision/eyeTracker";
import {
    DEFAULT_PTBR_WORDS,
    applySuggestedWord,
    extractTypingContext,
    loadWordHistory,
    recordWordHistory,
    sugerirPalavras,
    type WordHistoryStore,
} from "@/core/prediction/predict";
import {
    INITIAL_KEYBOARD_VIEW,
    applyKeyboardCard,
    getKeyboardCards,
    getKeyboardHeaderLabel,
    type KeyboardCard,
    type KeyboardView,
} from "./keyboardState";

export interface KeyboardScannerHandle {
    handleLongBlink: () => void;
}

interface KeyboardScannerProps {
    enabled: boolean;
    paused: boolean;
    dwellMs: number;
    horizontalZone: HorizontalZone;
    faceDetected: boolean;
    eyesClosed?: boolean;
    onSpeak: (text: string) => void;
    onStopSpeak: () => void;
    onClose: () => void;
}

const ZONE_ORDER: Array<"left" | "center" | "right"> = ["left", "center", "right"];

export const KeyboardScanner = forwardRef<KeyboardScannerHandle, KeyboardScannerProps>(
    function KeyboardScanner(
        {
            enabled,
            paused,
            dwellMs,
            horizontalZone,
            faceDetected,
            eyesClosed = false,
            onSpeak,
            onStopSpeak,
            onClose,
        },
        ref
    ) {
        const [text, setText] = useState("");
        const [view, setView] = useState<KeyboardView>(INITIAL_KEYBOARD_VIEW);
        const [alvoAtivo, setAlvoAtivo] = useState<string | null>(null);
        const [progresso, setProgresso] = useState(0);
        const [dictionary, setDictionary] = useState<string[]>(DEFAULT_PTBR_WORDS);
        const [history, setHistory] = useState<WordHistoryStore>({ counts: {}, bigrams: {} });

        const timerRef = useRef<number | null>(null);
        const origemRef = useRef<"pointer" | "gaze" | null>(null);
        const activeTargetIdRef = useRef<string | null>(null);
        const lockedTargetIdRef = useRef<string | null>(null);
        const cooldownUntilRef = useRef<number>(0);

        const textRef = useRef(text);
        const viewRef = useRef(view);

        useEffect(() => {
            textRef.current = text;
        }, [text]);

        useEffect(() => {
            viewRef.current = view;
        }, [view]);

        // Carrega dicionário local offline e histórico de palavras do aparelho
        useEffect(() => {
            const id = window.setTimeout(() => {
                setHistory(loadWordHistory());
            }, 0);

            fetch("/words-ptbr.json")
                .then((res) => (res.ok ? res.json() : null))
                .then((words: unknown) => {
                    if (Array.isArray(words) && words.length > 0) {
                        setDictionary(words.filter((w): w is string => typeof w === "string"));
                    }
                })
                .catch(() => {
                    // Mantém DEFAULT_PTBR_WORDS embutido
                });

            return () => window.clearTimeout(id);
        }, []);

        const limparTimer = useCallback(() => {
            if (timerRef.current !== null) {
                cancelAnimationFrame(timerRef.current);
                timerRef.current = null;
            }
            origemRef.current = null;
            activeTargetIdRef.current = null;
            setProgresso(0);
        }, []);

        useEffect(() => () => limparTimer(), [limparTimer]);

        const topSuggestions = useMemo(() => {
            const { prefix, previousWord } = extractTypingContext(text);
            return sugerirPalavras(prefix, previousWord, {
                dictionary,
                history,
                limit: 3,
            });
        }, [dictionary, history, text]);

        useImperativeHandle(
            ref,
            () => ({
                handleLongBlink: () => {
                    if (!enabled || paused) return;
                    limparTimer();
                    setAlvoAtivo(null);
                    lockedTargetIdRef.current = null;

                    if (viewRef.current.kind !== "root") {
                        setView(INITIAL_KEYBOARD_VIEW);
                        return;
                    }
                    const trimmed = textRef.current.trim();
                    if (trimmed) {
                        setHistory(recordWordHistory(trimmed));
                        onSpeak(trimmed);
                    }
                },
            }),
            [enabled, limparTimer, onSpeak, paused]
        );

        const cards = useMemo(() => getKeyboardCards(view, text), [view, text]);

        const executarCard = useCallback(
            (card: KeyboardCard) => {
                if (paused) return;

                let nextSuggestions: string[] = [];
                if (card.action.type === "char") {
                    const candidateText = textRef.current + card.action.value.toLowerCase();
                    const { prefix, previousWord } = extractTypingContext(candidateText);
                    if (prefix.length >= 2) {
                        nextSuggestions = sugerirPalavras(prefix, previousWord, {
                            dictionary,
                            history,
                            limit: 2,
                        });
                    }
                }

                const result = applyKeyboardCard(
                    viewRef.current,
                    textRef.current,
                    card,
                    nextSuggestions
                );
                setView(result.nextView);
                setText(result.nextText);

                if (result.isTerminalSelection) {
                    cooldownUntilRef.current = performance.now() + 850;
                }

                if (result.effect === "speak" && result.spokenText) {
                    setHistory(recordWordHistory(result.spokenText));
                    onSpeak(result.spokenText);
                } else if (result.effect === "stop") {
                    onStopSpeak();
                } else if (result.effect === "exit") {
                    onClose();
                }
            },
            [dictionary, history, onClose, onSpeak, onStopSpeak, paused]
        );

        const iniciarDwell = useCallback(
            (card: KeyboardCard, origem: "pointer" | "gaze") => {
                if (paused || (origem === "gaze" && eyesClosed)) return;

                if (lockedTargetIdRef.current === card.id) {
                    return;
                }
                if (lockedTargetIdRef.current && lockedTargetIdRef.current !== card.id) {
                    lockedTargetIdRef.current = null;
                }

                if (
                    origemRef.current === origem &&
                    timerRef.current !== null &&
                    activeTargetIdRef.current === card.id
                ) {
                    return;
                }

                limparTimer();
                origemRef.current = origem;
                activeTargetIdRef.current = card.id;
                setAlvoAtivo(card.id);

                const duracao = Math.max(dwellMs || 1300, 700);
                let inicio = performance.now();

                const tick = (agora: number) => {
                    if (origem === "gaze" && agora < cooldownUntilRef.current) {
                        inicio = agora;
                        setProgresso(0);
                        timerRef.current = requestAnimationFrame(tick);
                        return;
                    }

                    const p = Math.min((agora - inicio) / duracao, 1);
                    setProgresso(p);

                    if (p >= 1) {
                        lockedTargetIdRef.current = card.id;
                        limparTimer();
                        setAlvoAtivo(null);
                        executarCard(card);
                        return;
                    }
                    timerRef.current = requestAnimationFrame(tick);
                };

                timerRef.current = requestAnimationFrame(tick);
            },
            [dwellMs, executarCard, eyesClosed, limparTimer, paused]
        );

        const cancelarDwell = useCallback(
            (origem?: "pointer" | "gaze") => {
                if (origem && origemRef.current && origemRef.current !== origem) return;
                lockedTargetIdRef.current = null;
                limparTimer();
                setAlvoAtivo(null);
            },
            [limparTimer]
        );

        const cardPorOlhar = useMemo(() => {
            if (!enabled || paused || !faceDetected || eyesClosed) return null;
            const idx = ZONE_ORDER.indexOf(horizontalZone as "left" | "center" | "right");
            if (idx === -1) return null;
            return cards[idx] ?? null;
        }, [cards, enabled, eyesClosed, faceDetected, horizontalZone, paused]);

        useEffect(() => {
            if (!enabled || paused || !faceDetected || eyesClosed || !cardPorOlhar) {
                if (origemRef.current === "gaze" || !faceDetected || paused || eyesClosed) {
                    lockedTargetIdRef.current = null;
                    if (timerRef.current !== null) {
                        cancelAnimationFrame(timerRef.current);
                        timerRef.current = null;
                    }
                    origemRef.current = null;
                    activeTargetIdRef.current = null;
                }
                return;
            }
            iniciarDwell(cardPorOlhar, "gaze");
        }, [cardPorOlhar, enabled, eyesClosed, faceDetected, iniciarDwell, paused]);

        if (!enabled) return null;

        return (
            <section
                aria-label="Teclado pelo olhar"
                className="fixed inset-0 z-50 bg-slate-950 text-slate-100 p-3 md:p-4 flex flex-col gap-3 select-none"
            >
                <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3 shrink-0">
                    <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                            {paused
                                ? "Rastreamento pausado · Feche os olhos por 2s para retomar"
                                : getKeyboardHeaderLabel(view)}
                        </div>
                        <div
                            aria-live="polite"
                            className="truncate text-2xl md:text-4xl font-black text-white"
                        >
                            {text || "Olhe para uma coluna para digitar..."}
                        </div>
                        {topSuggestions.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] uppercase tracking-wider text-slate-400">
                                    Sugestões:
                                </span>
                                {topSuggestions.map((word) => (
                                    <button
                                        key={word}
                                        type="button"
                                        onClick={() => {
                                            setText((prev) => applySuggestedWord(prev, word));
                                            setView(INITIAL_KEYBOARD_VIEW);
                                        }}
                                        className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-0.5 text-xs font-semibold text-cyan-200 hover:bg-slate-700"
                                    >
                                        {word}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {view.kind !== "root" && (
                            <button
                                type="button"
                                onClick={() => {
                                    limparTimer();
                                    setAlvoAtivo(null);
                                    setView(INITIAL_KEYBOARD_VIEW);
                                }}
                                className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                            >
                                Ver A–Z
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                const trimmed = text.trim();
                                if (!trimmed) return;
                                setHistory(recordWordHistory(trimmed));
                                onSpeak(trimmed);
                            }}
                            className="rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
                        >
                            Falar (cuidador)
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (!text.length) return;
                                setView({ kind: "confirm", pendingAction: "clear" });
                            }}
                            className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                        >
                            Limpar (cuidador)
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (text.trim()) {
                                    setView({ kind: "confirm", pendingAction: "exit" });
                                } else {
                                    onClose();
                                }
                            }}
                            className="rounded-xl bg-rose-800 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                            Sair (cuidador)
                        </button>
                    </div>
                </header>

                <div className="grid flex-1 min-h-0 grid-cols-3 gap-3 md:gap-4">
                    {cards.map((card) => {
                        const ativo = alvoAtivo === card.id && !paused && !eyesClosed;
                        const mirado = cardPorOlhar?.id === card.id;

                        return (
                            <button
                                key={card.id}
                                type="button"
                                onPointerEnter={() => iniciarDwell(card, "pointer")}
                                onPointerLeave={() => cancelarDwell("pointer")}
                                onClick={() => executarCard(card)}
                                className={`relative overflow-hidden rounded-3xl flex flex-col items-center justify-center p-4 text-center transition-transform ${
                                    card.cor
                                } ${paused ? "opacity-35" : ""} ${mirado ? "ring-4 ring-cyan-300" : ""}`}
                            >
                                {card.letters ? (
                                    <div className="relative z-10 grid grid-cols-3 gap-2 md:gap-3 w-full max-w-md">
                                        {card.letters.map((letra) => (
                                            <span
                                                key={letra}
                                                className="rounded-2xl bg-black/25 py-3 text-3xl sm:text-4xl md:text-5xl font-black"
                                            >
                                                {letra}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <span className="relative z-10 text-4xl sm:text-6xl md:text-7xl font-black">
                                        {card.title}
                                    </span>
                                )}

                                {card.subtitle && (
                                    <span className="relative z-10 mt-3 text-sm md:text-base font-semibold opacity-90">
                                        {card.subtitle}
                                    </span>
                                )}

                                {ativo && (
                                    <div
                                        className="absolute bottom-0 left-0 h-4 bg-white/85 transition-none"
                                        style={{ width: `${Math.round(progresso * 100)}%` }}
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            </section>
        );
    }
);
