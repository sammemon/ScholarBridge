import { useState } from "react";
import { Text } from "react-native";
import {
	assessErasmus,
	type DegreeStatus,
} from "../../../packages/matching-engine/eligibility";
import { Action, s } from "./ui";
export default function Eligibility() {
	const [open, show] = useState(false),
		[degree, choose] = useState<DegreeStatus>("Unknown"),
		[graduation, setGraduation] = useState<"Yes" | "No" | "Unknown">("Unknown");
	const assessment = assessErasmus(degree, graduation);
	return (
		<>
			<Action
				label={open ? "Close assessment" : "Check degree eligibility"}
				onPress={() => show(!open)}
			/>
			{open && (
				<>
					<Text style={s.label}>Highest relevant qualification</Text>
					{(
						[
							"Bachelor completed",
							"Final year",
							"Recognised equivalent",
							"Other",
							"Unknown",
						] as const
					).map((k) => (
						<Action
							key={k}
							label={(degree === k ? "✓ " : "") + k}
							onPress={() => choose(k)}
						/>
					))}
					{degree === "Final year" && (
						<>
							<Text style={s.body}>
								Will you graduate before the programme starts?
							</Text>
							{(["Yes", "No", "Unknown"] as const).map((k) => (
								<Action
									key={k}
									label={(graduation === k ? "✓ " : "") + k}
									onPress={() => setGraduation(k)}
								/>
							))}
						</>
					)}
					<Text style={s.brand}>{assessment.status}</Text>
					<Text style={s.body}>
						{assessment.reason} {assessment.next}
					</Text>
				</>
			)}
		</>
	);
}
