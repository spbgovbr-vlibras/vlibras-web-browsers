import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { ApiMock } from "./api";
import { installHostPage } from "./host";
import { FakePlayer } from "./player";

export class WidgetPage {
	readonly panel: Locator;
	readonly loading: Locator;
	readonly playerFrame: Locator;

	constructor(private readonly page: Page) {
		this.panel = page.locator("#vlibras-app-panel");
		this.loading = page.getByRole("progressbar", { name: "Carregamento do player" });
		this.playerFrame = page.locator('iframe[title="vlibras-player"]');
	}

	// Abre a página e espera o widget (aberto automaticamente em dev) terminar de carregar o player.
	async goto() {
		await this.page.goto("/");
		await this.waitForPlayer();
	}

	// A tela de carregamento ainda não existe logo após a navegação, então esperar ela sumir não
	// basta: o iframe do player só fica opaco depois que o Unity reporta `on_load_player`.
	async waitForPlayer() {
		await expect(this.playerFrame).toHaveCSS("opacity", "1");
		await expect(this.loading).toBeHidden();
		await expect(this.menuButton).toBeVisible();
	}

	get menuButton() {
		return this.panel.getByRole("button", { name: "Menu de opções" });
	}

	async openMenu(option: string) {
		await this.menuButton.click();
		await this.page.getByRole("menuitem", { name: option }).first().click();
	}

	button(name: string | RegExp, options?: { exact?: boolean }) {
		return this.panel.getByRole("button", { name, ...options });
	}
}

type Fixtures = {
	// quando `true` (padrão), troca o conteúdo da demo pela página hospedeira de teste
	hostPage: boolean;
	api: ApiMock;
	player: FakePlayer;
	widget: WidgetPage;
};

export const test = base.extend<Fixtures>({
	hostPage: [true, { option: true }],

	api: async ({ page }, use) => {
		const api = new ApiMock(page);
		await api.install();
		await use(api);
	},

	player: async ({ page, api: _api }, use) => {
		const player = new FakePlayer(page);
		await player.install();
		await use(player);
	},

	widget: async ({ page, hostPage, player: _player }, use) => {
		if (hostPage) await installHostPage(page);
		await use(new WidgetPage(page));
	},
});

export { expect };
