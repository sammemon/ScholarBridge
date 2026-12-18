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
	mentorships: { count: 2 },
	student_verifications: { count: 4 },
	reports: { count: 1 },
};
function setup(role: string, verified = true, unavailable?: string) {
	const calls: string[][] = [];
	const app = express();
	function query(table: string) {
		const result =
			unavailable === table
				? { error: { message: "private server error" } }
				: fixture[table as keyof typeof fixture];
		const builder = {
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
			then: (resolve: (value: unknown) => unknown) =>
				Promise.resolve(result).then(resolve),
		};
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
	return { app, calls };
}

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
