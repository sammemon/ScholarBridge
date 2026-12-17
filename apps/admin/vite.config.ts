import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
import { defineConfig } from "vite";

const require = createRequire(import.meta.url);
const model = gunzipSync(
	readFileSync(
		require.resolve("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"),
	),
);
const modelPath = "assets/ocr/eng.traineddata";

export default defineConfig(({ command }) => ({
	plugins: [
		{
			name: "local-evidence-language-model",
			configureServer(server) {
				server.middlewares.use(`/${modelPath}`, (_request, response) => {
					response.setHeader("Content-Type", "application/octet-stream");
					response.end(model);
				});
			},
			buildStart() {
				if (command === "build")
					this.emitFile({ type: "asset", fileName: modelPath, source: model });
			},
		},
	],
}));
