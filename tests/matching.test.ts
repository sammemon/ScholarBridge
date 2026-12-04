import { expect, it } from "vitest";
import { rank, type Candidate } from "../packages/matching-engine";
const mentor: Candidate = {
	id: "b",
	status: "approved",
	accepting: true,
	capacity: 1,
	active: 0,
	traits: { scholarship: ["DAAD"], language: ["Urdu"] },
};
it("explains normalized overlap with fixed denominator and missing factors", () => {
	const [m] = rank({ scholarship: ["daad", "Other"], language: ["URDU"] }, [
		mentor,
	]);
	expect(m.score).toBe(17.5);
	expect(m.breakdown.find((f) => f.factor === "country")?.missing).toBe(true);
});
it("requires verification, available capacity and open requests", () => {
	expect(
		rank({}, [
			{ ...mentor, status: "submitted" },
			{ ...mentor, active: 1 },
			{ ...mentor, accepting: false },
		]),
	).toEqual([]);
});
it("orders ties deterministically", () => {
	expect(rank({}, [mentor, { ...mentor, id: "a" }]).map((m) => m.id)).toEqual([
		"a",
		"b",
	]);
});
