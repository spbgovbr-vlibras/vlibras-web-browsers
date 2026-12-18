import { expect, type Page, type Route } from "@playwright/test";

export type PlayerCall = { object: string; method: string; params?: unknown };

export type PlayerMode = "ready" | "unavailable" | "stuck";

const PLAYER_URL = /\/unity\/index\.html(\?|$)/;

// Substitui o player Unity real por uma página mínima que fala o mesmo protocolo de postMessage
// (veja `src/player/index.tsx` e `src/player/providers/events.tsx`): registra os comandos recebidos
// em `window.__calls` e expõe `window.__emit` para simular eventos do Unity.
const fakePlayerHtml = (autoLoad: boolean) => `<!doctype html>
<html>
	<body>
		<script>
			window.__calls = [];
			window.__emit = (event, data) => parent.postMessage({ type: "unity_event", event, data }, "*");

			addEventListener("message", (e) => {
				if (!e.data || e.data.type !== "unity") return;
				window.__calls.push({ object: e.data.object, method: e.data.method, params: e.data.params });
			});

			window.__emit("update_progress", 1);
			if (${autoLoad}) window.__emit("on_load_player");
		</script>
	</body>
</html>`;

export class FakePlayer {
	mode: PlayerMode = "ready";
	requests = 0;

	constructor(private readonly page: Page) {}

	async install() {
		await this.page.route(PLAYER_URL, (route) => this.handle(route));
	}

	private handle(route: Route) {
		this.requests++;

		if (this.mode === "unavailable") return route.fulfill({ status: 503, body: "Service Unavailable" });

		return route.fulfill({
			status: 200,
			contentType: "text/html",
			body: fakePlayerHtml(this.mode === "ready"),
		});
	}

	private frame() {
		return this.page.frames().find((frame) => PLAYER_URL.test(frame.url()));
	}

	async calls(): Promise<PlayerCall[]> {
		const frame = this.frame();
		if (!frame) return [];

		try {
			return await frame.evaluate(() => (window as unknown as { __calls: PlayerCall[] }).__calls ?? []);
		} catch {
			// o iframe pode estar sendo recarregado (retry) no momento da leitura
			return [];
		}
	}

	async played(): Promise<string[]> {
		const calls = await this.calls();
		return calls.filter((c) => c.method === "playNow").map((c) => String(c.params));
	}

	async clearCalls() {
		await this.frame()?.evaluate(() => {
			(window as unknown as { __calls: PlayerCall[] }).__calls = [];
		});
	}

	async emit(event: string, data?: unknown) {
		const frame = this.frame();
		if (!frame) throw new Error("O iframe do player não foi encontrado");

		await frame.evaluate(([e, d]) => (window as unknown as { __emit: (...a: unknown[]) => void }).__emit(e, d), [
			event,
			data,
		] as const);
	}

	async load() {
		await this.emit("on_load_player");
	}

	// O widget inicializa o player (avatar, boas-vindas, legendas) 500ms depois do `on_load_player`.
	// Espera essa inicialização, encerra as boas-vindas e limpa o histórico, para que os comandos
	// enviados por ela não se misturem com os do teste.
	async ready() {
		await expect.poll(async () => (await this.calls()).map((c) => c.method)).toContain("playWellcome");
		await this.emit("finish_welcome", "True");
		// o fim das boas-vindas reaplica o estado das legendas (o segundo `setSubtitlesState`)
		await expect
			.poll(async () => (await this.calls()).filter((c) => c.method === "setSubtitlesState").length)
			.toBeGreaterThanOrEqual(2);
		await this.clearCalls();
	}
}
