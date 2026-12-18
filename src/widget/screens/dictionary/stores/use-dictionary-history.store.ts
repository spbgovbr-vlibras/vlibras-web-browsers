import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useDictionaryHistoryStore = create<{ signs: string[] }>()(
	persist(() => ({ signs: [] as string[] }), {
		name: "@vlibras/dictionary-history",
		version: 2,
		partialize: (state) => state,
		// versions < 2 seeded the history with an empty string, which rendered as a "ghost" item
		migrate: (persisted) => {
			const state = persisted as { signs?: string[] } | undefined;
			return { signs: (state?.signs ?? []).filter(Boolean) };
		},
	}),
);

export const dictionaryHistoryStore = {
	get: useDictionaryHistoryStore.getState,
	set: useDictionaryHistoryStore.setState,
	subscribe: useDictionaryHistoryStore.subscribe,
};
