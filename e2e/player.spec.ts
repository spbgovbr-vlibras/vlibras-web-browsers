import { expect, test } from "./fixtures";

const PLAYING = ["True", "False", "False", "False", "False"];
const PAUSED = ["True", "True", "False", "False", "False"];
const IDLE = ["False", "False", "False", "False", "True"];

test.describe("player loading", () => {
	test("keeps the loading screen until the player reports it is loaded", async ({ page, widget, player }) => {
		player.mode = "stuck";
		await page.goto("/");

		await expect(widget.loading).toBeVisible();
		await page.waitForTimeout(500);
		await expect(widget.loading).toBeVisible();

		await player.load();

		await widget.waitForPlayer();
	});

	test("shows an error when the player is unavailable and recovers after retrying", async ({
		page,
		widget,
		player,
	}) => {
		player.mode = "unavailable";
		await page.goto("/");

		const error = widget.panel.getByRole("alert").filter({ hasText: "Não foi possível carregar o player." });
		await expect(error).toBeVisible({ timeout: 15_000 });
		expect(player.requests, "the widget must retry before giving up").toBeGreaterThan(1);

		player.mode = "ready";
		await widget.button("Tentar novamente").click();

		await widget.waitForPlayer();
	});

	test("configures the player and plays the welcome after loading", async ({ widget, player }) => {
		await widget.goto();

		await expect
			.poll(async () => (await player.calls()).map((c) => c.method))
			.toEqual(expect.arrayContaining(["setBaseUrl", "setSlider", "Change", "playWellcome"]));

		const calls = await player.calls();
		expect(calls.find((c) => c.method === "setBaseUrl")?.params).toMatch(/vlibras\.gov\.br\/.+\/WEBGL\/$/);
		expect(calls.find((c) => c.method === "setSlider")?.params).toBe(1);
	});

	test("skips the welcome", async ({ widget, player }) => {
		await widget.goto();
		await expect.poll(async () => (await player.calls()).map((c) => c.method)).toContain("playWellcome");

		await widget.button("Pular").click();

		await expect.poll(async () => (await player.calls()).map((c) => c.method)).toContain("stopAll");
	});
});

test.describe("player controls", () => {
	test.beforeEach(async ({ widget, player }) => {
		await widget.goto();
		await player.ready();
	});

	test("pauses, resumes and repeats the current gloss following the player state", async ({ page, widget, player }) => {
		await page.locator("#host-gloss").click();
		await expect.poll(() => player.played()).toEqual(["BOM_DIA"]);

		await player.emit("on_playing_state_change", PLAYING);
		await widget.button("Pausar").click();
		await expect
			.poll(() => player.calls())
			.toContainEqual(expect.objectContaining({ method: "setPauseState", params: 1 }));

		await player.clearCalls();
		await player.emit("on_playing_state_change", PAUSED);
		await widget.button("Reproduzir").click();
		await expect
			.poll(() => player.calls())
			.toContainEqual(expect.objectContaining({ method: "setPauseState", params: 0 }));

		await player.clearCalls();
		await player.emit("on_playing_state_change", IDLE);
		await widget.button("Repetir").click();
		await expect.poll(() => player.played()).toEqual(["BOM_DIA"]);
	});

	test("closes the widget with Escape and pauses the player", async ({ page, widget, player }) => {
		await widget.panel.focus();
		await page.keyboard.press("Escape");

		await expect(page.locator("#vlibras-app")).toHaveAttribute("inert", "");
		await expect
			.poll(() => player.calls())
			.toContainEqual(expect.objectContaining({ method: "setPauseState", params: 1 }));
	});
});
