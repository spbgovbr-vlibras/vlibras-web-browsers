import { expect, test } from "./fixtures";

test.describe("text capture on the host page", () => {
	test.beforeEach(async ({ widget, player }) => {
		await widget.goto();
		await player.ready();
	});

	test("translates a clicked paragraph and plays the gloss", async ({ page, api, player }) => {
		api.onTranslate(() => ({ gloss: "OLÁ TUDO BEM VOCÊ" }));

		await page.locator("#host-paragraph").click();

		await expect.poll(() => player.played()).toEqual(["OLÁ TUDO BEM VOCÊ"]);
		expect(api.translateRequests).toEqual(["Olá, tudo bem com você?"]);

		const calls = await player.calls();
		const stopIndex = calls.findIndex((c) => c.method === "stopAll");
		const playIndex = calls.findIndex((c) => c.method === "playNow");
		expect(stopIndex, "the current animation must be stopped before the new one").toBeGreaterThanOrEqual(0);
		expect(stopIndex).toBeLessThan(playIndex);

		await expect(page.locator("#host-paragraph")).toHaveClass(/vlibras--active/);
	});

	test("translates only the selected text", async ({ page, api, player }) => {
		const paragraph = page.locator("#host-second-paragraph");

		await paragraph.evaluate((el) => {
			const text = el.firstChild as Text;
			const range = document.createRange();
			range.setStart(text, 0);
			range.setEnd(text, "Hoje vamos".length);
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(range);
		});
		await paragraph.click({ position: { x: 5, y: 5 } });

		await expect.poll(() => api.translateRequests).toEqual(["Hoje vamos"]);
		await expect.poll(() => player.played()).toEqual(["HOJE VAMOS"]);
	});

	test("plays the gloss from data-vlibras-gloss without calling the translation api", async ({ page, api, player }) => {
		await page.locator("#host-gloss").click();

		await expect.poll(() => player.played()).toEqual(["BOM_DIA"]);
		expect(api.translateRequests).toEqual([]);
	});

	test("does not capture text from inside the widget", async ({ page, widget, api, player }) => {
		await widget.openMenu("Sobre");
		await widget.panel.getByText(/é um conjunto de ferramentas gratuitas/).click();

		await page.waitForTimeout(500);
		expect(api.translateRequests).toEqual([]);
		expect(await player.played()).toEqual([]);
	});

	test("stops capturing text after the widget is closed", async ({ page, widget, api, player }) => {
		await widget.button("Fechar VLibras").first().click();
		await expect(page.locator("#vlibras-app")).toHaveAttribute("inert", "");

		await page.locator("#host-paragraph").click();

		await page.waitForTimeout(500);
		expect(api.translateRequests).toEqual([]);
		expect(await player.played()).toEqual([]);
	});

	test("falls back to the original text when the translation api fails", async ({ page, widget, api, player }) => {
		api.onTranslate(() => ({ status: 500 }));

		await page.locator("#host-paragraph").click();

		await expect.poll(() => player.played()).toEqual(["Olá, tudo bem com você?"]);
		await expect(widget.panel.getByText("Traduzindo...")).toBeHidden();
	});

	test("plays only the latest text when a translation is superseded", async ({ page, widget, api, player }) => {
		api.onTranslate((text) =>
			text.startsWith("Olá") ? { gloss: "PRIMEIRO", delay: 1500 } : { gloss: "SEGUNDO", delay: 800 },
		);

		await page.locator("#host-paragraph").click();
		await expect.poll(() => api.translateRequests.length).toBe(1);
		await page.locator("#host-second-paragraph").click();

		// a primeira tradução já foi cancelada, mas a segunda ainda está em andamento
		await page.waitForTimeout(300);
		await expect(widget.panel.getByText("Traduzindo...")).toBeVisible();
		expect(await player.played()).toEqual([]);

		await expect.poll(() => player.played()).toContain("SEGUNDO");
		await expect(widget.panel.getByText("Traduzindo...")).toBeHidden();
		await page.waitForTimeout(1600);

		const played = await player.played();
		expect(played[played.length - 1]).toBe("SEGUNDO");
		expect(played).not.toContain("PRIMEIRO");
		expect(played, "the superseded text must not be played untranslated").not.toContain("Olá, tudo bem com você?");
	});
});

test.describe("links and buttons on the host page", () => {
	test.beforeEach(async ({ widget, player }) => {
		await widget.goto();
		await player.ready();
	});

	test("translates a link without following it and follows it from the tooltip", async ({ page, player }) => {
		const link = page.locator("#host-link");
		const tooltip = page.getByRole("button", { name: "Acessar link" });

		await link.click();

		await expect.poll(() => player.played()).toEqual(["IR PARA O DESTINO"]);
		expect(new URL(page.url()).hash).toBe("");
		await expect(tooltip).toBeVisible();

		await tooltip.click();

		await expect.poll(() => new URL(page.url()).hash).toBe("#destino");
		await expect(tooltip).toBeHidden();
	});

	test("translates a button without triggering it and triggers it from the tooltip", async ({ page, player }) => {
		const button = page.locator("#host-button");
		const tooltip = page.getByRole("button", { name: "Interagir" });

		await button.click();

		await expect.poll(() => player.played()).toEqual(["ENVIAR FORMULÁRIO"]);
		await expect(button).not.toHaveAttribute("data-clicks");
		await expect(tooltip).toBeVisible();

		await tooltip.click();

		await expect(button).toHaveAttribute("data-clicks", "1");
		await expect(tooltip).toBeHidden();
	});

	test("closes the tooltip with Escape without triggering the element", async ({ page }) => {
		const button = page.locator("#host-button");
		const tooltip = page.getByRole("button", { name: "Interagir" });

		await button.click();
		await expect(tooltip).toBeVisible();

		await page.keyboard.press("Escape");

		await expect(tooltip).toBeHidden();
		await expect(button).not.toHaveAttribute("data-clicks");
		await expect(page.locator("#vlibras-app")).not.toHaveAttribute("inert", "");
	});
});
