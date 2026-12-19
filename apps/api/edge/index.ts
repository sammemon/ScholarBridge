import express from "express";
import { createApp } from "./app.ts";

const router = express();
const projectUrl = Deno.env.get("SUPABASE_URL");
const origins = [Deno.env.get("CORS_ORIGINS")];
if (projectUrl?.replace(/\/+$/, "") === "https://oolasmtbyljpkcdcmxkh.supabase.co")
	origins.push("https://sammemon.github.io");
const app = createApp({
	SUPABASE_URL: projectUrl,
	SUPABASE_ANON_KEY: Deno.env.get("SUPABASE_ANON_KEY"),
	CORS_ORIGINS: origins.filter(Boolean).join(","),
	AI_PROVIDER: Deno.env.get("AI_PROVIDER") ?? "gemini",
	AI_MODEL: Deno.env.get("AI_MODEL") ?? "gemini-3.5-flash-lite",
	AI_API_KEY: Deno.env.get("AI_API_KEY"),
	AI_BASE_URL: Deno.env.get("AI_BASE_URL"),
});

router.use(["/scholarbridge-api", "/functions/v1/scholarbridge-api"], app);
router.listen(8000);
