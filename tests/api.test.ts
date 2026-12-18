import { expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../apps/api/src/app";
it("serves health without secrets", async () => {
	expect((await request(createApp({})).get("/health")).body).toEqual({
		status: "ok",
	});
});
it("requires identity for profile access", async () => {
	await request(createApp({})).get("/v1/me").expect(401);
});
it("distinguishes a running API from a configured distribution backend", async () => {
	const env = {
		SUPABASE_URL: "https://project.example",
		SUPABASE_ANON_KEY: "test-public-key",
		AI_MODEL: "test-model",
		AI_API_KEY: "test-secret",
	};
	await request(createApp(env))
		.get("/ready")
		.expect(503, { auth: true, ai: false });
	await request(createApp({ ...env, AI_PROVIDER: "unsupported" }))
		.get("/ready")
		.expect(503, { auth: true, ai: false });
	await request(createApp({ ...env, AI_PROVIDER: "gemini" }))
		.get("/ready")
		.expect(200, { auth: true, ai: true });
});
it("reports unavailable authentication without credentials", async () => {
	await request(createApp({}))
		.get("/v1/me")
		.set("Authorization", "Bearer example")
		.expect(503);
});
it("returns a fresh request ID and safe JSON for malformed and oversized bodies", async () => {
	const api = request(createApp({}));
	const malformed = await api
		.post("/v1/assistant")
		.type("json")
		.send('{"private":"fixture",')
		.expect(400, { error: "Request body is not valid JSON." });
	const oversized = await api
		.post("/v1/assistant")
		.send({ fixture: "x".repeat(42000) })
		.expect(413, { error: "Request body exceeds the allowed size." });
	expect(malformed.headers["x-request-id"]).toMatch(/^[a-f0-9-]{36}$/);
	expect(oversized.headers["x-request-id"]).not.toBe(
		malformed.headers["x-request-id"],
	);
});
