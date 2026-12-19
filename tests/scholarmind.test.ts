import express from "express";
import request from "supertest";
import { expect, it } from "vitest";
import { scholarMindRouter } from "../apps/api/src/scholarMind";

const applicant = "00000000-0000-4000-8000-000000000001";
const programme = "00000000-0000-4000-8000-000000000002";
const mentor = "00000000-0000-4000-8000-000000000003";
const fixture = {
	academic_profiles: {
		data: {
			details: {
				"Communication language": "Urdu",
				"Private note": "private-value",
			},
		},
	},
	scholarships: {
		data: [
			{
				id: programme,
				title: "Erasmus Mundus Joint Masters",
				degree: "Master",
				country: null,
				source:
					"https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters",
				requirements: "Check the degree condition.",
				checked_on: "2026-12-16",
				deadline: null,
			},
		],
	},
	mentor_directory: {
		data: [
			{
				id: mentor,
				full_name: "Fixture Mentor",
				scholarship: "Fixture award",
				traits: { language: ["Urdu"] },
				capacity: 2,
				active: 1,
			},
		],
	},
	mentor_applications: { data: { status: "approved" }, count: 3 },
	mentorships: {
		count: 2,
		data: {
			status: "active",
			goal: "Review my shortlist",
			weeks: 4,
			end_at: "2099-01-01T00:00:00Z",
		},
	},
	mentorship_tasks: {
		data: [
			{ done: true, title: "First task", due: null },
			{ done: false, title: "Prepare questions", due: "2020-01-01" },
		],
	},
	student_verifications: { count: 4, data: { status: "approved" } },
	ai_sessions: { error: null },
	reports: { count: 1 },
};
function setup(
	role: string,
	verified = true,
	unavailable?: string,
	overrides: Record<string, unknown> = {},
) {
	const calls: string[][] = [];
	const history: unknown[] = [];
	const app = express();
	function query(table: string) {
		const result =
			unavailable === table
				? { error: { message: "private server error" } }
				: (overrides[table] ?? fixture[table as keyof typeof fixture]);
		const builder = Object.assign(Promise.resolve(result), {
			insert: (data: unknown) => {
				history.push(data);
				return builder;
			},
			select: () => builder,
			eq: (key: string, value: string | boolean) => {
				calls.push([table, key, String(value)]);
				return builder;
			},
			gt: () => builder,
			order: () => builder,
			limit: () => builder,
			abortSignal: () => builder,
			maybeSingle: async () => result,
		});
		return builder;
	}
	app.use(
		express.json(),
		(_req, res, next) => {
			res.locals = {
				db: { from: query, rpc: query },
				profile: { id: applicant, role },
				verifiedEmail: verified ? "fixture@example.invalid" : undefined,
			};
			next();
		},
		scholarMindRouter(),
	);
	return { app, calls, history };
}

it.each(["student", "mentor"])(
	"blocks pending %s workflows before reading data and fails closed on review errors",
	async (role) => {
		const table =
			role === "student" ? "student_verifications" : "mentor_applications";
		const intent = role === "student" ? "student-plan" : "mentor-workload";
		const pending = setup(role, true, undefined, {
			[table]: { data: { status: "submitted" } },
		});
		await request(pending.app).post("/").send({ intent }).expect(403);
		expect(pending.calls).toEqual([[table, "user_id", applicant]]);
		expect(pending.history).toEqual([]);
		await request(setup(role, true, table).app)
			.post("/")
			.send({ intent })
			.expect(503);
	},
);

it("builds a case agenda from assigned work and saves metadata alone", async () => {
	const { app, calls, history } = setup("mentor");
	const { body } = await request(app)
		.post("/")
		.send({ intent: "mentor-session", mentorshipId: programme })
		.expect(200);
	expect(calls).toContainEqual(["mentorships", "id", programme]);
	expect(calls).toContainEqual(["mentorships", "mentor_id", applicant]);
	expect(calls).toContainEqual([
		"mentorship_tasks",
		"mentorships.mentor_id",
		applicant,
	]);
	expect(calls).toContainEqual([
		"mentorship_tasks",
		"mentorships.status",
		"active",
	]);
	expect(JSON.stringify(body.cards)).toContain("1 of 2 complete · 1 overdue");
	expect(JSON.stringify(body.cards)).toContain("Prepare questions");
	expect(body.historySaved).toBe(true);
	expect(history).toEqual([
		{
			owner_id: applicant,
			agent: "Copilot",
			question: "mentor-session",
			response: {
				kind: "workspace",
				intent: "mentor-session",
				runId: body.id,
				steps: body.steps,
			},
		},
	]);
});

it.each(["completed", "expired", "active"])(
	"restricts ended cases to the student's own work (%s)",
	async (status) => {
		const overrides = {
			mentorships: {
				data: {
					...fixture.mentorships.data,
					status,
					end_at: "2020-01-01T00:00:00Z",
				},
			},
		};
		const mentorCase = setup("mentor", true, undefined, overrides);
		const studentCase = setup("student", true, undefined, overrides);
		const denied = await request(mentorCase.app)
			.post("/")
			.send({ intent: "mentor-session", mentorshipId: programme })
			.expect(200);
		expect(denied.body.cards).toEqual([]);
		expect(
			mentorCase.calls.some(([table]) => table === "mentorship_tasks"),
		).toBe(false);
		const allowed = await request(studentCase.app)
			.post("/")
			.send({ intent: "student-session", mentorshipId: programme })
			.expect(200);
		expect(allowed.body.summary).toContain("Mentorship ended");
		expect(studentCase.calls).toContainEqual([
			"mentorships",
			"student_id",
			applicant,
		]);
		expect(studentCase.calls).toContainEqual([
			"mentorship_tasks",
			"mentorships.student_id",
			applicant,
		]);
	},
);

it("handles another person's case, pending goals, and history outages without leaking tasks", async () => {
	const hidden = setup("student", true, undefined, {
		mentorships: { data: null },
	});
	const input = { intent: "student-session", mentorshipId: programme };
	const result = await request(hidden.app).post("/").send(input).expect(200);
	expect(result.body.cards).toEqual([]);
	expect(hidden.calls.some(([table]) => table === "mentorship_tasks")).toBe(
		false,
	);
	const pending = setup("student", true, "ai_sessions", {
		mentorships: {
			data: { ...fixture.mentorships.data, status: "pending", end_at: null },
		},
	});
	const reply = await request(pending.app).post("/").send(input).expect(200);
	expect(reply.body.historySaved).toBe(false);
	expect(reply.body.summary).toContain("4 weeks");
	expect(pending.calls.some(([table]) => table === "mentorship_tasks")).toBe(
		false,
	);
});

it("runs source-grounded eligibility and ranks actual directory records without exposing raw profile data", async () => {
	const { app, calls } = setup("student");
	const { body } = await request(app)
		.post("/")
		.send({
			intent: "student-plan",
			programmeId: programme,
			degreeStatus: "Final year",
			graduates: "No",
		})
		.expect(200);
	expect(body.cards[0].description).toMatch(/Does not meet/);
	expect(body.cards[0].source).toContain("erasmus-plus.ec.europa.eu");
	expect(body.cards[1]).toMatchObject({ title: "Fixture Mentor" });
	expect(body.cards[1].description).toContain("urdu");
	expect(body.steps).toEqual([
		{ name: "academic", status: "completed" },
		{ name: "catalogue", status: "completed" },
		{ name: "mentors", status: "completed" },
	]);
	expect(calls).toContainEqual(["academic_profiles", "user_id", applicant]);
	expect(calls).toContainEqual(["scholarships", "published", "true"]);
	expect(JSON.stringify(body)).not.toContain("private-value");
});

it("limits mentor workload to the signed-in mentor and denies role or ownership escalation", async () => {
	const { app, calls } = setup("mentor");
	await request(app).post("/").send({ intent: "student-plan" }).expect(403);
	await request(app)
		.post("/")
		.send({ intent: "mentor-workload", userId: mentor })
		.expect(400);
	expect(calls).toEqual([]);
	const { body } = await request(app)
		.post("/")
		.send({ intent: "mentor-workload" })
		.expect(200);
	expect(body.cards[0].description).toBe("2");
	expect(
		calls.filter(
			([table, column]) => table === "mentorships" && column === "mentor_id",
		),
	).toEqual([
		["mentorships", "mentor_id", applicant],
		["mentorships", "mentor_id", applicant],
	]);
});

it("uses call-specific HEC outcomes for supplied answers", async () => {
	const { app } = setup("student");
	const erasmus = fixture.scholarships.data[0];
	fixture.scholarships.data[0] = {
		...erasmus,
		title: "China Type A",
		source:
			"https://www.hec.gov.pk/english/scholarshipsgrants/lao/CGSP/Pages/default.aspx",
		deadline: "2027-01-05",
	};
	try {
		const { body } = await request(app)
			.post("/")
			.send({
				intent: "student-plan",
				programmeId: programme,
				level: "Master",
				answers: { test: "No" },
			})
			.expect(200);
		expect(body.cards[0].description).toContain("Does not meet");
		expect(body.cards[0].description).toContain("HAT");
		expect(body.cards[0].source).toContain("Eligibility-Criteria");
	} finally {
		fixture.scholarships.data[0] = erasmus;
	}
});

it("gives administrators counts and handles tool failures without fabricating records", async () => {
	const { body: counts } = await request(setup("admin").app)
		.post("/")
		.send({ intent: "verification-queue" })
		.expect(200);
	expect(
		counts.cards.map(({ description }: { description: string }) => description),
	).toEqual(["4", "3", "1"]);
	const { body } = await request(setup("student", true, "scholarships").app)
		.post("/")
		.send({ intent: "student-plan" })
		.expect(200);
	expect(body.steps).toContainEqual({
		name: "catalogue",
		status: "unavailable",
	});
	expect(
		body.cards.some((card: { programmeId?: string }) => card.programmeId),
	).toBe(false);
	expect(JSON.stringify(body)).not.toContain("private server error");
	await request(setup("admin", false).app)
		.post("/")
		.send({ intent: "verification-queue" })
		.expect(403);
});
