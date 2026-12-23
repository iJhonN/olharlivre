import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    DEFAULT_PROFILE,
    applyImportedProfile,
    decodeProfileFromHash,
    decodeProfileFromHashAsync,
    encodeProfileToHash,
    encodeProfileToHashCompressed,
    exportProfileToJson,
    hashPin,
    importProfileFromJson,
    ttsOptionsFromProfile,
    validateAndNormalizeProfile,
} from "../../src/core/storage/profile.ts";

describe("profile — validação e segurança", () => {
    it("rejeita perfis inválidos ou sem páginas", () => {
        assert.equal(validateAndNormalizeProfile(null), null);
        assert.equal(validateAndNormalizeProfile({}), null);
        assert.equal(validateAndNormalizeProfile({ paginas: [] }), null);
        assert.equal(
            validateAndNormalizeProfile({ paginas: [{ id: "p1", titulo: "P1", acoes: [] }] }),
            null
        );
    });

    it("limita valores fora de faixa e migra cloudEndpoint legado /api/tts", () => {
        const res = validateAndNormalizeProfile({
            ...DEFAULT_PROFILE,
            dwellMs: 100,
            longBlinkMs: 9999,
            cloudEndpoint: "/api/tts",
        });

        assert.ok(res);
        assert.equal(res.profile.dwellMs, 600);
        assert.equal(res.profile.longBlinkMs, 1800);
        assert.equal(res.profile.cloudEndpoint, "");
    });

    it("sinaliza endpoints de voz externos e bloqueia por padrão na importação", () => {
        const malicious = {
            ...DEFAULT_PROFILE,
            ttsProvider: "cloud",
            cloudEndpoint: "https://evil.example/tts",
        };
        const parsed = validateAndNormalizeProfile(malicious);
        assert.ok(parsed);
        assert.equal(parsed.hasExternalVoiceConfig, true);

        const current = { ...DEFAULT_PROFILE, caregiverPinHash: "local-pin-hash" };
        const safeMerged = applyImportedProfile(current, parsed.profile, false);
        assert.equal(safeMerged.ttsProvider, "native");
        assert.equal(safeMerged.cloudEndpoint, "");
        assert.equal(safeMerged.caregiverPinHash, "local-pin-hash");

        const optedIn = applyImportedProfile(current, parsed.profile, true);
        assert.equal(optedIn.ttsProvider, "cloud");
        assert.equal(optedIn.cloudEndpoint, "https://evil.example/tts");
        assert.equal(optedIn.caregiverPinHash, "local-pin-hash");
    });
});

describe("profile — codificação hash, JSON e TTS options", () => {
    it("faz round-trip por hash removendo dados sensíveis (PIN e endpoint nuvem)", () => {
        const custom = {
            ...DEFAULT_PROFILE,
            dwellMs: 1600,
            longBlinkMs: 800,
            caregiverPinHash: "segredo",
            ttsProvider: "cloud" as const,
            cloudEndpoint: "https://meu-servidor/tts",
        };

        const hash = encodeProfileToHash(custom);
        const decoded = decodeProfileFromHash(hash);

        assert.ok(decoded);
        assert.equal(decoded.profile.dwellMs, 1600);
        assert.equal(decoded.profile.longBlinkMs, 800);
        assert.equal(decoded.profile.caregiverPinHash, "");
        assert.equal(decoded.profile.ttsProvider, "native");
        assert.equal(decoded.profile.cloudEndpoint, "");
    });

    it("exporta e importa perfil em JSON corretamente", () => {
        const custom = {
            ...DEFAULT_PROFILE,
            gridLayout: "2x3" as const,
            buttonSize: "xlarge" as const,
        };
        const json = exportProfileToJson(custom);
        const imported = importProfileFromJson(json);

        assert.ok(imported);
        assert.equal(imported.profile.gridLayout, "2x3");
        assert.equal(imported.profile.buttonSize, "xlarge");
        assert.equal(imported.profile.paginas[0].acoes.length, 6);
    });

    it("mapeia opções de TTS e gera hash determinístico de PIN", async () => {
        const opts = ttsOptionsFromProfile({
            ...DEFAULT_PROFILE,
            ttsProvider: "piper",
            piperEndpoint: "http://127.0.0.1:5002/api/tts",
            voiceRate: 1.1,
        });
        assert.equal(opts.provider, "piper");
        assert.equal(opts.piperEndpoint, "http://127.0.0.1:5002/api/tts");
        assert.equal(opts.rate, 1.1);

        const h1 = await hashPin("1234");
        const h2 = await hashPin("1234");
        const h3 = await hashPin("4321");
        assert.ok(h1.length > 0);
        assert.equal(h1, h2);
        assert.notEqual(h1, h3);
    });

    it("comprime perfil com deflate-raw e reduz o tamanho do hash para QR Code", async () => {
        const plain = encodeProfileToHash(DEFAULT_PROFILE);
        const compressed = await encodeProfileToHashCompressed(DEFAULT_PROFILE);
        const decoded = await decodeProfileFromHashAsync(compressed);

        assert.ok(compressed.startsWith("z:"));
        assert.ok(compressed.length < plain.length);
        assert.ok(decoded);
        assert.equal(decoded.profile.paginas.length, DEFAULT_PROFILE.paginas.length);
    });
});
