import { expect, it, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";
import { assistant } from "../apps/api/src/assistant";
const source = {
	id: "11111111-1111-4111-8111-111111111111",
	title: "Programme",
	requirements: "Test requirement",
	source: "https://example.org",
	checked_on: "2026-12-05",
};
const guidance = {
	guidance: "Check the programme page.",
	uncertainty: "Deadline unknown",
	sourceIds: [source.id],
	tasks: ["Review the requirements"],
};
afterEach(() => vi.unstubAllGlobals());
function setup(role: string, reply = guidance) {
	const insert = vi.fn(() => ({
		select: () => ({
			single: async () => ({ data: { id: "draft" }, error: null }),
		}),
	}));
	const db = {
		from: (name: string) =>
			name === "scholarships"
				? {
						select: () => ({
							eq: () => ({ limit: async () => ({ data: [source] }) }),
						}),
					}
				: { insert },
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						choices: [{ message: { content: JSON.stringify(reply) } }],
					}),
				),
		),
	);
	const app = express();
	app.use(
		express.json(),
		(_req, res, next) => {
			res.locals = { profile: { id: "fixture", role }, db };
			next();
		},
		assistant({
			AI_PROVIDER: "openai-compatible",
			AI_MODEL: "fixture",
			AI_API_KEY: "test-only",
		}),
	);
	return { app, insert };
}
it("requires consent before contacting the provider", async () => {
	const { app } = setup("student");
	await request(app).post("/").send({ question: "Help" }).expect(400);
	expect(fetch).not.toHaveBeenCalled();
});
it("rejects invented citations before saving", async () => {
	const { app, insert } = setup("student", {
		...guidance,
		sourceIds: ["22222222-2222-4222-8222-222222222222"],
	});
	await request(app)
		.post("/")
		.send({ question: "Help", consent: true })
		.expect(502);
	expect(insert).not.toHaveBeenCalled();
});
it("returns a read-only mentor draft", async () => {
	const { app } = setup("mentor");
	const { body } = await request(app)
		.post("/")
		.send({ question: "Help", consent: true })
		.expect(200);
	expect(body.tasks).toEqual([]);
	expect(body.sources[0].id).toBe(source.id);
});
