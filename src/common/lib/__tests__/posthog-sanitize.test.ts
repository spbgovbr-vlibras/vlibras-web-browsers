import type { CaptureResult } from "posthog-js";
import { describe, expect, it } from "vitest";
import { stripUrlParams, stripUrlParamsBeforeSend } from "@/common/lib/posthog/sanitize";

const makeEvent = (overrides: Partial<CaptureResult> = {}): CaptureResult => ({
	uuid: "00000000-0000-0000-0000-000000000000",
	event: "widget_initialized",
	properties: {},
	...overrides,
});

describe("posthog sanitize - stripUrlParams", () => {
	it("removes query string and hash, keeping origin and path", () => {
		expect(stripUrlParams("https://www.gov.br/servico/consulta?cpf=12345678900&token=abc#resultado")).toBe(
			"https://www.gov.br/servico/consulta",
		);
	});

	it("keeps urls without params unchanged", () => {
		expect(stripUrlParams("https://www.gov.br/servico/consulta")).toBe("https://www.gov.br/servico/consulta");
	});

	it("keeps the root path", () => {
		expect(stripUrlParams("https://www.gov.br?x=1")).toBe("https://www.gov.br/");
	});

	it("keeps the port in the origin", () => {
		expect(stripUrlParams("http://intranet.example:8080/page?id=1")).toBe("http://intranet.example:8080/page");
	});

	it("cuts params from values that are not absolute urls", () => {
		expect(stripUrlParams("$direct")).toBe("$direct");
		expect(stripUrlParams("/relative/path?q=1#h")).toBe("/relative/path");
	});

	it("cuts params from urls with an opaque origin", () => {
		expect(stripUrlParams("about:blank?x=1")).toBe("about:blank");
	});

	it("ignores non-string values", () => {
		expect(stripUrlParams(undefined)).toBeUndefined();
		expect(stripUrlParams(null)).toBeNull();
		expect(stripUrlParams(42)).toBe(42);
	});
});

describe("posthog sanitize - stripUrlParamsBeforeSend", () => {
	it("sanitizes url properties and leaves the others untouched", () => {
		const event = makeEvent({
			properties: {
				$current_url: "https://site.gov.br/pagina?cpf=123#topo",
				$referrer: "https://busca.example/search?q=nome+completo",
				$referring_domain: "busca.example",
				$host: "site.gov.br",
				$pathname: "/pagina",
				origin: "https://site.gov.br/pagina",
				sampling_rate: 0.025,
			},
		});

		const result = stripUrlParamsBeforeSend(event);

		expect(result?.properties).toEqual({
			$current_url: "https://site.gov.br/pagina",
			$referrer: "https://busca.example/search",
			$referring_domain: "busca.example",
			$host: "site.gov.br",
			$pathname: "/pagina",
			origin: "https://site.gov.br/pagina",
			sampling_rate: 0.025,
		});
	});

	it("sanitizes initial url properties in $set_once and $set", () => {
		const event = makeEvent({
			$set: { $current_url: "https://site.gov.br/a?x=1" },
			$set_once: {
				$initial_current_url: "https://site.gov.br/a?x=1",
				$initial_referrer: "https://ref.example/?utm=1",
			},
		});

		const result = stripUrlParamsBeforeSend(event);

		expect(result?.$set).toEqual({ $current_url: "https://site.gov.br/a" });
		expect(result?.$set_once).toEqual({
			$initial_current_url: "https://site.gov.br/a",
			$initial_referrer: "https://ref.example/",
		});
	});

	it("does not add $set or $set_once when the event has none", () => {
		const result = stripUrlParamsBeforeSend(makeEvent());

		expect(result).not.toHaveProperty("$set");
		expect(result).not.toHaveProperty("$set_once");
	});

	it("does not mutate the original event", () => {
		const properties = { $current_url: "https://site.gov.br/a?x=1" };
		stripUrlParamsBeforeSend(makeEvent({ properties }));

		expect(properties.$current_url).toBe("https://site.gov.br/a?x=1");
	});
});
