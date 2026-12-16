import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import {
	assessChecklist,
	assessErasmus,
	type Answer,
	chinaTypeAChecks,
	type DegreeStatus,
	type eligibilityFor,
	knowledgeCorridorChecks,
	type ProgrammeLevel,
} from "../../../packages/matching-engine/eligibility";
import type { ControlState } from "./EntryDesign";
import { t } from "./Shell";
import { Action, s } from "./ui";

type Rule = NonNullable<ReturnType<typeof eligibilityFor>>;

export default function Eligibility({ rule }: { rule: Rule }) {
	return rule === "erasmus" ? (
		<ErasmusEligibility />
	) : (
		<HecEligibility key={rule} china={rule === "china-type-a"} />
	);
}

function ErasmusEligibility() {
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

const levels = ["Bachelor", "Master", "PhD"] as const;
const choices = ["Yes", "No", "Unsure"] as const;

function HecEligibility({ china }: { china: boolean }) {
	const [open, setOpen] = useState(false);
	const [level, setLevel] = useState<ProgrammeLevel>();
	const [answers, setAnswers] = useState<Partial<Record<string, Answer>>>({});
	const [error, setError] = useState("");
	const checks = china
		? level
			? chinaTypeAChecks(level)
			: []
		: knowledgeCorridorChecks;
	const { status, unmet, unanswered } = assessChecklist(checks, answers);
	const source = china
		? "https://www.hec.gov.pk/english/scholarshipsgrants/lao/CGSP/Pages/Eligibility-Criteria.aspx"
		: "https://www.hec.gov.pk/english/scholarshipsgrants/US-Pakcorridor/Pages/FAQ.aspx";
	return (
		<>
			<Action
				label={open ? "Close eligibility check" : "Check my eligibility"}
				tone="light"
				onPress={() => setOpen(!open)}
			/>
			{open && (
				<View style={{ gap: 13 }}>
					<Text style={t.body}>
						Check your answers against selected requirements for{" "}
						{china ? "the 2027–28 Type A call" : "the Fall 2027 PhD call"}. Your
						answers stay in this screen.
					</Text>
					{china && (
						<Options
							question="Which degree are you applying for?"
							options={levels}
							selected={level}
							onChange={(value) => {
								if (level === value) return;
								setLevel(value);
								setAnswers({});
							}}
						/>
					)}
					{checks.map((check) => (
						<Options
							key={check.id}
							question={check.question}
							options={choices}
							selected={answers[check.id]}
							onChange={(answer) =>
								setAnswers((previous) => ({ ...previous, [check.id]: answer }))
							}
						/>
					))}
					{checks.length > 0 && (
						<View style={{ gap: 5 }} accessibilityLiveRegion="polite">
							<Text accessibilityRole="header" style={s.brand}>
								{status}
							</Text>
							{unmet.map(({ id, requirement }) => (
								<Text key={id} style={t.body}>
									{requirement}
								</Text>
							))}
							{unanswered.length > 0 && (
								<Text style={t.body}>
									Still to check {unanswered.length} of {checks.length}{" "}
									requirements.
								</Text>
							)}
							<Text style={t.body}>
								Review the full official criteria before applying. HEC and the
								university make the eligibility decision.
							</Text>
						</View>
					)}
					<Action
						label="Read official eligibility criteria"
						tone="light"
						onPress={() => {
							setError("");
							void Linking.openURL(source).catch(() =>
								setError("The official HEC page couldn’t open."),
							);
						}}
					/>
					{!!error && (
						<Text style={t.body} accessibilityLiveRegion="polite">
							{error}
						</Text>
					)}
				</View>
			)}
		</>
	);
}

function Options<T extends string>({
	question,
	options,
	selected,
	onChange,
}: {
	question: string;
	options: readonly T[];
	selected: T | undefined;
	onChange: (value: T) => void;
}) {
	return (
		<View style={{ gap: 4 }}>
			<Text style={s.label}>{question}</Text>
			<View
				accessibilityRole="radiogroup"
				accessibilityLabel={question}
				style={t.row}
			>
				{options.map((option) => (
					<Pressable
						key={option}
						accessibilityRole="radio"
						accessibilityState={{ checked: option === selected }}
						aria-checked={option === selected}
						onPress={() => onChange(option)}
						style={({ pressed, hovered, focused }: ControlState) => [
							t.chip,
							(pressed || hovered || focused || option === selected) &&
								t.selected,
						]}
					>
						<Text style={option === selected ? t.rowTitle : t.body}>
							{option}
						</Text>
					</Pressable>
				))}
			</View>
		</View>
	);
}
