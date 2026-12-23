export type GazeZone = "left" | "right" | "up" | "down" | "center" | "none";
export type HorizontalZone = "left" | "center" | "right" | "none";
export type VerticalZone = "up" | "center" | "down" | "none";
export type CalibrationPointId = "center" | "left" | "right" | "up" | "down";

export interface CalibrationPoint {
    x: number;
    y: number;
}

export interface CalibrationSamples {
    center?: CalibrationPoint;
    left?: CalibrationPoint;
    right?: CalibrationPoint;
    up?: CalibrationPoint;
    down?: CalibrationPoint;
}

export type TrackingQualityCode =
    | "face_lost"
    | "too_far"
    | "too_close"
    | "off_center"
    | "low_light";

export interface TrackingQualityWarning {
    code: TrackingQualityCode;
    message: string;
}

export interface FaceBounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

export function mapCalibratedPoint(
    normX: number,
    deltaY: number,
    calibration: CalibrationSamples,
    invertY: boolean
): { x: number; y: number } {
    const { center, left, right, up, down } = calibration;

    let baseY: number;
    if (center) {
        const diffY = deltaY - center.y;
        const upDelta = up ? up.y - center.y : 0;
        const downDelta = down ? down.y - center.y : 0;

        if (up && Math.abs(upDelta) > 0.002 && diffY * upDelta > 0) {
            const span = Math.max(Math.abs(upDelta), 0.006);
            baseY = 0.5 - (Math.abs(diffY) / span) * 0.42;
        } else if (down && Math.abs(downDelta) > 0.002 && diffY * downDelta > 0) {
            const span = Math.max(Math.abs(downDelta), 0.006);
            baseY = 0.5 + (Math.abs(diffY) / span) * 0.42;
        } else {
            baseY = 0.5 + diffY * 10;
        }
    } else {
        baseY = 0.5 + deltaY * 10;
    }

    const y = clamp(invertY ? 1 - baseY : baseY, 0.06, 0.94);

    if (!center) {
        return {
            x: clamp(0.5 + (0.5 - normX) * 4.2, 0.04, 0.96),
            y,
        };
    }

    const cX = 0.5 - center.x;
    const curX = 0.5 - normX;
    let x = 0.5;

    if (curX <= cX && left) {
        const lX = 0.5 - left.x;
        const span = Math.max(Math.abs(cX - lX), 0.012);
        x = 0.5 - ((cX - curX) / span) * 0.45;
    } else if (curX > cX && right) {
        const rX = 0.5 - right.x;
        const span = Math.max(Math.abs(rX - cX), 0.012);
        x = 0.5 + ((curX - cX) / span) * 0.45;
    } else {
        x = 0.5 + (curX - cX) * 4.2;
    }

    return {
        x: clamp(x, 0.04, 0.96),
        y,
    };
}

export function classifyGazeZones(
    smoothX: number,
    smoothY: number,
    prevHorizontal: HorizontalZone,
    prevVertical: VerticalZone
): {
    horizontalZone: HorizontalZone;
    verticalZone: VerticalZone;
    zone: GazeZone;
} {
    let horizontalZone: HorizontalZone =
        prevHorizontal === "none" ? "center" : prevHorizontal;
    const dx = smoothX - 0.5;
    if (dx < -0.11) horizontalZone = "left";
    else if (dx > 0.11) horizontalZone = "right";
    else if (Math.abs(dx) < 0.065) horizontalZone = "center";

    let verticalZone: VerticalZone =
        prevVertical === "none" ? "center" : prevVertical;
    const dy = smoothY - 0.5;
    if (dy < -0.11) verticalZone = "up";
    else if (dy > 0.11) verticalZone = "down";
    else if (Math.abs(dy) < 0.065) verticalZone = "center";

    let zone: GazeZone = horizontalZone;
    if (
        (verticalZone === "up" || verticalZone === "down") &&
        Math.abs(dy) >= Math.abs(dx) &&
        Math.abs(dy) > 0.14
    ) {
        zone = verticalZone;
    }

    return { horizontalZone, verticalZone, zone };
}

export function assessFaceQuality(
    bounds: FaceBounds,
    avgLuma?: number | null
): TrackingQualityWarning | null {
    const faceWidth = bounds.maxX - bounds.minX;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    if (centerX < 0.16 || centerX > 0.84 || centerY < 0.14 || centerY > 0.86) {
        return {
            code: "off_center",
            message: "Cabeça fora do enquadramento — centralize o rosto na câmera.",
        };
    }

    if (faceWidth < 0.14) {
        return {
            code: "too_far",
            message: "Rosto muito longe — aproxime-se um pouco da câmera.",
        };
    }

    if (faceWidth > 0.72) {
        return {
            code: "too_close",
            message: "Rosto muito perto — afaste-se um pouco da câmera.",
        };
    }

    if (avgLuma !== null && avgLuma !== undefined && avgLuma < 42) {
        return {
            code: "low_light",
            message: "Pouca luz — melhore a iluminação do rosto.",
        };
    }

    return null;
}
