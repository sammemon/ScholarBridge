import { expect, it } from "vitest";
import { projectGrades } from "../packages/matching-engine/projection";

const scenario = {
	scale: "4",
	current: "3",
	completed: "90",
	remaining: "30",
	future: "4",
	target: "3.2",
};

it("weights credits and distinguishes an unreachable goal from a secured one", () => {
	expect(projectGrades(scenario)).toEqual({
		projected: 3.25,
		maximum: 3.25,
		required: 3.8,
	});
	expect(projectGrades({ ...scenario, target: "3.26" }).required).toBeNull();
	expect(projectGrades({ ...scenario, target: "2" }).required).toBe(0);
	expect(
		projectGrades({ ...scenario, remaining: "33", target: "3.1" }).required,
	).toBe(3.38);
});
it("rejects invalid inputs and missing credit hours instead of guessing", () => {
	for (const changes of [
		{ remaining: "" },
		{ completed: "0" },
		{ future: "4.1" },
		{ target: "-1" },
		{ current: " " },
		{ scale: "NaN" },
	])
		expect(projectGrades({ ...scenario, ...changes }).error).toBeTruthy();
});
