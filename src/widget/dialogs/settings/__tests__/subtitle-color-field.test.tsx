import { fireEvent, render, screen } from "@testing-library/preact";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "@/common/hooks/use-theme";
import { usePlayerStore } from "@/player/stores/use-player.store";
import { SettingsProvider } from "../context";
import { SubtitleColorField } from "../subtitle-color-field";

const setSubtitleColorMock = vi.hoisted(() => vi.fn());

vi.mock("@/player/actions", () => ({
	setSubtitleColor: setSubtitleColorMock,
	playStatic: () => {},
}));

const renderField = () =>
	render(
		<SettingsProvider data={{ onOpen: () => {}, onClose: () => {} }}>
			<SubtitleColorField />
		</SettingsProvider>,
	);

describe("SubtitleColorField", () => {
	beforeEach(() => {
		setSubtitleColorMock.mockClear();
		usePlayerStore.setState({ subtitleColorIdentifier: undefined });
		useTheme.setState({ theme: "light" });
	});

	it("should expose a labelled radiogroup with named options", () => {
		renderField();

		expect(screen.getByRole("radiogroup", { name: /Cor da legenda/i })).toBeInTheDocument();
		expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual([
			"Preta",
			"Branca",
			"Automático",
		]);
	});

	it("should mark automatic as checked by default and keep it focusable", () => {
		renderField();
		const auto = screen.getByRole("radio", { name: "Automático" }) as HTMLInputElement;

		expect(auto.checked).toBe(true);
		expect(auto.closest("[inert]")).toBeNull();
	});

	it("should check the stored color", () => {
		usePlayerStore.setState({ subtitleColorIdentifier: "light" });
		renderField();

		expect((screen.getByRole("radio", { name: "Branca" }) as HTMLInputElement).checked).toBe(true);
		expect((screen.getByRole("radio", { name: "Automático" }) as HTMLInputElement).checked).toBe(false);
	});

	it("should apply the chosen color", () => {
		renderField();

		fireEvent.click(screen.getByRole("radio", { name: "Branca" }));

		expect(setSubtitleColorMock).toHaveBeenCalledWith(expect.objectContaining({ identifier: "light" }));
	});

	it("should apply the theme color when choosing automatic", () => {
		usePlayerStore.setState({ subtitleColorIdentifier: "light" });
		useTheme.setState({ theme: "dark" });
		renderField();

		fireEvent.click(screen.getByRole("radio", { name: "Automático" }));

		expect(setSubtitleColorMock).toHaveBeenCalledWith(
			expect.objectContaining({ identifier: "auto", color: "#FFFFFF" }),
		);
	});
});
