import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (file) => readFile(new URL(file, root), "utf8");
const [
	entry,
	app,
	assistant,
	scholarMind,
	matching,
	eligibility,
	manifest,
	lockfile,
] = await Promise.all([
	read("apps/api/edge/index.ts"),
	read("apps/api/src/app.ts"),
	read("apps/api/src/assistant.ts"),
	read("apps/api/src/scholarMind.ts"),
	read("packages/matching-engine/index.ts"),
	read("packages/matching-engine/eligibility.ts"),
	read("apps/api/package.json"),
	read("package-lock.json"),
]);
const packages = JSON.parse(lockfile).packages;
const dependencies = Object.keys(JSON.parse(manifest).dependencies);
const imports = Object.fromEntries(
	dependencies.map((name) => {
		const locked =
			packages[`apps/api/node_modules/${name}`] ??
			packages[`node_modules/${name}`];
		if (!locked?.version) throw new Error(`Missing locked version for ${name}`);
		return [name, `npm:${name}@${locked.version}`];
	}),
);

console.log(
	JSON.stringify([
		{ name: "index.ts", content: entry },
		{
			name: "app.ts",
			content: app
				.replace('"./assistant"', '"./assistant.ts"')
				.replace('"./scholarMind"', '"./scholarMind.ts"'),
		},
		{ name: "assistant.ts", content: assistant },
		{
			name: "scholarMind.ts",
			content: scholarMind
				.replace('"./assistant"', '"./assistant.ts"')
				.replace('"../../../packages/matching-engine/index"', '"./matching.ts"')
				.replace(
					'"../../../packages/matching-engine/eligibility"',
					'"./eligibility.ts"',
				),
		},
		{ name: "matching.ts", content: matching },
		{ name: "eligibility.ts", content: eligibility },
		{ name: "deno.json", content: JSON.stringify({ imports }, null, 2) },
	]),
);
