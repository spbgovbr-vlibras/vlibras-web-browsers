import { beforeEach, describe, expect, it, vi } from "vitest";
import { dictionaryHistoryStore } from "@/widget/screens/dictionary/stores/use-dictionary-history.store";
import { useHandlePlay } from "../use-handle-play";

vi.mock("@/player/actions", () => ({
	play: vi.fn(),
}));

vi.mock("@/common/lib/posthog", () => ({
	posthogg: { trackEvent: vi.fn() },
}));

vi.mock("@/widget/stores/use-callback.store", () => ({
	createCallback: vi.fn(),
}));

vi.mock("@/widget/components/ui/icon", () => ({
	Icon: () => null,
}));

describe("useHandlePlay", () => {
	beforeEach(() => {
		localStorage.clear();
		dictionaryHistoryStore.set({ signs: [] });
	});

	it("should add the first sign without an empty item", () => {
		useHandlePlay()("CASA");

		expect(dictionaryHistoryStore.get().signs).toEqual(["CASA"]);
	});

	it("should put the latest sign first", () => {
		const handlePlay = useHandlePlay();

		handlePlay("CASA");
		handlePlay("CARRO");

		expect(dictionaryHistoryStore.get().signs).toEqual(["CARRO", "CASA"]);
	});

	it("should move a repeated sign to the top without duplicating it", () => {
		dictionaryHistoryStore.set({ signs: ["CARRO", "CASA", "BOLA"] });

		useHandlePlay()("CASA");

		expect(dictionaryHistoryStore.get().signs).toEqual(["CASA", "CARRO", "BOLA"]);
	});
});
