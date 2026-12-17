export function verificationCopy(status?: string) {
	switch (status) {
		case "approved":
			return {
				title: "Verified",
				detail:
					"Your application was approved. Live AI guidance is available when the service is online.",
			};
		case "submitted":
		case "under_review":
			return {
				title: "Awaiting review",
				detail:
					"A reviewer will check your evidence. Check back here for their decision or a request for more documents.",
			};
		case "additional_information":
		case "changes_requested":
			return {
				title: "New evidence requested",
				detail:
					"Open verification to read the reviewer’s note and send the updated documents.",
			};
		case "rejected":
			return {
				title: "Not verified",
				detail: "Open verification to read the reviewer’s decision.",
			};
		case "suspended":
			return {
				title: "Verification suspended",
				detail:
					"Open verification to read the status details or contact support.",
			};
		default:
			return {
				title: "Verification needed",
				detail:
					"Submit the identity and academic documents requested for your account.",
			};
	}
}
