import { expect, it } from "vitest";
import { academicReadiness } from "../apps/mobile/src/academicReadiness";

it("counts recorded core details and reports missing and uncertain answers", () => {
	const result = academicReadiness({
		University: "Fixture university",
		"Academic field": "Engineering",
		"Intended intake": " Undecided ",
		"CV readiness": "Not started",
		GPA: "3.9",
	});
	expect(result.completed).toBe(3);
	expect(result.total).toBe(10);
	expect(result.percent).toBe(30);
	expect(result.sections[1].missing).toContain("Intended intake");
});
