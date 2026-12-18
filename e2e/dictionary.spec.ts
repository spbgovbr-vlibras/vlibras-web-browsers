import { expect, test } from "./fixtures";

test.describe("dictionary", () => {
	test.beforeEach(async ({ widget, player }) => {
		await widget.goto();
		await player.ready();
		await widget.openMenu("Dicionário");
	});

	test("searches a sign, plays it and offers to reopen the dictionary", async ({ widget, player }) => {
		await widget.button("A-Z").click();
		await widget.panel.getByPlaceholder("Pesquisar (ex: AJUDAR)...").fill("cas");

		const results = widget.panel.getByRole("button", { name: /^CASA/ });
		await expect(results).toHaveText(["CASA", "CASAMENTO"]);
		await expect(widget.button("AJUDAR")).toBeHidden();

		await widget.button("CASAMENTO").click();

		await expect.poll(() => player.played()).toEqual(["CASAMENTO"]);
		await expect(widget.panel.getByRole("heading", { name: "Dicionário" })).toBeHidden();

		await widget.button("Reabrir Dicionário").click();

		await expect(widget.panel.getByRole("heading", { name: "Dicionário" })).toBeVisible();
	});

	test("shows a message when the search has no results", async ({ widget }) => {
		await widget.button("A-Z").click();
		await widget.panel.getByPlaceholder("Pesquisar (ex: AJUDAR)...").fill("xyz");

		await expect(widget.panel.getByText("Sem resultados para")).toBeVisible();

		await widget.button("Limpar busca").click();

		await expect(widget.panel.getByText("Sem resultados para")).toBeHidden();
	});

	test("browses signs by letter", async ({ widget, player }) => {
		await widget.button("A-Z").click();
		await widget.button(/^C\s*2$/).click();

		await expect(widget.button("CASA", { exact: true })).toBeVisible();
		await expect(widget.button("AJUDAR")).toBeHidden();

		await widget.button("CASA", { exact: true }).click();

		await expect.poll(() => player.played()).toEqual(["CASA"]);
	});

	test("browses signs by category", async ({ widget, player }) => {
		await widget.button("ANIMAIS").click();

		await expect(widget.button("GATO")).toBeVisible();
		await widget.button("GATO").click();

		await expect.poll(() => player.played()).toEqual(["GATO"]);
	});

	test("keeps the recently played signs after reloading the page", async ({ page, widget }) => {
		const search = widget.panel.getByPlaceholder("Pesquisar (ex: AJUDAR)...");

		await widget.button("A-Z").click();
		await search.fill("ajudar");
		await widget.button("AJUDAR").click();
		await widget.button("Reabrir Dicionário").click();
		await widget.button("A-Z").click();
		await search.fill("escola");
		await widget.button("ESCOLA").click();

		await page.reload();
		await widget.waitForPlayer();
		await widget.openMenu("Dicionário");
		await widget.button("Recentes").click();

		const recents = widget.panel.getByRole("listitem").getByRole("button");
		await expect(recents).toHaveText(["ESCOLA", "AJUDAR"]);

		await widget.button("Limpar histórico").click();

		await expect(widget.button("Recentes")).toBeHidden();
		await expect(widget.button("ESCOLA")).toBeHidden();
	});
});

test.describe("dictionary when the signs api fails", () => {
	test("shows an error and recovers after retrying", async ({ widget, api }) => {
		api.signsStatus = 500;
		await widget.goto();
		await widget.openMenu("Dicionário");
		await widget.button("A-Z").click();

		await expect(widget.panel.getByText("Não foi possível carregar o dicionário de sinais.")).toBeVisible();

		api.signsStatus = 200;
		await widget.button("Tentar novamente").click();

		await expect(widget.panel.getByText("Não foi possível carregar o dicionário de sinais.")).toBeHidden();
		await expect(widget.button(/^A\s*2$/)).toBeVisible();
	});
});
