import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    applySuggestedWord,
    extractTypingContext,
    normalizeForSearch,
    sugerirPalavras,
} from "../../src/core/prediction/predict.ts";

describe("predict — normalização e contexto", () => {
    it("normaliza acentos e maiúsculas corretamente", () => {
        assert.equal(normalizeForSearch("ÁGUA"), "agua");
        assert.equal(normalizeForSearch("Não "), "nao");
    });

    it("extrai prefixo e palavra anterior do texto digitado", () => {
        assert.deepEqual(extractTypingContext("qu"), { prefix: "qu", previousWord: "" });
        assert.deepEqual(extractTypingContext("quero ag"), {
            prefix: "ag",
            previousWord: "quero",
        });
        assert.deepEqual(extractTypingContext("quero "), {
            prefix: "",
            previousWord: "quero",
        });
    });

    it("substitui a última palavra parcial mantendo o restante da frase", () => {
        assert.equal(applySuggestedWord("ag", "água"), "água ");
        assert.equal(applySuggestedWord("quero ag", "água"), "quero água ");
        assert.equal(applySuggestedWord("quero ", "água"), "quero água ");
    });
});

describe("predict — sugestões e histórico", () => {
    it("encontra palavras acentuadas mesmo digitando sem acento", () => {
        const resNao = sugerirPalavras("nao");
        assert.ok(resNao.includes("não"), `esperava 'não' em ${resNao.join(", ")}`);

        const resAgua = sugerirPalavras("ag");
        assert.ok(resAgua.includes("água"), `esperava 'água' em ${resAgua.join(", ")}`);
    });

    it("sugere próxima palavra por contexto e prioriza histórico do usuário", () => {
        const nextWords = sugerirPalavras("", "quero");
        assert.ok(nextWords.includes("água"));

        const withHistory = sugerirPalavras("ca", "", {
            history: { counts: { camila: 5 }, bigrams: {} },
        });
        assert.equal(withHistory[0], "camila");
    });
});
