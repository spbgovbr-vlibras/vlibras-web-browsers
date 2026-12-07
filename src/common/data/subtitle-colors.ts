import type { SubtitleColor } from "@/player/actions/types";
import type { Theme } from "../hooks/use-theme";

export const subtitleColors: SubtitleColor[] = [
	{
		color: "#000000",
		outline: "#000000",
		shadow: "#000000",
		identifier: "dark",
		label: "Preta",
	},
	{
		color: "#FFFFFF",
		outline: "#000000",
		shadow: "#000000",
		identifier: "light",
		label: "Branca",
	},
];

export const defaultSubtitleColor: SubtitleColor = {
	color: "#000000",
	outline: "#000000",
	shadow: "#000000",
	identifier: "default",
};

export const getSubtitleColorById = (id: string): SubtitleColor | undefined => {
	return subtitleColors.find((c) => c.identifier === id);
};

export const getSubtitleColorByTheme = (theme: Theme): SubtitleColor => {
	const color = theme === "light" ? subtitleColors[0] : subtitleColors[1];
	return { ...color, identifier: "auto" };
};
