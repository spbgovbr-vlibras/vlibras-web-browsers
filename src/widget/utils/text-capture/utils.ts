import { $, $$ } from "@/common/utils/dom";

const $root = Array.from([document.body, ...document.body.children]);
const $appRoot = $("#vlibras-app-root");

export const getTextContent = (element: HTMLElement) => {
	if (element.dataset.vlibrasGloss) return element.dataset.vlibrasGloss;
	if (hasTag(element, ["IMG"])) return (element as HTMLImageElement).alt;
	if (isSubmitInput(element)) return (element as HTMLInputElement).value;

	if (hasTag(element, ["SELECT"])) {
		const select = element as HTMLSelectElement;
		return select.selectedOptions[0]?.innerText || "";
	}

	return element.innerText.trim() || "";
};

export const findInteractiveElement = (el: HTMLElement) => {
	let currentElement: HTMLElement | null = el;

	const doc = el.ownerDocument;
	const frameBody = doc && doc !== document ? doc.body : null;

	while (currentElement) {
		if ($root.includes(currentElement)) break;
		// Dentro de iframes, o `$root` (calculado para o documento principal) não se aplica:
		// usa o mesmo limite (body e filhos diretos) do documento do iframe.
		if (frameBody && (currentElement === frameBody || currentElement.parentNode === frameBody)) break;
		if (isLinkOrButton(currentElement) || (currentElement.onclick && !isSVG(currentElement))) return currentElement;
		currentElement = currentElement.parentNode as HTMLElement | null;
	}
	return null;
};

export const isValidElement = (element: HTMLElement) => {
	if ($appRoot?.contains(element)) return false;

	const isLink = element.matches(".vlibras-links");
	if (isLink) return false;

	return (
		hasTextContent(element) ||
		findInteractiveElement(element) ||
		isSubmitInput(element) ||
		isValidImage(element) ||
		isSelect(element)
	);
};

export const hasTag = (el: HTMLElement, tags: string[] | string) => {
	return tags.includes(el.tagName);
};

export const isLinkOrButton = (el: HTMLElement) => {
	return hasTag(el, ["A", "BUTTON"]);
};

export const isSubmitInput = (el: HTMLElement) => {
	return hasTag(el, "INPUT") && (el as HTMLButtonElement).type === "submit";
};

export const isButtonElement = (el: HTMLElement) => {
	return hasTag(el, "BUTTON") || el.role === "button";
};

export const isValidImage = (el: HTMLElement) => {
	return hasTag(el, "IMG") && (el as HTMLImageElement).alt && (el as HTMLImageElement).alt.trim();
};

export const isSelect = (el: HTMLElement) => {
	return hasTag(el, "SELECT");
};
export const isSVG = (el: HTMLElement) => {
	return hasTag(el, ["SVG", "PATH"]);
};

export const hasTextContent = (element: HTMLElement) => {
	const check = (item: ChildNode) => item.nodeType === Node.TEXT_NODE && item?.textContent?.trim();
	return Array.from(element.childNodes).some((e) => check(e));
};

export const toggleChecked = (element: HTMLElement) => {
	if (!element.parentElement) return;
	const input = $("input", element.parentElement) as HTMLInputElement;
	if (input && ["radio", "checkbox"].includes(input.type)) input.checked = !input.checked;
};

type WordAtPointResult = {
	word: string;
	node: Text;
	offset: number;
};

export const getWordAtPoint = (x: number, y: number, doc: Document = document): WordAtPointResult | null => {
	let node: Node | null = null;
	let offset = 0;

	// Chrome, Firefox, etc.
	if (doc.caretPositionFromPoint) {
		const pos = doc.caretPositionFromPoint(x, y);
		if (!pos || !pos.offsetNode) return null;
		node = pos.offsetNode;
		offset = pos.offset;
	}
	// Safari fallback
	else if (doc.caretRangeFromPoint) {
		const range = doc.caretRangeFromPoint(x, y);
		if (!range || !range.startContainer) return null;
		node = range.startContainer;
		offset = range.startOffset;
	}

	if (!node || node.nodeType !== Node.TEXT_NODE) return null;

	const text = node.textContent ?? "";
	if (!text.trim()) return null;

	const left = text.slice(0, offset);
	const right = text.slice(offset);

	const leftMatch = left.match(/[\wÀ-ú’-]+$/);
	const rightMatch = right.match(/^[\wÀ-ú’-]+/);

	const word = `${leftMatch?.[0] ?? ""}${rightMatch?.[0] ?? ""}`;
	if (!word) return null;

	const wordStartOffset = offset - (leftMatch?.[0]?.length ?? 0);

	return { word, node: node as Text, offset: wordStartOffset };
};

export const removeClass = (clss: string, doc: Document = document) => {
	$$(`span.${clss}`, doc)?.forEach((span) => {
		const parent = span.parentNode;
		if (!parent) return;
		const textNode = doc.createTextNode(span.textContent || "");
		parent.replaceChild(textNode, span);
		parent.normalize();
	});
};

export const removeAllClasses = (clss: string, doc: Document = document) => {
	$$(`.${clss}`, doc)?.forEach((el) => el.classList.remove(clss));
};
