import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const rawUrl = process.env.SCHOLARBRIDGE_SUPABASE_URL?.trim();
const rawKey = process.env.SCHOLARBRIDGE_SUPABASE_PUBLIC_KEY?.trim();
if (!rawUrl || !rawKey) {
	throw new Error("Set SCHOLARBRIDGE_SUPABASE_URL and SCHOLARBRIDGE_SUPABASE_PUBLIC_KEY.");
}
const parsed = new URL(rawUrl);
if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" ||
	parsed.search || parsed.hash) {
	throw new Error("Use the HTTPS Supabase project URL without a path or credentials.");
}
const url = parsed.origin;
let legacyAnon = false;
try {
	legacyAnon = JSON.parse(Buffer.from(rawKey.split(".")[1], "base64url").toString()).role === "anon";
} catch {
	// Publishable keys are not JWTs.
}
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(rawKey) &&
	!(legacyAnon && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(rawKey))) {
	throw new Error("Only a publishable key or legacy anon key may be written to these files.");
}

async function updateEnv(relativePath, entries) {
	const filename = fileURLToPath(new URL("../" + relativePath, import.meta.url));
	let current = "";
	try {
		current = await readFile(filename, "utf8");
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
	const keys = new Set(Object.keys(entries));
	const keep = current.split(/\r?\n/).filter(line =>
		!keys.has(line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=/)?.[1])
	).join("\n").trimEnd();
	const updated = Object.entries(entries).map(([name, value]) => name + "=" + value).join("\n");
	await writeFile(filename, [keep, updated].filter(Boolean).join("\n") + "\n", { mode: 0o600 });
	console.log("Updated " + relativePath);
}

await updateEnv("apps/api/.env", { SUPABASE_URL: url, SUPABASE_ANON_KEY: rawKey });
await updateEnv("apps/admin/.env.local", { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: rawKey });
await updateEnv("apps/mobile/.env.local", { EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_ANON_KEY: rawKey });
