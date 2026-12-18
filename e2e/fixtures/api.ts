import type { Page, Route } from "@playwright/test";

type TrieNode = { children: Record<string, TrieNode>; end: boolean };

export type Category = { id: number; name: string };

export type TranslateReply = {
	// glosa devolvida pela API (padrão: o texto em caixa alta)
	gloss?: string;
	// status HTTP de erro, ex.: 500
	status?: number;
	// atraso antes de responder, em ms
	delay?: number;
};

export const DEFAULT_SIGNS = ["AJUDAR", "AMIGO", "BOM_DIA", "CASA", "CASAMENTO", "ESCOLA"];

export const DEFAULT_CATEGORIES: Category[] = [
	{ id: 1, name: "ANIMAIS" },
	{ id: 2, name: "ALIMENTOS" },
];

export const DEFAULT_CATEGORY_SIGNS: Record<string, string[]> = {
	ANIMAIS: ["CACHORRO", "GATO"],
	ALIMENTOS: ["ARROZ", "FEIJAO"],
};

const toTrie = (words: string[]) => {
	const root: TrieNode = { children: {}, end: false };

	for (const word of words) {
		let node = root;
		for (const char of word) node = node.children[char] ??= { children: {}, end: false };
		node.end = true;
	}

	return { root };
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A rota pode ter sido abortada pela própria página (ex.: tradução substituída por outra) enquanto
// esperávamos o atraso simulado; nesse caso não há mais o que responder.
const safely = async (fn: () => Promise<void>) => {
	try {
		await fn();
	} catch {}
};

const json = (route: Route, body: unknown, status = 200) =>
	route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

// Mocka os serviços externos usados pelo widget (tradução, dicionário, categorias, avaliação e
// Wiktionary) e bloqueia qualquer outra requisição para fora do servidor local, para que os
// testes não dependam de rede nem de dados reais.
export class ApiMock {
	translateRequests: string[] = [];
	reviewRequests: unknown[] = [];
	signsRequests = 0;

	signs: string[] | null = DEFAULT_SIGNS;
	signsStatus = 200;
	categories: Category[] = DEFAULT_CATEGORIES;
	categorySigns = DEFAULT_CATEGORY_SIGNS;

	private translateHandler: (text: string) => TranslateReply = (text) => ({ gloss: text.toUpperCase() });

	constructor(private readonly page: Page) {}

	onTranslate(handler: (text: string) => TranslateReply) {
		this.translateHandler = handler;
	}

	async install() {
		// Registrada primeiro para ter a menor prioridade: o Playwright testa as rotas da mais nova para a mais antiga.
		await this.page.route(
			(url) => !["localhost", "127.0.0.1"].includes(url.hostname),
			(route) => route.abort("blockedbyclient"),
		);

		await this.page.route(/vlibras\.gov\.br\/translate$/, (route) => this.handleTranslate(route));
		await this.page.route(/vlibras\.gov\.br\/review$/, (route) => this.handleReview(route));
		await this.page.route(/vlibras\.gov\.br\/(signs|static\/TREES)/, (route) => this.handleSigns(route));
		await this.page.route(/repositorio(-dth)?\.vlibras\.gov\.br\/api\/tags$/, (route) => json(route, this.categories));
		await this.page.route(/repositorio(-dth)?\.vlibras\.gov\.br\/api\/tagsigns/, (route) => {
			const tag = new URL(route.request().url()).searchParams.get("tag") ?? "";
			return json(route, { signs: this.categorySigns[tag] ?? [] });
		});
		await this.page.route(/wiktionary\.org/, (route) => route.fulfill({ status: 404, body: "" }));
	}

	private async handleTranslate(route: Route) {
		const { text } = route.request().postDataJSON() as { text: string };
		this.translateRequests.push(text);

		const reply = this.translateHandler(text);
		if (reply.delay) await delay(reply.delay);

		await safely(async () => {
			if (reply.status) return route.fulfill({ status: reply.status, body: "Erro" });
			await route.fulfill({ status: 200, contentType: "text/plain", body: reply.gloss ?? text.toUpperCase() });
		});
	}

	private async handleReview(route: Route) {
		this.reviewRequests.push(route.request().postDataJSON());
		await route.fulfill({ status: 200, body: "" });
	}

	private async handleSigns(route: Route) {
		this.signsRequests++;
		if (this.signsStatus >= 400 || !this.signs) return route.fulfill({ status: this.signsStatus, body: "Erro" });
		return json(route, toTrie(this.signs));
	}
}
