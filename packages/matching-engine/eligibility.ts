export type DegreeStatus =
	| "Unknown"
	| "Bachelor completed"
	| "Final year"
	| "Recognised equivalent"
	| "Other";

export type Answer = "Yes" | "No" | "Unsure";
export type EligibilityCheck = {
	id: string;
	question: string;
	requirement: string;
};
export type ProgrammeLevel = "Bachelor" | "Master" | "PhD";

const chinaRequirements = {
	Bachelor: {
		age: 25,
		education: "12 years of education (Intermediate, A levels or equivalent)",
		test: "USAT",
	},
	Master: {
		age: 35,
		education: "a bachelor's degree representing 16 years of education",
		test: "HAT",
	},
	PhD: {
		age: 40,
		education: "a completed master's, MS or MPhil degree",
		test: "HAT",
	},
} as const;

export function chinaTypeAChecks(level: ProgrammeLevel): EligibilityCheck[] {
	const { age, education, test } = chinaRequirements[level];
	return [
		{
			id: "nationality",
			question: "Are you a Pakistani or AJK national without dual nationality?",
			requirement:
				"HEC restricts this call to Pakistani or AJK nationals and excludes dual nationals.",
		},
		{
			id: "education",
			question: `Will you have completed ${education} by the application deadline?`,
			requirement: `This level requires ${education} by the deadline.`,
		},
		{
			id: "age",
			question: `Will you be younger than ${age} when you apply?`,
			requirement: `HEC requires applicants at this level to be under ${age} when they apply.`,
		},
		{
			id: "test",
			question: `Do you have an accepted ${test} result of at least 50 out of 100 for this call?`,
			requirement: `HEC requires at least 50 out of 100 on an accepted ${test} result for this call.`,
		},
		{
			id: "other-award",
			question: "Are you currently free of other scholarships?",
			requirement: "Applicants may not be receiving another scholarship.",
		},
		...(level === "Bachelor"
			? [
					{
						id: "csca",
						question:
							"Can you meet the CSCA requirement for undergraduate admission?",
						requirement:
							"Undergraduate applicants must take the China Scholastic Competency Assessment (CSCA).",
					},
				]
			: []),
	];
}

export const knowledgeCorridorChecks: EligibilityCheck[] = [
	{
		id: "nationality",
		question: "Are you a Pakistani or AJK national?",
		requirement: "HEC requires Pakistani or AJK nationality.",
	},
	{
		id: "education",
		question: "Have you completed at least 16 years of formal education?",
		requirement:
			"The call requires a four-year bachelor's degree or equivalent formal education.",
	},
	{
		id: "division",
		question:
			"Have you received at most one second division or equivalent in your academic career?",
		requirement: "HEC permits at most one second division or equivalent.",
	},
	{
		id: "age",
		question:
			"Do you meet the age limit on the closing date (35 for most applicants, 40 for eligible employment categories)?",
		requirement:
			"Confirm the closing-date age limit and eligible employment categories in the HEC call.",
	},
	{
		id: "admission",
		question:
			"Have you secured PhD admission at a US university eligible for this call?",
		requirement:
			"The current categories require admission at an eligible US university. Check the official ranking and category rules.",
	},
	{
		id: "test",
		question:
			"Do you have a valid GRE General score of at least 300 or an HEC HAT score of at least 60%?",
		requirement:
			"HEC specifies a valid GRE General score of at least 300 or an HEC HAT score of at least 60%.",
	},
	{
		id: "prior-phd",
		question: "Are you applying for your first PhD?",
		requirement: "Applicants who already hold a PhD are ineligible.",
	},
	{
		id: "other-award",
		question: "Are you currently free of other scholarships?",
		requirement: "Applicants may not be receiving another scholarship.",
	},
];

export function assessChecklist(
	checks: readonly EligibilityCheck[],
	answers: Partial<Record<string, Answer>>,
) {
	const unmet = checks.filter(({ id }) => answers[id] === "No");
	const unanswered = checks.filter(
		({ id }) => !answers[id] || answers[id] === "Unsure",
	);
	const status = unmet.length
		? "Does not meet one or more checked requirements"
		: unanswered.length || !checks.length
			? "More information needed"
			: "Meets the requirements checked here";
	return { status, unmet, unanswered };
}

export function eligibilityFor(source: string, deadline: string | null) {
	let url: URL;
	try {
		url = new URL(source);
	} catch {
		return null;
	}
	if (url.protocol !== "https:" || url.username || url.password) return null;
	const path = url.pathname.toLowerCase().replace(/\/+$/, "");
	if (
		url.hostname === "erasmus-plus.ec.europa.eu" &&
		path.endsWith("/erasmus-mundus-joint-masters")
	)
		return "erasmus";
	if (url.hostname !== "www.hec.gov.pk" && url.hostname !== "hec.gov.pk")
		return null;
	if (
		path === "/english/scholarshipsgrants/lao/cgsp/pages/default.aspx" &&
		deadline === "2027-01-05"
	)
		return "china-type-a";
	if (
		path === "/english/scholarshipsgrants/us-pakcorridor/pages/default.aspx" &&
		deadline === "2027-03-30"
	)
		return "knowledge-corridor";
	return null;
}
export function assessErasmus(
	degree: DegreeStatus,
	graduates: "Yes" | "No" | "Unknown",
) {
	const next =
		"Check the chosen consortium’s admissions page for programme-specific requirements.";
	if (degree === "Unknown")
		return {
			status: "Insufficient information",
			reason: "Your bachelor-level qualification is unknown.",
			next,
		};
	if (degree === "Other")
		return {
			status: "Requires manual verification",
			reason:
				"Ask the admissions office to confirm whether your qualification is recognised as equivalent.",
			next,
		};
	if (degree === "Final year" && graduates === "No")
		return {
			status: "Does not meet one or more known requirements",
			reason:
				"Final-year applicants must graduate before the programme starts.",
			next,
		};
	if (degree === "Final year" && graduates === "Unknown")
		return {
			status: "Insufficient information",
			reason: "Confirm whether you will graduate before the programme begins.",
			next,
		};
	return {
		status: "Potentially eligible",
		reason:
			"Your reported education meets the programme-family degree condition. Consortium-specific criteria remain unverified.",
		next,
	};
}
