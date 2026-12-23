export type InputSource = "mouse" | "gaze" | "blink" | "switch" | "touch";

export interface GazePoint {
    x: number;
    y: number;
    confidence: number; // 0 a 1
    timestamp: number;
    source: InputSource;
}

export interface DwellConfig {
    durationMs: number;
    enabled: boolean;
}