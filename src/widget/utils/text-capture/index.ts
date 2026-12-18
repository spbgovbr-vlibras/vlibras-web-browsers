import { $ } from "@/common/utils/dom";
import { tooltipStore } from "@/widget/stores/use-tooltip.store";
import { getFrameOffset, observeDocuments } from "./frames";
import {
	findInteractiveElement,
	getTextContent,
	getWordAtPoint,
	hasTag,
	isButtonElement,
	isSubmitInput,
	isValidElement,
	removeAllClasses,
	removeClass,
	toggleChecked,
} from "./utils";

export type CallbackProps = {
	text: string;
	element: HTMLElement;
	isGloss?: boolean;
};

export type TextCaptureProps = {
	callback?: (props: CallbackProps) => void;
	hoverClss?: string;
	activeClass?: string;
	isWordByWord?: boolean;
	/** CSS injetado nos iframes same-origin (o documento principal é estilizado por quem chama). */
	frameCss?: string;
};

const SYNTHETIC_CLICK_FLAG = "__vlibrasSyntheticClick";
const FRAME_STYLE_ATTR = "data-vlibras-text-capture";

const getEventDocument = (event: Event) => (event.target as Node | null)?.ownerDocument ?? document;

const toTopLevelEvent = (event: MouseEvent, doc: Document): MouseEvent => {
	if (doc === document) return event;
	const { x, y } = getFrameOffset(doc);
	return new MouseEvent(event.type, { clientX: event.clientX + x, clientY: event.clientY + y });
};

export const textCapture = ({ callback, isWordByWord, hoverClss, activeClass, frameCss }: TextCaptureProps) => {
	const documents = new Set<Document>();

	const handleMouseOver = (event: MouseEvent) => {
		if (!hoverClss) return;
		const element = event.target as HTMLElement;
		if (isValidElement(element) && isWordByWord ? !hasTag(element, "IMG") : true) element.classList.add(hoverClss);
	};

	const handleMouseMove = (event: MouseEvent) => {
		if (!isWordByWord || !hoverClss) return;

		const element = event.target as HTMLElement;
		if (!isValidElement(element)) return;

		for (const doc of documents) removeClass(hoverClss, doc);

		const doc = getEventDocument(event);
		const { word, node, offset } = getWordAtPoint(event.clientX, event.clientY, doc) || {};
		if (word && node && typeof offset === "number") {
			const range = doc.createRange();
			range.setStart(node, offset);
			range.setEnd(node, offset + word.length);

			const span = doc.createElement("span");
			span.className = hoverClss;
			span.textContent = word;

			range.deleteContents();
			range.insertNode(span);
		}
	};

	const handleClick = (event: MouseEvent) => {
		if ((event as unknown as Record<string, unknown>)[SYNTHETIC_CLICK_FLAG]) return;

		const doc = getEventDocument(event);
		const element = event.target as HTMLElement;
		const selection = (doc.defaultView ?? window).getSelection();
		const selectedText = selection?.toString().trim();

		tooltipStore.set({ isActive: false });

		if (activeClass) for (const d of documents) removeAllClasses(activeClass, d);
		if (activeClass && !selectedText) element.classList.add(activeClass);

		if (!isValidElement(element)) return;
		if (selectedText && !isWordByWord) return callback?.({ text: selectedText, element });

		event.preventDefault();
		event.stopPropagation();

		if (isWordByWord && hoverClss) {
			const element = $(`.${hoverClss}`, doc);
			const word = element?.textContent?.trim();

			if (word && element) callback?.({ text: word, element });
		} else {
			const isGloss = Boolean(element.dataset.vlibrasGloss?.trim());
			const textContent = getTextContent(element)?.trim();
			if (textContent) callback?.({ text: textContent, element, isGloss });
		}

		const tooltipEvent = toTopLevelEvent(event, doc);
		// `detail > 0` indica clique de mouse/toque; ativações por teclado têm `detail === 0`.
		const pointerFocus = doc !== document && event.detail > 0;
		const isLinkElement = element.tagName === "A" && !!(element as HTMLAnchorElement).href;
		const interactiveElement = isLinkElement ? element : findInteractiveElement(element);

		if (interactiveElement) showTooltip(interactiveElement, tooltipEvent, pointerFocus);
		if (hasTag(element, "LABEL")) toggleChecked(element);
		else if (isButtonElement(element) || isSubmitInput(element)) showTooltip(element, tooltipEvent, pointerFocus);
	};

	const handleMouseOut = (event: MouseEvent) => {
		if (!hoverClss) return;
		const target = event.target as HTMLElement;
		target.classList.remove(hoverClss);
	};

	const showTooltip = (element: HTMLElement, event: MouseEvent, pointerFocus = false) => {
		const isLink = element.tagName === "A" && !!(element as HTMLAnchorElement).href;

		tooltipStore.set({
			isActive: true,
			pointerFocus,
			event: event as MouseEvent,
			type: isLink ? "link" : "button",
			element,
			onClick: () => {
				const syntheticClick = new MouseEvent("click", { bubbles: true, cancelable: true });
				Object.defineProperty(syntheticClick, SYNTHETIC_CLICK_FLAG, { value: true });
				element.dispatchEvent(syntheticClick);
				tooltipStore.set({ isActive: false });
			},
		});
	};

	// O tooltip só escuta Escape no documento principal; teclas pressionadas com o foco dentro
	// de um iframe não chegam lá.
	const handleFrameKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !tooltipStore.get().isActive) return;
		event.stopPropagation();
		tooltipStore.set({ isActive: false });
	};

	const injectFrameStyle = (doc: Document) => {
		if (!frameCss || doc === document) return null;
		const style = doc.createElement("style");
		style.setAttribute(FRAME_STYLE_ATTR, "true");
		style.textContent = frameCss;
		(doc.head ?? doc.documentElement).appendChild(style);
		return style;
	};

	const attach = (doc: Document) => {
		const { body } = doc;
		const style = injectFrameStyle(doc);
		documents.add(doc);

		if (isWordByWord) {
			body.addEventListener("mousemove", handleMouseMove);
		} else {
			body.addEventListener("mouseover", handleMouseOver);
			body.addEventListener("mouseout", handleMouseOut);
		}

		body.addEventListener("click", handleClick, true);
		if (doc !== document) doc.addEventListener("keydown", handleFrameKeyDown);

		return () => {
			body.removeEventListener("mousemove", handleMouseMove);
			body.removeEventListener("mouseover", handleMouseOver);
			body.removeEventListener("mouseout", handleMouseOut);
			body.removeEventListener("click", handleClick, true);

			if (doc !== document) {
				doc.removeEventListener("keydown", handleFrameKeyDown);
				if (hoverClss) {
					removeClass(hoverClss, doc);
					removeAllClasses(hoverClss, doc);
				}
				if (activeClass) removeAllClasses(activeClass, doc);
			}

			style?.remove();
			documents.delete(doc);
		};
	};

	return observeDocuments(document, attach);
};
