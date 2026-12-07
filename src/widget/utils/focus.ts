import { rootStore } from "@/widget/stores/use-root.store";

const FOCUSABLE_SELECTOR = [
	"a[href]",
	"button:not([disabled])",
	"input:not([disabled])",
	"select:not([disabled])",
	"textarea:not([disabled])",
	'[tabindex]:not([tabindex="-1"])',
].join(",");

const isFocusable = (el: HTMLElement) => el.closest("[inert]") === null && el.getClientRects().length > 0;

/** Em um grupo de radios só o marcado entra na ordem do Tab (ou o primeiro, se nenhum estiver marcado). */
const isTabbableRadio = (el: HTMLElement, container: HTMLElement) => {
	if (!(el instanceof HTMLInputElement) || el.type !== "radio" || !el.name || el.checked) return true;

	const group = Array.from(container.querySelectorAll<HTMLInputElement>(`input[type="radio"]`)).filter(
		(radio) => radio.name === el.name && isFocusable(radio),
	);
	return !group.some((radio) => radio.checked) && group[0] === el;
};

const getActiveElement = (): Element | null => {
	const { shadowRoot } = rootStore.get();
	return shadowRoot?.activeElement ?? document.activeElement;
};

/** Prende o Tab/Shift+Tab dentro de `container`, evitando que o foco escape para a página host. */
export const trapTabFocus = (container: HTMLElement | null | undefined, e: KeyboardEvent) => {
	if (e.key !== "Tab" || !container) return;
	e.stopPropagation();

	const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
		(el) => isFocusable(el) && isTabbableRadio(el, container),
	);
	if (!focusable.length) {
		e.preventDefault();
		return;
	}

	const first = focusable[0];
	const last = focusable[focusable.length - 1];
	const active = getActiveElement();
	const atBoundary = e.shiftKey
		? active === first || !container.contains(active)
		: active === last || !container.contains(active);

	if (!atBoundary) return;

	e.preventDefault();
	(e.shiftKey ? last : first).focus({ preventScroll: true });
};

export const focusAccessButton = () => {
	const wrapper = document.querySelector("#vlibras-access-wrapper");
	const button = wrapper?.shadowRoot?.querySelector<HTMLButtonElement>("#vlibras-button");
	button?.focus({ preventScroll: true });
};

export const focusWidgetPanel = () => {
	const panel =
		document.querySelector<HTMLElement>("#vlibras-app-panel") ??
		document.querySelector<HTMLElement>("#vlibras-app-content");
	panel?.focus({ preventScroll: true });
};

export const getWidgetTrigger = (): HTMLElement | null => {
	const active = document.activeElement as HTMLElement | null;
	if (active && active !== document.body) return active;
	return null;
};

export const restoreFocus = (target: HTMLElement | null | undefined, fallback?: () => void) => {
	if (target?.isConnected) {
		target.focus({ preventScroll: true });
		return;
	}
	fallback?.();
};
