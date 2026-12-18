const ROOT_SELECTOR = "#vlibras-app-root";

/**
 * Retorna o documento de um iframe quando ele é acessível (same-origin) e já possui `<body>`.
 * Iframes cross-origin lançam `SecurityError` ou retornam `null` em `contentDocument`.
 */
export const getFrameDocument = (iframe: HTMLIFrameElement): Document | null => {
	try {
		const doc = iframe.contentDocument;
		return doc?.body ? doc : null;
	} catch {
		return null;
	}
};

const shouldSkipFrame = (iframe: HTMLIFrameElement) =>
	iframe.classList.contains("vlibras-ignore") || Boolean(iframe.closest(`${ROOT_SELECTOR}, .vlibras-ignore`));

/**
 * Deslocamento (em px, relativo à viewport do documento principal) da área de conteúdo do
 * documento informado, somando os iframes aninhados até o topo.
 */
export const getFrameOffset = (doc: Document) => {
	let x = 0;
	let y = 0;
	let win = doc.defaultView;

	while (win && win !== window) {
		let frame: Element | null = null;
		try {
			frame = win.frameElement;
		} catch {
			break;
		}
		if (!frame) break;

		const rect = frame.getBoundingClientRect();
		const style = frame.ownerDocument.defaultView?.getComputedStyle(frame);
		const el = frame as HTMLElement;

		x += rect.left + el.clientLeft + (Number.parseFloat(style?.paddingLeft ?? "") || 0);
		y += rect.top + el.clientTop + (Number.parseFloat(style?.paddingTop ?? "") || 0);

		win = frame.ownerDocument.defaultView;
	}

	return { x, y };
};

type AttachFn = (doc: Document) => () => void;

const collectIframes = (node: Node): HTMLIFrameElement[] => {
	if (node.nodeType !== Node.ELEMENT_NODE) return [];
	const element = node as Element;
	const found = Array.from(element.querySelectorAll("iframe"));
	if (element.tagName === "IFRAME") found.unshift(element as HTMLIFrameElement);
	return found;
};

/**
 * Chama `attach` para o documento informado e para o documento de cada iframe same-origin
 * dentro dele (recursivamente), incluindo iframes adicionados depois e navegações internas
 * dos iframes. Retorna uma função que desfaz tudo.
 */
export const observeDocuments = (rootDoc: Document, attach: AttachFn) => {
	const detachers = new Map<Document, () => void>();
	const frames = new Map<HTMLIFrameElement, { doc: Document | null; onLoad: () => void }>();
	const observers = new Map<Document, MutationObserver>();

	const detachDocument = (doc: Document) => {
		detachers.get(doc)?.();
		detachers.delete(doc);

		observers.get(doc)?.disconnect();
		observers.delete(doc);

		for (const iframe of Array.from(frames.keys())) {
			if (iframe.ownerDocument === doc) untrackFrame(iframe);
		}
	};

	const syncFrame = (iframe: HTMLIFrameElement) => {
		const entry = frames.get(iframe);
		if (!entry) return;

		const doc = getFrameDocument(iframe);
		if (doc === entry.doc) return;

		if (entry.doc) detachDocument(entry.doc);
		entry.doc = doc;
		if (doc) attachDocument(doc);
	};

	const trackFrame = (iframe: HTMLIFrameElement) => {
		if (frames.has(iframe) || shouldSkipFrame(iframe)) return;

		const onLoad = () => syncFrame(iframe);
		frames.set(iframe, { doc: null, onLoad });
		iframe.addEventListener("load", onLoad);
		syncFrame(iframe);
	};

	const untrackFrame = (iframe: HTMLIFrameElement) => {
		const entry = frames.get(iframe);
		if (!entry) return;

		iframe.removeEventListener("load", entry.onLoad);
		frames.delete(iframe);
		if (entry.doc) detachDocument(entry.doc);
	};

	const attachDocument = (doc: Document) => {
		if (detachers.has(doc)) return;
		detachers.set(doc, attach(doc));

		for (const iframe of Array.from(doc.querySelectorAll("iframe"))) trackFrame(iframe);

		const MutationObserverCtor = doc.defaultView?.MutationObserver ?? MutationObserver;
		const observer = new MutationObserverCtor((mutations) => {
			for (const mutation of mutations) {
				mutation.addedNodes.forEach((node) => {
					for (const iframe of collectIframes(node)) trackFrame(iframe);
				});
				mutation.removedNodes.forEach((node) => {
					for (const iframe of collectIframes(node)) if (!iframe.isConnected) untrackFrame(iframe);
				});
			}
		});

		observer.observe(doc.documentElement, { childList: true, subtree: true });
		observers.set(doc, observer);
	};

	attachDocument(rootDoc);

	return () => {
		for (const iframe of Array.from(frames.keys())) untrackFrame(iframe);
		detachDocument(rootDoc);
	};
};
