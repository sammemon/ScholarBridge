import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { type ControlState } from "./EntryDesign";
import { color } from "./palette";
import { t } from "./Shell";
import { Action } from "./ui";
import type { eligibilityFor } from "../../../packages/matching-engine/eligibility";

const tasks = [
	[
		"requirements",
		"Confirm the call and your dates",
		"Check the intake, closing time and application route. Set a target date before the official deadline.",
	],
	[
		"academic",
		"Prepare your academic documents",
		"Gather the transcript, degree or enrollment record and any translations or attestations listed in the call.",
	],
	[
		"tests",
		"Check tests and admission requirements",
		"Confirm accepted test dates, language scores, and whether you need a university offer before you apply.",
	],
	[
		"references",
		"Ask for references",
		"Give referees the programme name, instructions and your target date.",
	],
	[
		"statement",
		"Draft and review your application",
		"Write your statement and update your CV. Request mentor feedback before submission.",
	],
	[
		"submission",
		"Submit and save the confirmation",
		"Submit through every required portal. Keep the receipt or confirmation number and mark the application submitted.",
	],
] as const;
type Task = (typeof tasks)[number][0];
type Rule = NonNullable<ReturnType<typeof eligibilityFor>>;
const programmeSteps: Record<Rule, Partial<Record<Task, string>>> = {
	"china-type-a": {
		tests:
			"Check which USAT or HAT sitting HEC accepts. For undergraduate study, also check the CSCA requirement.",
		submission:
			"Complete the HEC and Chinese scholarship forms. Keep separate submission confirmations for each portal.",
	},
	"knowledge-corridor": {
		tests:
			"Confirm that your US PhD admission meets the HEC category and that your GRE or HAT result is valid for this call.",
	},
	erasmus: {
		requirements:
			"Pick the consortium and intake you will apply to. Record its deadline and programme-specific admission conditions.",
	},
};

export default function ApplicationChecklist({
	completed,
	busy,
	change,
	openMentors,
	rule,
}: {
	completed: string[];
	busy: boolean;
	change: (key: Task, done: boolean) => void;
	openMentors?: () => void;
	rule: Rule | null;
}) {
	return (
		<View style={{ gap: 8 }}>
			<Text accessibilityRole="header" style={t.cardTitle}>
				Application checklist
			</Text>
			<Text style={t.body}>
				{tasks.filter(([id]) => completed.includes(id)).length} of{" "}
				{tasks.length} steps complete
			</Text>
			{tasks.map(([id, title, detail]) => {
				const checked = completed.includes(id);
				return (
					<Pressable
						key={id}
						accessibilityRole="checkbox"
						accessibilityLabel={title}
						accessibilityState={{ checked, disabled: busy }}
						aria-checked={checked}
						disabled={busy}
						onPress={() => change(id, !checked)}
						style={({ hovered, pressed }: ControlState) => [
							t.chip,
							{
								flexDirection: "row",
								alignItems: "flex-start",
								gap: 10,
								padding: 12,
							},
							(hovered || pressed) && t.selected,
						]}
					>
						<Ionicons
							name={checked ? "checkmark-circle" : "ellipse-outline"}
							size={21}
							color={checked ? color.accent : color.subtle}
						/>
						<View style={{ flex: 1, gap: 3 }}>
							<Text style={t.rowTitle}>{title}</Text>
							<Text style={t.body}>
								{(rule && programmeSteps[rule][id]) || detail}
							</Text>
						</View>
					</Pressable>
				);
			})}
			{openMentors && (
				<Action
					label="Find a mentor for application feedback"
					tone="light"
					onPress={openMentors}
				/>
			)}
		</View>
	);
}
