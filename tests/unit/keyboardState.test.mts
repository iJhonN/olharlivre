import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    INITIAL_KEYBOARD_VIEW,
    applyKeyboardCard,
    getKeyboardCards,
    type KeyboardView,
} from "../../src/components/keyboardState.ts";

function findGazePath(
    predicate: (
        result: ReturnType<typeof applyKeyboardCard>,
        cardTitle: string
    ) => boolean,
    initialText = ""
): number[] | null {
    const visited = new Set<string>();
    const queue: Array<{ view: KeyboardView; path: number[] }> = [
        { view: INITIAL_KEYBOARD_VIEW, path: [] },
    ];

    while (queue.length > 0) {
        const current = queue.shift()!;
        const key = JSON.stringify(current.view);
        if (visited.has(key)) continue;
        visited.add(key);

        const cards = getKeyboardCards(current.view, initialText);
        for (let i = 0; i < 3; i++) {
            const card = cards[i];
            const res = applyKeyboardCard(current.view, initialText, card);
            const nextPath = [...current.path, i];

            if (predicate(res, card.title)) {
                return nextPath;
            }
            if (!res.isTerminalSelection) {
                queue.push({ view: res.nextView, path: nextPath });
            }
        }
    }

    return null;
}

describe("keyboardState — alcançabilidade completa só pelo olhar (3 colunas)", () => {
    const ALL_LETTERS = [
        "A", "B", "C", "D", "E", "F", "G", "H", "I",
        "J", "K", "L", "M", "N", "O", "P", "Q", "R",
        "S", "T", "U", "V", "W", "X", "Y", "Z", "Ç",
    ];

    it("permite digitar todas as 27 letras (A–Z + Ç) apenas escolhendo esquerda/centro/direita", () => {
        for (const letra of ALL_LETTERS) {
            const path = findGazePath((res) => res.nextText === letra.toLowerCase());
            assert.ok(path, `Letra ${letra} deveria ser alcançável só pelo olhar`);
            assert.ok(path.length <= 4, `Letra ${letra} levou passos demais: ${path.length}`);
        }
    });

    it("permite alcançar FALAR, ESPAÇO, APAGAR, PARAR VOZ, LIMPAR e SAIR só pelo olhar", () => {
        const speakPath = findGazePath((res) => res.effect === "speak", "ola");
        assert.ok(speakPath, "FALAR deve ser alcançável pelo olhar");

        const spacePath = findGazePath((res) => res.nextText === "ola ", "ola");
        assert.ok(spacePath, "ESPAÇO deve ser alcançável pelo olhar");

        const backspacePath = findGazePath((res) => res.nextText === "ol", "ola");
        assert.ok(backspacePath, "APAGAR deve ser alcançável pelo olhar");

        const stopPath = findGazePath((res) => res.effect === "stop", "ola");
        assert.ok(stopPath, "PARAR VOZ deve ser alcançável pelo olhar");

        const clearPath = findGazePath((res) => res.nextText === "", "ola");
        assert.ok(clearPath, "LIMPAR (com confirmação) deve ser alcançável pelo olhar");

        const exitPath = findGazePath((res) => res.effect === "exit", "ola");
        assert.ok(exitPath, "SAIR (com confirmação) deve ser alcançável pelo olhar");
    });

    it("exige confirmação para LIMPAR e SAIR quando há texto digitado", () => {
        // Navega até actions-3: root(2) -> col-2(2) -> actions-1(2) -> actions-2(1) -> actions-3
        let view: KeyboardView = INITIAL_KEYBOARD_VIEW;
        const text = "oi";
        for (const idx of [2, 2, 2, 1]) {
            const card = getKeyboardCards(view, text)[idx];
            view = applyKeyboardCard(view, text, card).nextView;
        }
        assert.equal(view.kind, "actions-3");

        // Selecionar LIMPAR (índice 1 em actions-3) abre tela de confirmação em vez de apagar na hora
        const clearCard = getKeyboardCards(view, text)[1];
        const step1 = applyKeyboardCard(view, text, clearCard);
        assert.equal(step1.nextView.kind, "confirm");
        assert.equal(step1.nextText, "oi");

        // Cancelar mantém o texto
        const cancelCard = getKeyboardCards(step1.nextView, step1.nextText)[1];
        const cancelled = applyKeyboardCard(step1.nextView, step1.nextText, cancelCard);
        assert.equal(cancelled.nextText, "oi");
        assert.equal(cancelled.nextView.kind, "root");

        // Confirmar apaga o texto
        const confirmCard = getKeyboardCards(step1.nextView, step1.nextText)[0];
        const confirmed = applyKeyboardCard(step1.nextView, step1.nextText, confirmCard);
        assert.equal(confirmed.nextText, "");
    });

    it("permite digitar números, pontuação e vogais acentuadas pelo olhar", () => {
        for (const symbol of ["1", "0", "?", "!", ",", "Á", "Ã"]) {
            const path = findGazePath((res) => res.nextText === symbol.toLowerCase());
            assert.ok(path, `Símbolo ${symbol} deve ser alcançável só pelo olhar`);
        }
    });

    it("abre sugestões ao digitar 2+ letras e completa a palavra com 1 escolha", () => {
        const trioCard = getKeyboardCards({ kind: "trio", letters: ["G", "H", "I"] }, "a")[0];
        const step = applyKeyboardCard(
            { kind: "trio", letters: ["G", "H", "I"] },
            "a",
            trioCard,
            ["água", "agora"]
        );
        assert.equal(step.nextText, "ag");
        assert.equal(step.nextView.kind, "suggestions");

        const pickWord = getKeyboardCards(step.nextView, step.nextText)[0];
        const completed = applyKeyboardCard(step.nextView, step.nextText, pickWord);
        assert.equal(completed.nextText, "água ");
        assert.equal(completed.nextView.kind, "root");
    });
});
