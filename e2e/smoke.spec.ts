import { expect, test } from "./fixtures";

test.describe("demo page", () => {
	test.use({ hostPage: false });

	test("loads the demo page with the widget", async ({ page, widget }) => {
		await widget.goto();

		await expect(page.getByRole("heading", { name: "VLibras Widget" })).toBeVisible();
		await expect(page.locator("#vlibras-app-root")).toBeAttached();
	});
});

test("closes the widget", async ({ page, widget }) => {
	await widget.goto();

	await widget.button("Fechar VLibras").first().click();

	await expect(page.locator("#vlibras-app")).toHaveAttribute("inert", "");
	await expect(widget.panel).not.toBeInViewport();
});

for (const { option, heading } of [
	{ option: "Dicionário", heading: "Dicionário" },
	{ option: "Sobre", heading: "Sobre" },
]) {
	test(`navigates to the ${option} screen and back`, async ({ widget }) => {
		await widget.goto();

		await widget.openMenu(option);
		await expect(widget.panel.getByRole("heading", { name: heading })).toBeVisible();

		await widget.button("Voltar").click();

		await expect(widget.panel.getByRole("heading", { name: heading })).toBeHidden();
		await expect(widget.menuButton).toBeVisible();
	});
}

test("opens and closes the translator dialog", async ({ widget }) => {
	await widget.goto();

	await widget.openMenu("Tradutor");
	const dialog = widget.panel.getByRole("dialog", { name: "Tradutor" });
	await expect(dialog).toBeVisible();

	await dialog.getByRole("button", { name: "Fechar tradutor" }).click();

	await expect(dialog).toBeHidden();
});
