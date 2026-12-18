import { expect, test } from "./fixtures";

test.describe("translator dialog", () => {
	test.beforeEach(async ({ widget, player }) => {
		await widget.goto();
		await player.ready();
		await widget.openMenu("Tradutor");
	});

	test("translates the typed text, plays it and offers to reopen the translator", async ({ widget, api, player }) => {
		api.onTranslate(() => ({ gloss: "EU GOSTAR LIBRAS" }));
		const dialog = widget.panel.getByRole("dialog", { name: "Tradutor" });

		await dialog.getByRole("textbox", { name: /Insira seu texto/ }).fill("Eu gosto de Libras");
		await dialog.getByRole("button", { name: "Traduzir", exact: true }).click();

		await expect.poll(() => player.played()).toEqual(["EU GOSTAR LIBRAS"]);
		expect(api.translateRequests).toEqual(["Eu gosto de Libras"]);
		await expect(dialog).toBeHidden();

		await widget.button("Reabrir Tradutor").click();

		await expect(dialog).toBeVisible();
	});

	test("translates with Ctrl+Enter", async ({ widget, api, player }) => {
		const input = widget.panel.getByRole("textbox", { name: /Insira seu texto/ });

		await input.fill("Bom dia");
		// o botão só é habilitado depois do debounce do texto
		await expect(widget.panel.getByRole("button", { name: "Traduzir", exact: true })).toBeEnabled();
		await input.press("Control+Enter");

		await expect.poll(() => api.translateRequests).toEqual(["Bom dia"]);
		await expect.poll(() => player.played()).toEqual(["BOM DIA"]);
	});

	test("does not translate texts that are too short", async ({ page, widget, api }) => {
		const input = widget.panel.getByRole("textbox", { name: /Insira seu texto/ });
		const submit = widget.panel.getByRole("button", { name: "Traduzir", exact: true });

		await input.fill("Oi");
		await page.waitForTimeout(400);

		await expect(submit).toBeDisabled();
		await input.press("Control+Enter");
		await page.waitForTimeout(300);
		expect(api.translateRequests).toEqual([]);

		await input.fill("Oi, tudo bem?");
		await expect(submit).toBeEnabled();
	});

	test("clears the typed text", async ({ widget }) => {
		const input = widget.panel.getByRole("textbox", { name: /Insira seu texto/ });

		await input.fill("Texto para apagar");
		await widget.button("Limpar texto").click();

		await expect(input).toHaveValue("");
		await expect(input).toBeFocused();
		await expect(widget.panel.getByRole("button", { name: "Traduzir", exact: true })).toBeDisabled();
	});
});
