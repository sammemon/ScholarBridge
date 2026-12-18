export const weights = {
	scholarship: 25,
	field: 20,
	country: 15,
	degree: 10,
	assistance: 15,
	availability: 10,
	language: 5,
};
export type Factor = keyof typeof weights;
export type Traits = Partial<Record<Factor, string[]>>;
export type Candidate = {
	id: string;
	status: string;
	accepting: boolean;
	capacity: number;
	active: number;
	traits: Traits;
};
const factors = Object.keys(weights) as Factor[];
export function readTraits(value: unknown): Traits {
	const traits: Traits = {};
	if (!value || typeof value !== "object" || Array.isArray(value))
		return traits;
	for (const factor of factors) {
		const entries = (value as Record<string, unknown>)[factor];
		if (Array.isArray(entries))
			traits[factor] = entries.filter(
				(item): item is string => typeof item === "string" && !!item.trim(),
			);
	}
	return traits;
}
function normalized(values: string[] = []) {
	return new Set(values.map((x) => x.trim().toLowerCase()).filter(Boolean));
}
export function rank(
	request: Traits,
	candidates: Candidate[],
	config = weights,
) {
	if (
		factors.some((f) => !Number.isFinite(config[f]) || config[f] < 0) ||
		Math.abs(factors.reduce((n, f) => n + config[f], 0) - 100) > 1e-6
	)
		throw new Error("Weights must sum to 100.");
	return candidates
		.filter(
			(c) => c.status === "approved" && c.accepting && c.capacity > c.active,
		)
		.map((c) => {
			const offeredTraits = readTraits(c.traits);
			const breakdown = factors.map((factor) => {
				const wanted = normalized(request[factor]),
					offered = normalized(offeredTraits[factor]);
				const matches = [...wanted].filter((v) => offered.has(v));
				const missing = !wanted.size || !offered.size;
				return {
					factor,
					weight: config[factor],
					matches,
					missing,
					points: wanted.size
						? (config[factor] * matches.length) / wanted.size
						: 0,
				};
			});
			return {
				id: c.id,
				version: "weighted-v1",
				score:
					Math.round(breakdown.reduce((v, f) => v + f.points, 0) * 100) / 100,
				breakdown,
			};
		})
		.sort(
			(a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
		);
}
