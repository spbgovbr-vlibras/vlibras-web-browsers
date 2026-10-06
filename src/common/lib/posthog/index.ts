import type { PostHog } from "posthog-js";
import { getSamplingRate, LOAD_SAMPLING_RATE } from "@/common/lib/posthog/sampling";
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

const sessionSample = Math.random();

const isSampled = (rate: number) => {
	if (rate >= 1) return true;
	if (!(rate > 0)) return false;
	return sessionSample < rate;
};

export const isTrackingAvailable = IS_ENABLED;

let posthogInstance: PostHog | null = null;
let initPromise: Promise<PostHog | null> | null = null;

const hasConsent = () => consentStore.get().status === "accepted";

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
				capture_performance: false,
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
		if (!hasConsent()) return;
		if (!isSampled(LOAD_SAMPLING_RATE)) return;

		const posthog = await getPostHog();
		if (!posthog || !hasConsent()) return;

		posthog.capture("widget_initialized", {
			...posthogg._getContext(),
			sampling_rate: LOAD_SAMPLING_RATE,
		});
	},

	trackEvent: async <E extends POSTHOG_EVENT>(event: E, properties?: POSTHOG_EVENT_PROPERTIES[E]) => {
		if (!hasConsent()) return;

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
