const required = [
	[
		"Education",
		["University", "Degree program", "Academic field", "Graduation status"],
	],
	[
		"Study goals",
		["Target degree", "Destination countries", "Intended intake"],
	],
	["Preparation", ["English proficiency", "CV readiness", "SOP readiness"]],
] as const;

export function academicReadiness(details: Record<string, string>) {
	const documented = (key: string) => {
		const answer = details[key]?.trim();
		return (
			!!answer && !/^(unknown|unsure|pending|undecided|not sure)$/i.test(answer)
		);
	};
	const sections = required.map(([label, keys]) => ({
		label,
		documented: keys.filter(documented).length,
		total: keys.length,
		missing: keys.filter((key) => !documented(key)),
	}));
	const completed = sections.reduce(
		(total, section) => total + section.documented,
		0,
	);
	const total = sections.reduce((sum, section) => sum + section.total, 0);
	return {
		sections,
		completed,
		total,
		percent: Math.round((completed / total) * 100),
	};
}
