import { createWorker, OEM, PSM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";

export async function readEvidenceText(file: Blob, mime: string) {
	let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
	async function recognize(image: Blob | HTMLCanvasElement) {
		if (!worker) {
			const base = new URL(import.meta.env.BASE_URL, document.baseURI);
			const langPath = new URL("assets/ocr", base).href;
			worker = await new Promise<Awaited<ReturnType<typeof createWorker>>>(
				(resolve, reject) => {
					createWorker("eng", OEM.LSTM_ONLY, {
						workerPath,
						corePath,
						langPath,
						gzip: false,
						workerBlobURL: false,
						cacheMethod: "none",
						errorHandler: reject,
					}).then(resolve, reject);
				},
			);
			await worker.setParameters({
				tessedit_pageseg_mode: PSM.SPARSE_TEXT,
				user_defined_dpi: "200",
			});
		}
		return (await worker.recognize(image)).data.text;
	}
	try {
		if (mime !== "application/pdf") return await recognize(file);
		const [pdfjs, { default: pdfWorker }] = await Promise.all([
			import("pdfjs-dist/legacy/build/pdf.mjs"),
			import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
		]);
		pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
		const opening = pdfjs.getDocument({
			data: new Uint8Array(await file.arrayBuffer()),
			enableXfa: false,
		});
		try {
			const pdf = await opening.promise;
			const text: string[] = [];
			for (let number = 1; number <= Math.min(2, pdf.numPages); number++) {
				const page = await pdf.getPage(number);
				const content = await page.getTextContent();
				const extracted = content.items
					.map((item) =>
						"str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
					)
					.join("");
				if (extracted.trim().length >= 25) {
					text.push(extracted);
					continue;
				}
				const size = page.getViewport({ scale: 1 });
				const viewport = page.getViewport({
					scale: Math.min(2, 1800 / Math.max(size.width, size.height)),
				});
				const canvas = document.createElement("canvas");
				canvas.width = Math.ceil(viewport.width);
				canvas.height = Math.ceil(viewport.height);
				await page.render({ canvas, viewport }).promise;
				text.push(await recognize(canvas));
				canvas.width = 0;
				canvas.height = 0;
			}
			return text.join("\n");
		} finally {
			await opening.destroy();
		}
	} finally {
		await worker?.terminate();
	}
}
