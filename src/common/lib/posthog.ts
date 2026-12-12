import type { PostHog } from "posthog-js";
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

const SAMPLING_RATE = 0.07;
const IS_ENABLED = import.meta.env.PROD && !isDevelopmentHost() && !__IS_EXTENSION__;
const IS_DEBUG = import.meta.env.VITE_PUBLIC_POSTHOG_DEBUG === "true" && !import.meta.env.PROD;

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

		const posthog = await getPostHog();
		if (!posthog || !hasConsent()) return;

		if (Math.random() < SAMPLING_RATE) {
			posthog.capture("widget_initialized", {
				...posthogg._getContext(),
				sampling_rate: SAMPLING_RATE,
			});
		}
	},

	trackEvent: async (name: string, properties?: Record<string, unknown>) => {
		if (!hasConsent()) return;

		const posthog = await getPostHog();
		if (!posthog || !hasConsent()) return;

		posthog.capture(name, {
			...posthogg._getContext(),
			...properties,
		});
	},
};
