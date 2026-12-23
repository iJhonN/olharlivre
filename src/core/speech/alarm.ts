let alarmAudioCtx: AudioContext | null = null;
let alarmInterval: number | null = null;
let alarmTimeout: number | null = null;

function getAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!alarmAudioCtx || alarmAudioCtx.state === "closed") {
        alarmAudioCtx = new AudioCtx();
    }
    if (alarmAudioCtx.state === "suspended") {
        void alarmAudioCtx.resume().catch(() => {});
    }
    return alarmAudioCtx;
}

function playTone(freq: number, durationMs: number, volume = 0.25, delayMs = 0): void {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.03);
}

export function tocarAlarmeAjuda(onAutoStop?: () => void, duracaoMaxMs?: number): void {
    pararAlarmeAjuda();
    if (typeof window === "undefined") return;

    const pulsar = () => {
        playTone(880, 220, 0.35, 0);
        playTone(660, 220, 0.35, 250);
    };

    pulsar();
    alarmInterval = window.setInterval(pulsar, 900);
    if (duracaoMaxMs && duracaoMaxMs > 0) {
        alarmTimeout = window.setTimeout(() => {
            pararAlarmeAjuda();
            onAutoStop?.();
        }, duracaoMaxMs);
    }
}

export function pararAlarmeAjuda(): void {
    if (typeof window === "undefined") return;
    if (alarmInterval !== null) {
        window.clearInterval(alarmInterval);
        alarmInterval = null;
    }
    if (alarmTimeout !== null) {
        window.clearTimeout(alarmTimeout);
        alarmTimeout = null;
    }
}

export function tocarAvisoSonoro(tipo: "confirm" | "warning" | "pause"): void {
    if (typeof window === "undefined") return;
    if (tipo === "confirm") {
        playTone(620, 100, 0.12, 0);
    } else if (tipo === "pause") {
        playTone(520, 120, 0.16, 0);
        playTone(390, 160, 0.16, 130);
    } else {
        playTone(440, 150, 0.18, 0);
        playTone(340, 180, 0.18, 170);
    }
}
