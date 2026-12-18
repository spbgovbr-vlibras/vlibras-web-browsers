import type { Page } from "@playwright/test";

export const HOST_MAIN = `<main>
	<h1>Página de teste do VLibras</h1>

	<p id="host-paragraph">Olá, tudo bem com você?</p>
	<p id="host-second-paragraph">Hoje vamos aprender Libras.</p>
	<p id="host-gloss" data-vlibras-gloss="BOM_DIA">Bom dia!</p>

	<a id="host-link" href="#destino">Ir para o destino</a>

	<button id="host-button" type="button" onclick="this.dataset.clicks = Number(this.dataset.clicks || 0) + 1">
		Enviar formulário
	</button>

	<section id="destino">Destino do link</section>
</main>`;

export const installHostPage = async (page: Page) => {
	await page.route(
		(url) => url.hostname === "localhost" && url.pathname === "/",
		async (route) => {
			if (route.request().resourceType() !== "document") return route.fallback();

			const response = await route.fetch();
			const html = (await response.text()).replace(/<main>[\s\S]*<\/main>/, HOST_MAIN);

			await route.fulfill({ status: response.status(), contentType: "text/html", body: html });
		},
	);
};
