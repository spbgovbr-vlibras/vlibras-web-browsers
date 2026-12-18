import { describe, expect, it } from "vitest";
import { getSamplingRate, LOAD_SAMPLING_RATE, shouldSample } from "@/common/lib/posthog/sampling";
import { POSTHOG_EVENT } from "@/common/lib/posthog/types";

describe("posthog sampling - shouldSample", () => {
	it("always samples when rate >= 1", () => {
		expect(shouldSample(1, 0.999)).toBe(true);
		expect(shouldSample(2, 0.5)).toBe(true);
	});

	it("never samples when rate <= 0 or invalid", () => {
		expect(shouldSample(0, 0)).toBe(false);
		expect(shouldSample(-1, 0)).toBe(false);
		expect(shouldSample(Number.NaN, 0)).toBe(false);
	});

	it("samples only when the session draw is below the rate", () => {
		expect(shouldSample(0.25, 0.2499)).toBe(true);
		expect(shouldSample(0.25, 0.25)).toBe(false);
		expect(shouldSample(0.25, 0.9)).toBe(false);
	});

	it("keeps samples nested: a session sampled for load is sampled for every event", () => {
		const draw = LOAD_SAMPLING_RATE - Number.EPSILON;
		expect(shouldSample(LOAD_SAMPLING_RATE, draw)).toBe(true);
		for (const event of Object.values(POSTHOG_EVENT)) {
			expect(shouldSample(getSamplingRate(event), draw)).toBe(true);
		}
	});

	it("approximates the configured rate over many sessions", () => {
		const sessions = 100_000;
		let hits = 0;
		for (let i = 0; i < sessions; i++) {
			if (shouldSample(LOAD_SAMPLING_RATE, (i + 0.5) / sessions)) hits++;
		}
		expect(hits / sessions).toBeCloseTo(LOAD_SAMPLING_RATE, 3);
	});
});

describe("posthog sampling - rates", () => {
	it("defines rates within (0, 1] for every event", () => {
		expect(LOAD_SAMPLING_RATE).toBeGreaterThan(0);
		expect(LOAD_SAMPLING_RATE).toBeLessThanOrEqual(1);
		for (const event of Object.values(POSTHOG_EVENT)) {
			const rate = getSamplingRate(event);
			expect(rate).toBeGreaterThan(0);
			expect(rate).toBeLessThanOrEqual(1);
		}
	});

	it("samples load below every interaction event", () => {
		for (const event of Object.values(POSTHOG_EVENT)) {
			expect(getSamplingRate(event)).toBeGreaterThanOrEqual(LOAD_SAMPLING_RATE);
		}
	});

	it("keeps dictionary_gloss unsampled", () => {
		expect(getSamplingRate(POSTHOG_EVENT.DICTIONARY_GLOSS)).toBe(1);
	});
});
