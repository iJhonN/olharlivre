import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { chromium, type Browser } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";

describe("Olhar Livre — E2E e acessibilidade (Playwright + axe-core)", () => {
    let browser: Browser;

    before(async () => {
        browser = await chromium.launch();
    });

    after(async () => {
        await browser?.close();
    });

    it("tela inicial carrega em pt-BR, exibe botões essenciais e passa no axe-core", async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        try {
            await page.goto(BASE_URL, { waitUntil: "networkidle" });

            const lang = await page.locator("html").getAttribute("lang");
            assert.equal(lang, "pt-BR");

            assert.equal(await page.getByRole("heading", { name: "Olhar Livre" }).isVisible(), true);
            assert.equal(await page.getByRole("button", { name: "SIM" }).isVisible(), true);
            assert.equal(await page.getByRole("button", { name: /AJUDA/i }).isVisible(), true);
            assert.equal(await page.getByRole("button", { name: "NÃO" }).isVisible(), true);

            const results = await new AxeBuilder({ page }).analyze();
            assert.deepEqual(results.violations, []);
        } finally {
            await context.close();
        }
    });

    it("teclado permite digitar letras e acessar números sem violações de acessibilidade", async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        try {
            await page.goto(BASE_URL, { waitUntil: "networkidle" });
            await page.getByRole("button", { name: "Teclado" }).click();

            await page.getByRole("button", { name: /A B C D E F G H I/i }).click();
            await page.getByRole("button", { name: /D E F/i }).click();
            await page.getByRole("button", { name: "E", exact: true }).click();

            assert.equal(await page.getByText("e", { exact: true }).isVisible(), true);

            const results = await new AxeBuilder({ page }).analyze();
            assert.deepEqual(results.violations, []);
        } finally {
            await context.close();
        }
    });

    it("painel do cuidador renderiza controles de voz, tempos e exportação sem violações axe", async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        try {
            await page.goto(`${BASE_URL}/cuidador`, { waitUntil: "networkidle" });

            assert.equal(
                await page.getByRole("heading", { name: "Painel do Cuidador" }).isVisible(),
                true
            );
            assert.equal(await page.getByText("Tempo da piscada longa (ms)").isVisible(), true);
            assert.equal(await page.getByText("Motor de voz").isVisible(), true);
            assert.equal(
                await page.getByRole("button", { name: "Exportar perfil (.json)" }).isVisible(),
                true
            );

            const results = await new AxeBuilder({ page }).analyze();
            assert.deepEqual(results.violations, []);
        } finally {
            await context.close();
        }
    });
});
