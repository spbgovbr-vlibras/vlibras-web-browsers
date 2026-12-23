import type { PostHog } from "posthog-js";
import { getSamplingRate, LOAD_SAMPLING_RATE, shouldSample } from "@/common/lib/posthog/sampling";
import { stripUrlParamsBeforeSend } from "@/common/lib/posthog/sanitize";
import type { POSTHOG_EVENT, POSTHOG_EVENT_PROPERTIES } from "@/common/lib/posthog/types";
import { consentStore } from "@/common/stores/use-consent.store";

const isDevelopmentHost = () => {
	if (typeof window === "undefined") return false;

	const hostname = location.hostname;
	return (
		hostname === "localhost" ||
		hostname === "127.0.0.1" ||
		hostname === "[::1]" ||
		hostname.endsWith(".local") ||
		hostname.endsWith(".localhost") ||
		hostname.startsWith("192.168.") ||
		hostname.startsWith("10.")
	);
};

const IS_ENABLED = import.meta.env.PROD && !isDevelopmentHost() && !__IS_EXTENSION__;
const IS_DEBUG = import.meta.env.VITE_PUBLIC_POSTHOG_DEBUG === "true" && !import.meta.env.PROD;

// Sorteio único por carregamento de página: todos os eventos da sessão usam o mesmo valor.
const sessionSample = Math.random();

const isSampled = (rate: number) => shouldSample(rate, sessionSample);

export const isTrackingAvailable = IS_ENABLED;

let posthogInstance: PostHog | null = null;
let initPromise: Promise<PostHog | null> | null = null;

const hasConsent = () => consentStore.get().status === "accepted";

// Carrega o SDK sob demanda, só quando há consentimento e um evento passa no sampling.
// Sessões fora da amostra nunca baixam nem inicializam o posthog-js.
const getPostHog = async (): Promise<PostHog | null> => {
	if (!IS_ENABLED || typeof window === "undefined") return null;

	if (!hasConsent()) return null;

	if (posthogInstance) return posthogInstance;
	if (initPromise) return initPromise;

	initPromise = (async () => {
		try {
			const modulePath = "https://cdn.jsdelivr.net/npm/posthog-js@1.404.0/+esm";
			const posthog: PostHog = (await import(/* @vite-ignore */ modulePath)).default;

			posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN, {
				api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
				autocapture: false,
				capture_pageview: false,
				capture_pageleave: false,
				capture_performance: false,
				capture_heatmaps: false,
				capture_dead_clicks: false,
				capture_exceptions: false,
				disable_session_recording: true,
				disable_surveys: true,
				// O widget não usa feature flags. Sem a chamada de flags/config remota, nenhuma
				// coleta automática ligada nas configurações do projeto (ex.: web vitals) escapa do sampling.
				advanced_disable_flags: true,
				// URLs saem só com origem + caminho: query string e hash do site hospedeiro não são enviados.
				before_send: stripUrlParamsBeforeSend,
				persistence: "memory",
				debug: IS_DEBUG,
			});

			posthogInstance = posthog;
			return posthog;
		} catch (e) {
			console.error("Não foi possível carregar o PostHog:", e);
			initPromise = null;
			return null;
		}
	})();

	return initPromise;
};

export const posthogg = {
	_getContext: () => ({
		host: location.hostname,
		origin: `${location.origin}${location.pathname}`,
	}),

	trackLoad: async () => {
		if (!IS_ENABLED || !hasConsent()) return;
		if (!isSampled(LOAD_SAMPLING_RATE)) return;

		const posthog = await getPostHog();
		if (!posthog || !hasConsent()) return;

		posthog.capture("widget_initialized", {
			...posthogg._getContext(),
			sampling_rate: LOAD_SAMPLING_RATE,
		});
	},

	trackEvent: async <E extends POSTHOG_EVENT>(event: E, properties?: POSTHOG_EVENT_PROPERTIES[E]) => {
		if (!IS_ENABLED || !hasConsent()) return;

		const samplingRate = getSamplingRate(event);
		if (!isSampled(samplingRate)) return;

		const posthog = await getPostHog();
		if (!posthog || !hasConsent()) return;

		posthog.capture(event, {
			...posthogg._getContext(),
			...(properties as Record<string, unknown> | undefined),
			sampling_rate: samplingRate,
		});
	},
};
