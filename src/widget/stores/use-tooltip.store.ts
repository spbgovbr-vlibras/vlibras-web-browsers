import type { VNode } from "preact";
import { create } from "zustand";

const defaultState: TooltipStoreState = {
	event: null,
	isActive: false,
	onClick: undefined,
	type: "button",
	element: null,
	listener: null,
	render: undefined,
	pointerFocus: false,
};

interface TooltipStoreState {
	element: HTMLElement | null;
	event: MouseEvent | null;
	isActive?: boolean;
	type: "button" | "link";
	onClick?: () => void;
	listener: ((event: MouseEvent) => void) | null;
	render?: VNode;
	/**
	 * Aberto por clique de mouse em outro documento (iframe). O navegador não registra essa
	 * interação no documento principal e acaba exibindo o anel de `:focus-visible` no tooltip.
	 */
	pointerFocus?: boolean;
}

export const useTooltipStore = create<TooltipStoreState>()(() => ({
	...defaultState,
}));

export const tooltipStore = {
	get: useTooltipStore.getState,
	set: useTooltipStore.setState,
	subscribe: useTooltipStore.subscribe,
};
