export type GradeScenario = {
	scale: string;
	current: string;
	completed: string;
	remaining: string;
	future: string;
	target: string;
};

export function projectGrades(input: GradeScenario) {
	const grade = (value: string) =>
		/^(?:\d{1,3}(?:\.\d{1,4})?|\.\d{1,4})$/.test(value.trim())
			? Number(value)
			: Number.NaN;
	const scale = grade(input.scale);
	const completed = grade(input.completed);
	const remaining = grade(input.remaining);
	const current = grade(input.current);
	const future = grade(input.future);
	const target = grade(input.target);
	if (!(scale > 0 && scale <= 100))
		return { error: "Enter a positive grading scale up to 100." };
	if (!(completed > 0 && remaining > 0))
		return { error: "Enter positive completed and remaining graded credits." };
	if (![current, future, target].every((value) => value >= 0 && value <= scale))
		return { error: `Enter all three grades between 0 and ${scale}.` };
	const total = completed + remaining;
	const points = current * completed;
	const required = (target * total - points) / remaining;
	const reachable = required <= scale + 1e-9;
	return {
		projected: (points + future * remaining) / total,
		maximum: (points + scale * remaining) / total,
		required: reachable
			? Math.max(0, Math.ceil((required - 1e-9) * 100) / 100)
			: null,
	};
}
