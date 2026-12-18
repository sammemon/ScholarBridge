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
function setup(
	role: string,
	reply = guidance,
	provider = "openai-compatible",
	verifiedEmail = "pilot@example.invalid",
	reviewStatus = "approved",
) {
	const insert = vi.fn(() => ({
		select: () => ({
			single: async () => ({ data: { id: "draft" }, error: null }),
		}),
	}));
	const verification = {
		order: () => verification,
		limit: () => verification,
		maybeSingle: async () => ({ data: { status: reviewStatus } }),
	};
	const db = {
		from(name: string) {
			if (name === "scholarships")
				return {
					select: () => ({
						eq: () => ({ limit: async () => ({ data: [source] }) }),
					}),
				};
			if (name === "student_verifications" || name === "mentor_applications")
				return { select: () => ({ eq: () => verification }) };
			return { insert };
		},
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(
			async () =>
				new Response(
					JSON.stringify(
						provider === "gemini"
							? {
									candidates: [
										{
											content: {
												parts: [
													{ thought: true, text: "Internal reasoning" },
													{ text: JSON.stringify(reply).slice(0, 18) },
													{ text: JSON.stringify(reply).slice(18) },
												],
											},
										},
									],
								}
							: {
									choices: [{ message: { content: JSON.stringify(reply) } }],
								},
					),
				),
		),
	);
	const app = express();
	app.use(
		express.json(),
		(_req, res, next) => {
			res.locals = { profile: { id: "fixture", role }, db, verifiedEmail };
			next();
		},
		assistant({
			AI_PROVIDER: provider,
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
it.each(["openai", "openai-compatible", "anthropic"])(
	"checks email and student or mentor approval before contacting %s",
	async (provider) => {
		for (const [role, email, status] of [
			["student", "student@example.invalid", "submitted"],
			["mentor", "mentor@example.invalid", "suspended"],
			["student", "", "approved"],
		]) {
			const { app, insert } = setup(role, guidance, provider, email, status);
			const options = await request(app).get("/options").expect(200);
			expect(options.body.mode).toBe("unavailable");
			await request(app)
				.post("/")
				.send({ question: "Help", consent: true })
				.expect(403);
			expect(fetch).not.toHaveBeenCalled();
			expect(insert).not.toHaveBeenCalled();
		}
	},
);
it("denies unapproved students and keeps private data out of Gemini requests", async () => {
	const denied = setup(
		"student",
		guidance,
		"gemini",
		"student@example.invalid",
		"submitted",
	);
	const permission = { consent: true, adultInPakistan: true };
	await request(denied.app)
		.post("/")
		.send({ topic: "eligibility", ...permission })
		.expect(403);
	expect(fetch).not.toHaveBeenCalled();
	const { app, insert } = setup("student", guidance, "gemini");
	await request(app)
		.get("/options")
		.expect(200)
		.expect(({ body }) => {
			expect(body.mode).toBe("topics");
			expect(body.topics.map((topic: { id: string }) => topic.id)).toContain(
				"eligibility",
			);
		});
	await request(app)
		.post("/")
		.send({ topic: "eligibility", question: "Private input", ...permission })
		.expect(400);
	await request(app)
		.post("/")
		.send({ topic: "eligibility", useAcademicProfile: true, ...permission })
		.expect(400);
	await request(app)
		.post("/")
		.send({ topic: "letter-review", ...permission })
		.expect(400);
	await request(app)
		.post("/")
		.send({ topic: "eligibility", consent: true })
		.expect(400);
	expect(fetch).not.toHaveBeenCalled();
	const { body } = await request(app)
		.post("/")
		.send({ topic: "eligibility", ...permission })
		.expect(200);
	expect(body.tasks).toEqual(guidance.tasks);
	const [url, config] = vi.mocked(fetch).mock.calls[0];
	expect(url).toBe(
		"https://generativelanguage.googleapis.com/v1beta/models/fixture:generateContent",
	);
	const sent = JSON.parse(String(config?.body));
	expect(sent.generationConfig.responseJsonSchema.type).toBe("object");
	expect(JSON.parse(sent.contents[0].parts[0].text)).toEqual({
		question: expect.stringContaining("comparing"),
		sources: [source],
	});
	expect(insert).toHaveBeenCalledWith(
		expect.objectContaining({
			question: "Check scholarship requirements",
			agent: "Navigator",
		}),
	);
});
it("keeps Gemini Copilot read-only for the assigned mentor role", async () => {
	const payload = {
		topic: "letter-review",
		consent: true,
		adultInPakistan: true,
	};
	const suspended = setup(
		"mentor",
		guidance,
		"gemini",
		"mentor@example.invalid",
		"suspended",
	);
	await request(suspended.app).post("/").send(payload).expect(403);
	expect(fetch).not.toHaveBeenCalled();
	const { app, insert } = setup("mentor", guidance, "gemini");
	const { body } = await request(app).post("/").send(payload).expect(200);
	expect(body.tasks).toEqual([]);
	expect(insert).toHaveBeenCalledWith(
		expect.objectContaining({ agent: "Copilot" }),
	);
});
