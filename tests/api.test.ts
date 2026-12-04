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
it("reports unavailable authentication without credentials", async () => {
	await request(createApp({}))
		.get("/v1/me")
		.set("Authorization", "Bearer example")
		.expect(503);
});
