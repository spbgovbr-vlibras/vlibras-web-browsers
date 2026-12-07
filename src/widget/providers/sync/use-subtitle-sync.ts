import { useEffect } from "preact/hooks";
import { getSubtitleColorById, getSubtitleColorByTheme } from "@/common/data/subtitle-colors";
import { useTheme } from "@/common/hooks";
import { setSubtitleColor, toggleSubtitles } from "@/player/actions";
import { playerStore, usePlayerStore } from "@/player/stores/use-player.store";

export const useSubtitleSync = () => {
	const theme = useTheme((s) => s.theme);
	const isLoaded = usePlayerStore((s) => s.isLoaded);

	useEffect(() => {
		if (!isLoaded) return;
		const { subtitleColorIdentifier } = playerStore.get();
		const subtitleColor = subtitleColorIdentifier ? getSubtitleColorById(subtitleColorIdentifier) : undefined;

		setSubtitleColor(subtitleColor || getSubtitleColorByTheme(theme));
	}, [isLoaded, theme]);

	useEffect(() => {
		if (!isLoaded) return;

		const { showSubtitles } = playerStore.get();
		toggleSubtitles(showSubtitles);
	}, [isLoaded]);

	return null;
};
