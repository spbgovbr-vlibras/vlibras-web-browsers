import { afterEach, describe, expect, it, vi } from "vitest";
import { getFrameDocument, getFrameOffset, observeDocuments } from "@/widget/utils/text-capture/frames";

const appendIframe = (parent: ParentNode = document.body) => {
	const iframe = document.createElement("iframe");
	parent.appendChild(iframe);
	return iframe;
};

const flushMutations = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("text-capture frames", () => {
	afterEach(() => {
		document.body.innerHTML = "";
		vi.restoreAllMocks();
	});

	describe("getFrameDocument", () => {
		it("should return the document of a same-origin iframe", () => {
			const iframe = appendIframe();
			expect(getFrameDocument(iframe)).toBe(iframe.contentDocument);
		});

		it("should return null when accessing the document throws (cross-origin)", () => {
			const iframe = appendIframe();
			Object.defineProperty(iframe, "contentDocument", {
				get: () => {
					throw new DOMException("Blocked", "SecurityError");
				},
			});
			expect(getFrameDocument(iframe)).toBeNull();
		});

		it("should return null when the iframe has no document", () => {
			const iframe = appendIframe();
			Object.defineProperty(iframe, "contentDocument", { value: null });
			expect(getFrameDocument(iframe)).toBeNull();
		});
	});

	describe("getFrameOffset", () => {
		it("should return zero for the top-level document", () => {
			expect(getFrameOffset(document)).toEqual({ x: 0, y: 0 });
		});

		it("should add the iframe position, border and padding", () => {
			const iframe = appendIframe();
			iframe.style.padding = "3px 0 0 5px";
			vi.spyOn(iframe, "getBoundingClientRect").mockReturnValue({ left: 100, top: 50 } as DOMRect);
			Object.defineProperty(iframe, "clientLeft", { value: 2 });
			Object.defineProperty(iframe, "clientTop", { value: 4 });

			const doc = iframe.contentDocument as Document;
			expect(getFrameOffset(doc)).toEqual({ x: 107, y: 57 });
		});
	});

	describe("observeDocuments", () => {
		it("should attach to the root document and existing same-origin iframes", () => {
			const iframe = appendIframe();
			const attach = vi.fn(() => vi.fn());

			const cleanup = observeDocuments(document, attach);

			expect(attach).toHaveBeenCalledWith(document);
			expect(attach).toHaveBeenCalledWith(iframe.contentDocument);
			cleanup();
		});

		it("should attach to nested iframes", () => {
			const outer = appendIframe();
			const outerDoc = outer.contentDocument as Document;
			const inner = outerDoc.createElement("iframe");
			outerDoc.body.appendChild(inner);
			const attach = vi.fn(() => vi.fn());

			const cleanup = observeDocuments(document, attach);

			expect(attach).toHaveBeenCalledWith(inner.contentDocument);
			cleanup();
		});

		it("should skip iframes inside the widget root or marked with vlibras-ignore", () => {
			const root = document.createElement("div");
			root.id = "vlibras-app-root";
			document.body.appendChild(root);
			const widgetFrame = appendIframe(root);
			const ignored = appendIframe();
			ignored.classList.add("vlibras-ignore");
			const attach = vi.fn(() => vi.fn());

			const cleanup = observeDocuments(document, attach);

			expect(attach).not.toHaveBeenCalledWith(widgetFrame.contentDocument);
			expect(attach).not.toHaveBeenCalledWith(ignored.contentDocument);
			cleanup();
		});

		it("should attach to iframes added later and detach removed ones", async () => {
			const detachFrame = vi.fn();
			const attach = vi.fn((doc: Document) => (doc === document ? vi.fn() : detachFrame));
			const cleanup = observeDocuments(document, attach);

			const iframe = appendIframe();
			await flushMutations();
			expect(attach).toHaveBeenCalledWith(iframe.contentDocument);

			iframe.remove();
			await flushMutations();
			expect(detachFrame).toHaveBeenCalledTimes(1);
			cleanup();
		});

		it("should re-attach when the iframe document changes on load", () => {
			const iframe = appendIframe();
			const first = iframe.contentDocument as Document;
			const detachFirst = vi.fn();
			const attach = vi.fn((doc: Document) => (doc === first ? detachFirst : vi.fn()));
			const cleanup = observeDocuments(document, attach);

			const next = document.implementation.createHTMLDocument("next");
			Object.defineProperty(iframe, "contentDocument", { value: next, configurable: true });
			iframe.dispatchEvent(new Event("load"));

			expect(detachFirst).toHaveBeenCalledTimes(1);
			expect(attach).toHaveBeenCalledWith(next);
			cleanup();
		});

		it("should detach every document on cleanup", () => {
			appendIframe();
			const detachers: Array<ReturnType<typeof vi.fn>> = [];
			const attach = vi.fn(() => {
				const detach = vi.fn();
				detachers.push(detach);
				return detach;
			});

			const cleanup = observeDocuments(document, attach);
			cleanup();

			expect(detachers).toHaveLength(2);
			for (const detach of detachers) expect(detach).toHaveBeenCalledTimes(1);
		});
	});
});
