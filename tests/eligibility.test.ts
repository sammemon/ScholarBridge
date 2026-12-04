import { describe, expect, it } from "vitest";
import { assessErasmus } from "../packages/matching-engine/eligibility";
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
