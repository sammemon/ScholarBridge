import { describe, expect, it } from "vitest";
import {
	assessChecklist,
	assessErasmus,
	chinaTypeAChecks,
	eligibilityFor,
	knowledgeCorridorChecks,
	planHecEligibility,
} from "../packages/matching-engine/eligibility";
describe("Erasmus degree requirement", () => {
	it("preserves missing information", () =>
		expect(assessErasmus("Unknown", "Unknown").status).toBe(
			"Insufficient information",
		));
	it("requires graduation before the programme begins", () =>
		expect(assessErasmus("Final year", "No").status).toMatch(/^Does not meet/));
	it("defers equivalence decisions", () =>
		expect(assessErasmus("Other", "Yes").status).toBe(
			"Requires manual verification",
		));
	it("reserves programme-specific verification", () =>
		expect(assessErasmus("Bachelor completed", "Yes").status).toBe(
			"Potentially eligible",
		));
});

describe("HEC programme self-checks", () => {
	it("pairs gaps and unknowns with distinct actions and keeps passed deadlines explicit", () => {
		const answers = {
			education: "Yes",
			admission: "No",
			test: "Unsure",
		} as const;
		const plan = planHecEligibility(
			"knowledge-corridor",
			knowledgeCorridorChecks,
			answers,
			false,
		);
		expect(plan.findings).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: "education",
					outcome: "Met",
					next: undefined,
				}),
				expect.objectContaining({
					id: "admission",
					outcome: "Gap",
					next: expect.stringContaining("apply"),
				}),
				expect.objectContaining({
					id: "test",
					outcome: "To confirm",
					next: expect.stringContaining("valid"),
				}),
			]),
		);
		expect(
			planHecEligibility(
				"knowledge-corridor",
				knowledgeCorridorChecks,
				answers,
				true,
			).next,
		).toContain("deadline has passed");
	});
	it("uses the degree-specific age, education and test requirements for Type A", () => {
		const bachelor = chinaTypeAChecks("Bachelor");
		const master = chinaTypeAChecks("Master");
		const phd = chinaTypeAChecks("PhD");
		expect(bachelor).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: "age",
					question: expect.stringContaining("younger than 25"),
				}),
				expect.objectContaining({
					id: "test",
					question: expect.stringContaining("USAT"),
				}),
				expect.objectContaining({ id: "csca" }),
			]),
		);
		expect(master.find(({ id }) => id === "education")?.question).toContain(
			"16 years",
		);
		expect(master.find(({ id }) => id === "age")?.question).toContain(
			"younger than 35",
		);
		expect(master.find(({ id }) => id === "test")?.question).toContain("HAT");
		expect(master.some(({ id }) => id === "csca")).toBe(false);
		expect(phd.find(({ id }) => id === "age")?.question).toContain(
			"younger than 40",
		);
	});

	it("shows failed requirements even when other answers are missing or unsure", () => {
		const result = assessChecklist(knowledgeCorridorChecks, {
			admission: "No",
			test: "Unsure",
			education: "Yes",
		});
		expect(result.status).toMatch(/^Does not meet/);
		expect(result.unmet.map(({ id }) => id)).toEqual(["admission"]);
		expect(result.unanswered.map(({ id }) => id)).toContain("test");
		expect(assessChecklist(knowledgeCorridorChecks, {}).status).toBe(
			"More information needed",
		);
	});

	it("reports only that checked requirements are met when every answer is affirmative", () => {
		const checks = chinaTypeAChecks("PhD");
		const answers = Object.fromEntries(
			checks.map(({ id }) => [id, "Yes" as const]),
		);
		expect(assessChecklist(checks, answers)).toEqual({
			status: "Meets the requirements checked here",
			unmet: [],
			unanswered: [],
		});
	});

	it("binds eligibility rules to the official source and exact application cycle", () => {
		const china =
			"https://www.hec.gov.pk/english/scholarshipsgrants/lao/CGSP/Pages/default.aspx";
		const corridor =
			"https://www.hec.gov.pk/english/scholarshipsgrants/us-pakcorridor/pages/default.aspx";
		expect(eligibilityFor(china + "?ref=catalogue", "2027-01-05")).toBe(
			"china-type-a",
		);
		expect(eligibilityFor(corridor, "2027-03-30")).toBe("knowledge-corridor");
		expect(eligibilityFor(china, "2028-01-05")).toBeNull();
		expect(
			eligibilityFor(
				china.replace("www.hec.gov.pk", "hec.example.invalid"),
				"2027-01-05",
			),
		).toBeNull();
		expect(
			eligibilityFor(
				"https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters",
				null,
			),
		).toBe("erasmus");
	});
});
