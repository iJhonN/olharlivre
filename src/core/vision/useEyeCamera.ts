"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    EyeTracker,
    type CalibrationPointId,
    type CalibrationSamples,
    type VisionFrameStatus,
} from "./eyeTracker";

const INITIAL_STATUS: VisionFrameStatus = {
    faceDetected: false,
    landmarksCount: 0,
    leftEyeOpen: 0,
    rightEyeOpen: 0,
    eyesClosed: false,
    blinkLongDetected: false,
    blinkPauseDetected: false,
    closedDurationMs: 0,
    zone: "none",
    horizontalZone: "none",
    verticalZone: "none",
    qualityWarning: null,
    rawNormX: 0.5,
    rawDeltaY: 0,
    mappedX: 0.5,
    mappedY: 0.5,
    gazePoint: null,
};

export interface UseEyeCameraOptions {
    longBlinkMs?: number;
    calibration?: CalibrationSamples;
    invertY?: boolean;
    onLongBlink?: (status: VisionFrameStatus) => void;
    onPauseBlink?: (status: VisionFrameStatus) => void;
}

function sampleVideoLuma(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement | null
): number | null {
    if (!canvas || video.readyState < 2) return null;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let sum = 0;
        const pixels = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
            sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        return pixels > 0 ? sum / pixels : null;
    } catch {
        return null;
    }
}

export function useEyeCamera(options: UseEyeCameraOptions = {}) {
    const {
        longBlinkMs = 650,
        calibration,
        invertY = false,
        onLongBlink,
        onPauseBlink,
    } = options;

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const trackerRef = useRef<EyeTracker | null>(null);
    const rafRef = useRef<number | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const lumaCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const onLongBlinkRef = useRef(onLongBlink);
    const onPauseBlinkRef = useRef(onPauseBlink);
    const longBlinkMsRef = useRef(longBlinkMs);
    const calibrationRef = useRef<CalibrationSamples>(calibration ?? {});
    const invertYRef = useRef(invertY);
    const lastVideoTimeRef = useRef<number>(-1);

    const [enabled, setEnabled] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState<VisionFrameStatus>(INITIAL_STATUS);

    useEffect(() => {
        onLongBlinkRef.current = onLongBlink;
    }, [onLongBlink]);

    useEffect(() => {
        onPauseBlinkRef.current = onPauseBlink;
    }, [onPauseBlink]);

    // Aplica mudanças de longBlinkMs sem reiniciar a câmera
    useEffect(() => {
        longBlinkMsRef.current = longBlinkMs;
        trackerRef.current?.setLongBlinkMs(longBlinkMs);
    }, [longBlinkMs]);

    // Aplica calibração carregada/atualizada sem reiniciar a câmera
    useEffect(() => {
        if (calibration) {
            calibrationRef.current = calibration;
            trackerRef.current?.setCalibration(calibration);
        }
    }, [calibration]);

    // Aplica invertY sem reiniciar a câmera
    useEffect(() => {
        invertYRef.current = invertY;
        trackerRef.current?.setInvertY(invertY);
    }, [invertY]);

    const stop = useCallback(() => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        trackerRef.current?.dispose();
        trackerRef.current = null;
        lastVideoTimeRef.current = -1;
        setEnabled(false);
        setStatus(INITIAL_STATUS);
    }, []);

    const start = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            if (!navigator.mediaDevices?.getUserMedia) {
                throw new Error(
                    "Câmera indisponível neste navegador. Verifique se a página está aberta em HTTPS ou localhost."
                );
            }

            let stream: MediaStream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "user", width: 640, height: 480 },
                    audio: false,
                });
            } catch (mediaErr) {
                const name = mediaErr instanceof DOMException ? mediaErr.name : "";
                if (name === "NotAllowedError" || name === "PermissionDeniedError") {
                    throw new Error(
                        "Permissão da câmera negada. Libere o acesso à câmera nas configurações do navegador e tente novamente."
                    );
                }
                if (name === "NotFoundError" || name === "DevicesNotFoundError") {
                    throw new Error(
                        "Nenhuma câmera encontrada neste aparelho. Conecte uma webcam e tente novamente."
                    );
                }
                if (name === "NotReadableError" || name === "TrackStartError") {
                    throw new Error(
                        "A câmera está sendo usada por outro aplicativo ou aba. Feche o outro app e tente novamente."
                    );
                }
                throw new Error("Não foi possível acessar a câmera.");
            }
            streamRef.current = stream;

            const videoTrack = stream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.onended = () => {
                    if (streamRef.current === stream) {
                        stop();
                        setError("A câmera foi desconectada ou interrompida. Toque em Ativar câmera para reconectar.");
                    }
                };
            }

            const tracker = new EyeTracker(longBlinkMsRef.current);
            try {
                await tracker.init();
            } catch {
                throw new Error(
                    "Não foi possível carregar o modelo de visão local. Recarregue a página ou verifique os arquivos offline."
                );
            }
            tracker.setInvertY(invertYRef.current);
            tracker.setCalibration(calibrationRef.current);
            trackerRef.current = tracker;

            if (!lumaCanvasRef.current && typeof document !== "undefined") {
                const c = document.createElement("canvas");
                c.width = 16;
                c.height = 16;
                lumaCanvasRef.current = c;
            }

            const video = videoRef.current;
            if (!video) throw new Error("Elemento de vídeo não encontrado.");

            video.srcObject = stream;
            await video.play();
            setEnabled(true);

            let lastDetect = 0;
            let lastUiUpdate = 0;
            let lastLumaSample = 0;
            let currentLuma: number | null = null;

            const loop = (now: number) => {
                const currentTracker = trackerRef.current;
                const currentVideo = videoRef.current;
                if (!currentTracker || !currentVideo) return;

                if (
                    currentVideo.currentTime !== lastVideoTimeRef.current &&
                    now - lastDetect >= 50
                ) {
                    lastVideoTimeRef.current = currentVideo.currentTime;
                    lastDetect = now;

                    if (now - lastLumaSample >= 1000) {
                        currentLuma = sampleVideoLuma(currentVideo, lumaCanvasRef.current);
                        lastLumaSample = now;
                    }

                    const nextStatus = currentTracker.processFrame(
                        currentVideo,
                        window.innerWidth,
                        window.innerHeight,
                        now,
                        currentLuma
                    );

                    if (nextStatus.blinkPauseDetected && onPauseBlinkRef.current) {
                        onPauseBlinkRef.current(nextStatus);
                    } else if (nextStatus.blinkLongDetected && onLongBlinkRef.current) {
                        onLongBlinkRef.current(nextStatus);
                    }

                    if (now - lastUiUpdate > 75) {
                        setStatus(nextStatus);
                        lastUiUpdate = now;
                    }
                }

                rafRef.current = requestAnimationFrame(loop);
            };

            rafRef.current = requestAnimationFrame(loop);
        } catch (err) {
            stop();
            setError(err instanceof Error ? err.message : "Falha ao iniciar câmera.");
        } finally {
            setLoading(false);
        }
    }, [stop]);

    const setInvertY = useCallback((invert: boolean) => {
        invertYRef.current = invert;
        trackerRef.current?.setInvertY(invert);
    }, []);

    const calibrateCenter = useCallback((): CalibrationSamples => {
        const updated = trackerRef.current?.calibrateCenter() ?? calibrationRef.current;
        calibrationRef.current = updated;
        return updated;
    }, []);

    const recordCalibrationPoint = useCallback(
        (point: CalibrationPointId): CalibrationSamples => {
            const updated =
                trackerRef.current?.recordCalibrationPoint(point) ?? calibrationRef.current;
            calibrationRef.current = updated;
            return updated;
        },
        []
    );

    const resetCalibration = useCallback((): CalibrationSamples => {
        const updated = trackerRef.current?.resetCalibration() ?? {};
        calibrationRef.current = updated;
        return updated;
    }, []);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    useEffect(() => () => stop(), [stop]);

    return {
        videoRef,
        enabled,
        loading,
        error,
        clearError,
        status,
        start,
        stop,
        setInvertY,
        calibrateCenter,
        recordCalibrationPoint,
        resetCalibration,
    };
}
