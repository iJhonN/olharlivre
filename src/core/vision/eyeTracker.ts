import {
    FilesetResolver,
    FaceLandmarker,
    type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type { GazePoint } from "@/core/input/types";
import {
    assessFaceQuality,
    clamp,
    classifyGazeZones,
    mapCalibratedPoint,
    type CalibrationPointId,
    type CalibrationSamples,
    type GazeZone,
    type HorizontalZone,
    type TrackingQualityWarning,
    type VerticalZone,
} from "./gazeMath";

export type {
    CalibrationPoint,
    CalibrationPointId,
    CalibrationSamples,
    GazeZone,
    HorizontalZone,
    TrackingQualityCode,
    TrackingQualityWarning,
    VerticalZone,
} from "./gazeMath";

export interface VisionFrameStatus {
    faceDetected: boolean;
    landmarksCount: number;
    leftEyeOpen: number;
    rightEyeOpen: number;
    eyesClosed: boolean;
    blinkLongDetected: boolean;
    blinkPauseDetected: boolean;
    closedDurationMs: number;
    zone: GazeZone;
    horizontalZone: HorizontalZone;
    verticalZone: VerticalZone;
    qualityWarning: TrackingQualityWarning | null;
    rawNormX: number;
    rawDeltaY: number;
    mappedX: number;
    mappedY: number;
    gazePoint: GazePoint | null;
}

const LEFT_EYE = { top: 159, bottom: 145, left: 33, right: 133, iris: 468 };
const RIGHT_EYE = { top: 386, bottom: 374, left: 362, right: 263, iris: 473 };

function eyeOpeningRatio(landmarks: NormalizedLandmark[], eye: typeof LEFT_EYE): number {
    const vertical = Math.hypot(
        landmarks[eye.top].x - landmarks[eye.bottom].x,
        landmarks[eye.top].y - landmarks[eye.bottom].y
    );
    const horizontal = Math.max(
        Math.hypot(
            landmarks[eye.left].x - landmarks[eye.right].x,
            landmarks[eye.left].y - landmarks[eye.right].y
        ),
        1e-5
    );
    return vertical / horizontal;
}

export class EyeTracker {
    private landmarker: FaceLandmarker | null = null;
    private closedSince: number | null = null;
    private pauseFiredForClose = false;
    private longBlinkMs: number;

    private lastRawNormX = 0.5;
    private lastRawDeltaY = 0;
    private calibration: CalibrationSamples = {};
    private invertY = false;
    private smoothX = 0.5;
    private smoothY = 0.5;
    private lastHorizontalZone: HorizontalZone = "center";
    private lastVerticalZone: VerticalZone = "center";

    constructor(longBlinkMs = 650) {
        this.longBlinkMs = clamp(longBlinkMs, 300, 1800);
    }

    setLongBlinkMs(ms: number): void {
        this.longBlinkMs = clamp(ms, 300, 1800);
    }

    getLongBlinkMs(): number {
        return this.longBlinkMs;
    }

    getPauseBlinkMs(): number {
        return Math.max(this.longBlinkMs * 3, 2200);
    }

    async init(): Promise<void> {
        if (this.landmarker) return;

        const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");

        try {
            this.landmarker = await FaceLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: "/mediapipe/models/face_landmarker.task",
                    delegate: "GPU",
                },
                runningMode: "VIDEO",
                numFaces: 1,
                outputFaceBlendshapes: false,
            });
        } catch {
            this.landmarker = await FaceLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: "/mediapipe/models/face_landmarker.task",
                    delegate: "CPU",
                },
                runningMode: "VIDEO",
                numFaces: 1,
                outputFaceBlendshapes: false,
            });
        }
    }

    setInvertY(invert: boolean): void {
        this.invertY = invert;
        this.smoothY = 0.5;
    }

    setCalibration(samples: CalibrationSamples): void {
        this.calibration = { ...samples };
    }

    getCalibration(): CalibrationSamples {
        return { ...this.calibration };
    }

    calibrateCenter(): CalibrationSamples {
        this.calibration = {
            ...this.calibration,
            center: {
                x: this.lastRawNormX,
                y: this.lastRawDeltaY,
            },
        };
        this.smoothX = 0.5;
        this.smoothY = 0.5;
        return this.getCalibration();
    }

    recordCalibrationPoint(point: CalibrationPointId): CalibrationSamples {
        this.calibration = {
            ...this.calibration,
            [point]: {
                x: this.lastRawNormX,
                y: this.lastRawDeltaY,
            },
        };
        if (point === "center") {
            this.smoothX = 0.5;
            this.smoothY = 0.5;
        }
        return this.getCalibration();
    }

    resetCalibration(): CalibrationSamples {
        this.calibration = {};
        this.smoothX = 0.5;
        this.smoothY = 0.5;
        return {};
    }

    processFrame(
        video: HTMLVideoElement,
        viewportWidth: number,
        viewportHeight: number,
        nowMs = performance.now(),
        avgLuma?: number | null
    ): VisionFrameStatus {
        if (!this.landmarker || video.readyState < 2) {
            return {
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
        }

        const result = this.landmarker.detectForVideo(video, nowMs);
        const landmarks = result.faceLandmarks?.[0];

        if (!landmarks || landmarks.length < 478) {
            this.closedSince = null;
            this.pauseFiredForClose = false;
            return {
                faceDetected: false,
                landmarksCount: landmarks?.length ?? 0,
                leftEyeOpen: 0,
                rightEyeOpen: 0,
                eyesClosed: false,
                blinkLongDetected: false,
                blinkPauseDetected: false,
                closedDurationMs: 0,
                zone: "none",
                horizontalZone: "none",
                verticalZone: "none",
                qualityWarning: {
                    code: "face_lost",
                    message: "Rosto não detectado — verifique o enquadramento da câmera.",
                },
                rawNormX: this.lastRawNormX,
                rawDeltaY: this.lastRawDeltaY,
                mappedX: this.smoothX,
                mappedY: this.smoothY,
                gazePoint: null,
            };
        }

        const leftOpen = eyeOpeningRatio(landmarks, LEFT_EYE);
        const rightOpen = eyeOpeningRatio(landmarks, RIGHT_EYE);
        const bothClosed = leftOpen < 0.16 && rightOpen < 0.16;

        let blinkLongDetected = false;
        let blinkPauseDetected = false;
        let closedDurationMs = 0;

        if (bothClosed) {
            if (this.closedSince === null) {
                this.closedSince = nowMs;
                this.pauseFiredForClose = false;
            }
            closedDurationMs = nowMs - this.closedSince;
            if (!this.pauseFiredForClose && closedDurationMs >= this.getPauseBlinkMs()) {
                blinkPauseDetected = true;
                this.pauseFiredForClose = true;
            }
        } else {
            if (this.closedSince !== null) {
                const dur = nowMs - this.closedSince;
                if (!this.pauseFiredForClose && dur >= this.longBlinkMs) {
                    blinkLongDetected = true;
                }
                this.closedSince = null;
                this.pauseFiredForClose = false;
            }
        }

        const leftIris = landmarks[LEFT_EYE.iris];
        const rightIris = landmarks[RIGHT_EYE.iris];
        const leftSpanX = Math.max(
            Math.abs(landmarks[LEFT_EYE.right].x - landmarks[LEFT_EYE.left].x),
            1e-5
        );
        const rightSpanX = Math.max(
            Math.abs(landmarks[RIGHT_EYE.right].x - landmarks[RIGHT_EYE.left].x),
            1e-5
        );

        const normX =
            ((leftIris.x - landmarks[LEFT_EYE.left].x) / leftSpanX +
                (rightIris.x - landmarks[RIGHT_EYE.left].x) / rightSpanX) /
            2;

        const leftMidY = (landmarks[LEFT_EYE.top].y + landmarks[LEFT_EYE.bottom].y) / 2;
        const rightMidY = (landmarks[RIGHT_EYE.top].y + landmarks[RIGHT_EYE.bottom].y) / 2;
        const eyeMidY = (leftMidY + rightMidY) / 2;
        const irisMidY = (leftIris.y + rightIris.y) / 2;
        const deltaY = irisMidY - eyeMidY;

        this.lastRawNormX = normX;
        this.lastRawDeltaY = deltaY;

        const calibrated = mapCalibratedPoint(normX, deltaY, this.calibration, this.invertY);
        const alpha = 0.25;
        this.smoothX += (calibrated.x - this.smoothX) * alpha;
        this.smoothY += (calibrated.y - this.smoothY) * alpha;

        const { horizontalZone, verticalZone, zone } = classifyGazeZones(
            this.smoothX,
            this.smoothY,
            this.lastHorizontalZone,
            this.lastVerticalZone
        );
        this.lastHorizontalZone = horizontalZone;
        this.lastVerticalZone = verticalZone;

        // Estima caixa delimitadora do rosto (amostragem rápida a cada 8 pontos)
        let minX = 1;
        let maxX = 0;
        let minY = 1;
        let maxY = 0;
        for (let i = 0; i < 468; i += 8) {
            const lm = landmarks[i];
            if (lm.x < minX) minX = lm.x;
            if (lm.x > maxX) maxX = lm.x;
            if (lm.y < minY) minY = lm.y;
            if (lm.y > maxY) maxY = lm.y;
        }
        const qualityWarning = assessFaceQuality({ minX, maxX, minY, maxY }, avgLuma);

        return {
            faceDetected: true,
            landmarksCount: landmarks.length,
            leftEyeOpen: leftOpen,
            rightEyeOpen: rightOpen,
            eyesClosed: bothClosed,
            blinkLongDetected,
            blinkPauseDetected,
            closedDurationMs,
            zone,
            horizontalZone,
            verticalZone,
            qualityWarning,
            rawNormX: normX,
            rawDeltaY: deltaY,
            mappedX: this.smoothX,
            mappedY: this.smoothY,
            gazePoint: {
                x: this.smoothX * viewportWidth,
                y: this.smoothY * viewportHeight,
                confidence: bothClosed ? 0.25 : 0.7,
                timestamp: nowMs,
                source: "gaze",
            },
        };
    }

    dispose(): void {
        this.landmarker?.close();
        this.landmarker = null;
        this.closedSince = null;
        this.pauseFiredForClose = false;
    }
}
