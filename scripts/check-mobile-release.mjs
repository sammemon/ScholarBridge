const required = [
	"EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY", "EXPO_PUBLIC_API_URL",
	"SIGNING_STORE", "SIGNING_ALIAS", "SIGNING_PASSWORD", "SIGNING_KEY_PASSWORD",
];
const absent = required.filter((name) => !process.env[name]?.trim());
if (absent.length) throw new Error(`Missing mobile release settings: ${absent.join(", ")}`);

function publicHttps(name) {
	const url = new URL(process.env[name]);
	if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
		!url.hostname.includes(".") || url.hostname.endsWith(".localhost") ||
		/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) {
		throw new Error(`${name} must be an HTTPS service URL with a public hostname.`);
	}
	return url.href.replace(/\/$/, "");
}

const supabase = publicHttps("EXPO_PUBLIC_SUPABASE_URL");
const api = publicHttps("EXPO_PUBLIC_API_URL");
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY.trim();
let anon = false;
try { anon = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon"; } catch {}
if (!key.startsWith("sb_publishable_") && !anon) {
	throw new Error("Use a Supabase publishable or legacy anon key in the mobile app.");
}

const probes = [
	{ name: "Supabase Auth", url: supabase + "/auth/v1/settings", headers: { apikey: key } },
	{ name: "ScholarBridge API readiness", url: api + "/ready" },
];
await Promise.all(probes.map(async ({ name, url, headers }) => {
	const response = await fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(30000) });
	if (!response.ok) throw new Error(`${name} is unavailable (HTTP ${response.status}).`);
	if (url === api + "/ready") {
		const status = await response.json();
		if (status.auth !== true || status.ai !== true) throw new Error("The ScholarBridge API is missing Auth or AI configuration.");
	}
}));
console.log("Public Supabase and API endpoints responded, and signing settings are present.");
