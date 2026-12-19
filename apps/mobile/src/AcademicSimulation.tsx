import { useState } from "react";
import { Text, View } from "react-native";
import {
	projectGrades,
	type GradeScenario,
} from "../../../packages/matching-engine/projection";
import { t } from "./Shell";
import { Action, Field } from "./ui";

const labels: Record<keyof GradeScenario, string> = {
	scale: "Maximum grade on your scale",
	current: "Current CGPA",
	completed: "Completed graded credits",
	remaining: "Remaining graded credits",
	future: "Expected average GPA on remaining credits",
	target: "Target CGPA",
};

export default function AcademicSimulation() {
	const [open, setOpen] = useState(false);
	const [values, setValues] = useState<GradeScenario>({
		scale: "",
		current: "",
		completed: "",
		remaining: "",
		future: "",
		target: "",
	});
	const [result, setResult] = useState<ReturnType<typeof projectGrades>>();
	return (
		<View style={{ gap: 10 }}>
			<Action
				tone="light"
				label={open ? "Close CGPA simulator" : "Simulate my graduation CGPA"}
				onPress={() => setOpen(!open)}
			/>
			{open && (
				<>
					<Text style={t.body}>
						Try a credit-weighted scenario on one grading scale. Exclude
						pass/fail credits. Your academic record stays private on this device
						during the calculation.
					</Text>
					{(Object.keys(labels) as (keyof GradeScenario)[]).map((key) => (
						<Field
							key={key}
							label={labels[key]}
							value={values[key]}
							maxLength={8}
							change={(value) => {
								setValues({ ...values, [key]: value });
								setResult(undefined);
							}}
						/>
					))}
					<Action
						label="Calculate projection"
						onPress={() => setResult(projectGrades(values))}
					/>
					{result && (
						<View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
							{"error" in result ? (
								<Text style={t.body}>{result.error}</Text>
							) : (
								<>
									<Text style={t.cardTitle}>
										Projected CGPA · {result.projected.toFixed(2)}
									</Text>
									<Text style={t.body}>
										Maximum possible CGPA · {result.maximum.toFixed(2)}
									</Text>
									<Text style={t.body}>
										{result.required === null
											? "This target exceeds the maximum with your remaining credits. Try a lower target or check your university’s repeat policy."
											: `Average GPA needed across remaining credits · ${result.required.toFixed(2)}`}
									</Text>
									<Text style={t.body}>
										This estimate assumes each credit counts once. Confirm
										rounding and retake rules with your university.
									</Text>
								</>
							)}
						</View>
					)}
				</>
			)}
		</View>
	);
}
