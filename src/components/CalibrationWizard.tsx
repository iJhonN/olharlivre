"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CalibrationPointId, CalibrationSamples } from "@/core/vision/eyeTracker";

interface CalibrationWizardProps {
    open: boolean;
    cameraEnabled: boolean;
    faceDetected: boolean;
    invertY: boolean;
    onStartCamera: () => Promise<void>;
    onRecordPoint: (point: CalibrationPointId) => CalibrationSamples;
    onResetCalibration: () => CalibrationSamples;
    onToggleInvertY: (invert: boolean) => void;
    onSaveCalibration: (samples: CalibrationSamples) => void;
    onSpeak: (text: string) => void;
    onClose: () => void;
}

const STEPS: Array<{
    id: CalibrationPointId;
    titulo: string;
    instrucao: string;
    positionClass: string;
}> = [
    {
        id: "center",
        titulo: "Centro",
        instrucao: "Olhe para o ponto brilhante no centro da tela.",
        positionClass: "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
    },
    {
        id: "left",
        titulo: "Esquerda",
        instrucao: "Agora olhe para o ponto na esquerda da tela.",
        positionClass: "left-12 top-1/2 -translate-y-1/2",
    },
    {
        id: "right",
        titulo: "Direita",
        instrucao: "Agora olhe para o ponto na direita da tela.",
        positionClass: "right-12 top-1/2 -translate-y-1/2",
    },
    {
        id: "up",
        titulo: "Cima (opcional)",
        instrucao: "Olhe para o ponto no alto da tela.",
        positionClass: "left-1/2 top-24 -translate-x-1/2",
    },
    {
        id: "down",
        titulo: "Baixo (opcional)",
        instrucao: "Por fim, olhe para o ponto na parte de baixo da tela.",
        positionClass: "left-1/2 bottom-24 -translate-x-1/2",
    },
];

export function CalibrationWizard({
    open,
    cameraEnabled,
    faceDetected,
    invertY,
    onStartCamera,
    onRecordPoint,
    onResetCalibration,
    onToggleInvertY,
    onSaveCalibration,
    onSpeak,
    onClose,
}: CalibrationWizardProps) {
    const [stepIdx, setStepIdx] = useState(0);
    const [countdown, setCountdown] = useState<number | null>(null);
    const [capturedCount, setCapturedCount] = useState(0);
    const latestSamplesRef = useRef<CalibrationSamples>({});
    const timerRef = useRef<number | null>(null);

    const stopCountdown = useCallback(() => {
        if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
        }
        setCountdown(null);
    }, []);

    useEffect(() => () => stopCountdown(), [stopCountdown]);

    const currentStep = STEPS[stepIdx] ?? STEPS[0];

    const startStepCapture = useCallback(
        (idx: number) => {
            stopCountdown();
            const step = STEPS[idx];
            if (!step) return;

            onSpeak(step.instrucao);
            let remaining = 3;
            setCountdown(remaining);

            timerRef.current = window.setInterval(() => {
                remaining -= 1;
                if (remaining > 0) {
                    setCountdown(remaining);
                    return;
                }

                stopCountdown();
                const updated = onRecordPoint(step.id);
                latestSamplesRef.current = updated;
                setCapturedCount(Object.keys(updated).length);

                if (idx + 1 < STEPS.length) {
                    const nextIdx = idx + 1;
                    setStepIdx(nextIdx);
                    onSpeak(`Ponto ${step.titulo} registrado. ${STEPS[nextIdx].instrucao}`);
                } else {
                    onSaveCalibration(updated);
                    onSpeak("Calibração concluída e salva com sucesso.");
                    onClose();
                }
            }, 900);
        },
        [onClose, onRecordPoint, onSaveCalibration, onSpeak, stopCountdown]
    );

    const handleCaptureNow = () => {
        stopCountdown();
        const updated = onRecordPoint(currentStep.id);
        latestSamplesRef.current = updated;
        setCapturedCount(Object.keys(updated).length);

        if (stepIdx + 1 < STEPS.length) {
            const nextIdx = stepIdx + 1;
            setStepIdx(nextIdx);
            onSpeak(`Ponto ${currentStep.titulo} salvo. ${STEPS[nextIdx].instrucao}`);
        } else {
            onSaveCalibration(updated);
            onSpeak("Calibração concluída e salva.");
            onClose();
        }
    };

    const handleFinishEarly = () => {
        stopCountdown();
        onSaveCalibration(latestSamplesRef.current);
        onSpeak("Calibração salva.");
        onClose();
    };

    const handleReset = () => {
        stopCountdown();
        const empty = onResetCalibration();
        latestSamplesRef.current = empty;
        onSaveCalibration(empty);
        setStepIdx(0);
        setCapturedCount(0);
        onSpeak("Calibração redefinida.");
    };

    if (!open) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Calibração guiada do olhar"
            className="fixed inset-0 z-50 bg-slate-950/95 text-slate-100 flex flex-col justify-between p-4 md:p-6 select-none"
        >
            <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3 z-10">
                <div>
                    <h2 className="text-lg font-bold text-cyan-300">
                        Calibração guiada ({stepIdx + 1}/{STEPS.length} — {currentStep.titulo})
                    </h2>
                    <p className="text-sm text-slate-300">{currentStep.instrucao}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold">
                        <input
                            type="checkbox"
                            checked={invertY}
                            onChange={(e) => onToggleInvertY(e.target.checked)}
                            className="h-4 w-4 accent-cyan-500"
                        />
                        Inverter eixo vertical
                    </label>
                    <button
                        type="button"
                        onClick={handleReset}
                        className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700"
                    >
                        Resetar
                    </button>
                    {capturedCount >= 3 && (
                        <button
                            type="button"
                            onClick={handleFinishEarly}
                            className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold hover:bg-emerald-500"
                        >
                            Salvar ({capturedCount} pontos)
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            stopCountdown();
                            onClose();
                        }}
                        className="rounded-xl bg-rose-800 px-3 py-2 text-xs font-semibold hover:bg-rose-700"
                    >
                        Fechar
                    </button>
                </div>
            </header>

            <div className="relative flex-1 min-h-0">
                {!cameraEnabled ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center">
                        <p className="max-w-md text-lg text-slate-200">
                            Ative a câmera para iniciar a calibração guiada por voz.
                        </p>
                        <button
                            type="button"
                            onClick={() => void onStartCamera()}
                            className="rounded-2xl bg-indigo-600 px-6 py-3 text-base font-bold hover:bg-indigo-500"
                        >
                            Ativar câmera agora
                        </button>
                    </div>
                ) : (
                    <>
                        <div
                            className={`absolute ${currentStep.positionClass} flex flex-col items-center gap-3`}
                        >
                            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-4 border-cyan-300 bg-cyan-400/20 shadow-[0_0_40px_rgba(34,211,238,0.65)]">
                                <div className="h-6 w-6 rounded-full bg-amber-300" />
                                {countdown !== null && (
                                    <span className="absolute -top-9 rounded-lg bg-slate-900 border border-cyan-400/60 px-2.5 py-0.5 text-lg font-black text-cyan-200">
                                        {countdown}
                                    </span>
                                )}
                            </div>
                            <span className="rounded-lg bg-slate-900/90 px-3 py-1 text-sm font-bold text-cyan-200 border border-cyan-500/40">
                                {currentStep.titulo}
                            </span>
                        </div>
                    </>
                )}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3 z-10">
                <div className="text-sm text-slate-300">
                    {cameraEnabled
                        ? faceDetected
                            ? "Rosto detectado. Peça para a pessoa olhar para o ponto brilhante e registre."
                            : "Rosto não detectado. Centralize a câmera antes de registrar."
                        : "Câmera desligada."}
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={!cameraEnabled || !faceDetected}
                        onClick={() => startStepCapture(stepIdx)}
                        className="rounded-xl bg-cyan-700 px-4 py-2 text-sm font-semibold hover:bg-cyan-600 disabled:opacity-40"
                    >
                        {countdown !== null ? "Capturando..." : "Iniciar contagem (3s)"}
                    </button>
                    <button
                        type="button"
                        disabled={!cameraEnabled || !faceDetected}
                        onClick={handleCaptureNow}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-40"
                    >
                        Registrar agora
                    </button>
                </div>
            </footer>
        </div>
    );
}
