import { POSTHOG_EVENT } from "@/common/lib/posthog/types";

// Rates dimensionados para manter o projeto abaixo de 1M eventos/mês no pico
// de uso observado (out/nov 2026: ~670k carregamentos reais/dia), com ~20% de folga.
// Ao alterar, recalcule a projeção mensal: Σ(volume_real_dia × rate) × 31.
export const LOAD_SAMPLING_RATE = 0.025;

const SAMPLING_RATES: Partial<Record<POSTHOG_EVENT, number>> = {
	[POSTHOG_EVENT.AVATAR_SELECTED]: 0.25,
	[POSTHOG_EVENT.CHANGE_EMOTION]: 0.25,
	[POSTHOG_EVENT.CHANGE_SPEED]: 0.25,
	[POSTHOG_EVENT.SUBTITLES_TOGGLED]: 0.25,
	[POSTHOG_EVENT.EXPANDED]: 0.5,
	[POSTHOG_EVENT.OPEN_TRANSLATOR]: 0.5,
	[POSTHOG_EVENT.THEME]: 0.5,
	[POSTHOG_EVENT.CHANGE_REGION]: 0.5,
	[POSTHOG_EVENT.OPACITY_CHANGE]: 0.5,
};

export const getSamplingRate = (event: POSTHOG_EVENT) => {
	return SAMPLING_RATES[event] ?? 1;
};

export const shouldSample = (rate: number, sample: number) => {
	if (rate >= 1) return true;
	if (!(rate > 0)) return false;
	return sample < rate;
};
