export type DegreeStatus =
	| "Unknown"
	| "Bachelor completed"
	| "Final year"
	| "Recognised equivalent"
	| "Other";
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
