import type { BeforeSendFn, Properties } from "posthog-js";

// Propriedades de URL que o posthog-js preenche sozinho. Elas podem carregar dados pessoais
// do site hospedeiro na query string (ex.: CPF, protocolo, token) ou no hash.
const URL_PROPERTIES = ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"] as const;

export const stripUrlParams = (value: unknown) => {
	if (typeof value !== "string") return value;

	try {
		const url = new URL(value);
		if (url.origin !== "null") return `${url.origin}${url.pathname}`;
	} catch {
		// Não é uma URL absoluta (ex.: "$direct"): cai no corte simples abaixo.
	}

	return value.split(/[?#]/)[0];
};

const sanitizeProperties = (properties: Properties) => {
	const sanitized = { ...properties };
	for (const key of URL_PROPERTIES) {
		if (key in sanitized) sanitized[key] = stripUrlParams(sanitized[key]);
	}
	return sanitized;
};

export const stripUrlParamsBeforeSend: BeforeSendFn = (event) => {
	if (!event) return event;

	const sanitized = { ...event, properties: sanitizeProperties(event.properties) };
	if (event.$set) sanitized.$set = sanitizeProperties(event.$set);
	if (event.$set_once) sanitized.$set_once = sanitizeProperties(event.$set_once);
	return sanitized;
};
