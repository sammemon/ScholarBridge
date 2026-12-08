import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Card, Heading, IconTile, t } from "./Shell";
import { Action, Field } from "./ui";

export type OnboardingRole = "student" | "mentor";
export type Answers = Record<string, string>;
type Question = {
	label: string;
	options?: string[];
	optional?: boolean;
	help?: string;
};
type Stage = { title: string; summary: string; questions: Question[] };
const education: Stage = {
	title: "Education background",
	summary: "Tell us about your current or most recent studies.",
	questions: [
		{
			label: "Graduation status",
			options: ["Currently enrolled", "Graduated", "On a break"],
		},
		{
			label: "University",
			help: "Name your current university or the one you last attended.",
		},
		{
			label: "Education level",
			options: ["Undergraduate", "Master’s", "Doctorate", "Other"],
		},
		{
			label: "Highest qualification",
			help: "Enter your highest completed qualification, or No qualification yet.",
		},
		{ label: "Degree program" },
		{ label: "Academic field" },
		{
			label: "GPA",
			help: "Use the grade reported by your university, or Pending if you do not have a result yet.",
		},
		{
			label: "GPA scale",
			help: "Examples include 4.0, 100%, and letter grades. Enter Pending if applicable.",
		},
	],
};
const studentStages: Stage[] = [
	education,
	{
		title: "Scholarship goals",
		summary:
			"These answers help ScholarBridge tailor preparation and mentor recommendations.",
		questions: [
			{
				label: "Target scholarships",
				help: "Examples include Erasmus Mundus and DAAD. Enter Undecided if you are still exploring.",
			},
			{
				label: "Previous scholarship applications",
				options: ["Never applied", "Applied before", "Currently applying"],
			},
			{
				label: "Previous application outcome",
				optional: true,
				help: "Include an outcome or lesson you want help with. Leave personal identifiers out.",
			},
			{
				label: "Target degree",
				options: ["Bachelor’s", "Master’s", "Doctorate", "Undecided"],
			},
			{
				label: "Destination countries",
				help: "Separate countries with commas, or enter Open to options.",
			},
			{ label: "Intended intake", optional: true },
			{
				label: "Guidance needed",
				help: "Examples include eligibility, application planning, and interview practice.",
			},
		],
	},
];
const mentorStages: Stage[] = [
	education,
	{
		title: "Scholarship and mentoring experience",
		summary:
			"Tell us about the award you received and how you can support applicants.",
		questions: [
			{ label: "Scholarship received" },
			{ label: "Award year" },
			{ label: "Host university" },
			{ label: "Host country" },
			{ label: "Country of residence" },
			{
				label: "Scholarship status",
				options: [
					"Currently studying on scholarship",
					"Completed scholarship",
					"Awarded, not yet started",
				],
			},
			{
				label: "Current work or activities",
				help: "Summarize your current study, research, job, or volunteering. Do not include employer contact details.",
			},
			{
				label: "Mentorship topics",
				help: "Which parts of the application can you help students with?",
			},
			{
				label: "Professional biography",
				help: "This summary may be visible to students after approval. Leave out private contact details.",
			},
		],
	},
];

export default function OnboardingForm({
	role,
	preview = false,
	initial,
	evidenceName,
	pick,
	submit,
	busy = false,
	error,
}: {
	role: OnboardingRole;
	preview?: boolean;
	initial?: Answers;
	evidenceName?: string;
	pick?: () => void;
	submit?: (answers: Answers) => void;
	busy?: boolean;
	error?: string;
}) {
	const [stage, setStage] = useState(0);
	const [answers, setAnswers] = useState<Answers>(initial ?? {});
	const [feedback, setFeedback] = useState("");
	const steps = role === "student" ? studentStages : mentorStages;
	const section = steps[stage];
	const proof =
		role === "student"
			? "enrolment letter, student ID, or graduation document"
			: "scholarship award letter, plus relevant proof of current study or work if available";
	function change(label: string, value: string) {
		setAnswers((previous) => ({ ...previous, [label]: value }));
		setFeedback("");
	}
	function advance() {
		if (section) {
			const missing = section.questions.find(
				(question) => !question.optional && !answers[question.label]?.trim(),
			);
			if (missing) {
				setFeedback(`Complete ${missing.label.toLowerCase()} to continue.`);
				return;
			}
			if (
				role === "mentor" &&
				stage === 1 &&
				!/^(19|20)\d{2}$/.test(answers["Award year"]?.trim() ?? "")
			) {
				setFeedback("Enter the award year as four digits.");
				return;
			}
			setStage(stage + 1);
			setFeedback("");
		} else if (!preview) {
			if (!evidenceName) {
				setFeedback("Choose a verification document before submitting.");
				return;
			}
			submit?.(
				Object.fromEntries(
					Object.entries(answers).map(([label, value]) => [
						label,
						value.trim(),
					]),
				),
			);
		}
	}
	return (
		<>
			<Heading
				label={`STEP ${stage + 1} OF ${steps.length + 1} · ${role.toUpperCase()}`}
				title={section?.title ?? "Verification evidence"}
				summary={
					section?.summary ??
					"A reviewer checks that the evidence matches the information you entered."
				}
			/>
			<Card>
				{section ? (
					section.questions.map((question) => {
						const label =
							question.label + (question.optional ? " (optional)" : "");
						return (
							<View key={question.label} style={{ gap: 5 }}>
								{question.options ? (
									<>
										<Text style={t.rowTitle}>{label}</Text>
										<View style={t.row}>
											{question.options.map((option) => (
												<Pressable
													key={option}
													accessibilityRole="button"
													accessibilityState={{
														selected: answers[question.label] === option,
													}}
													onPress={() => change(question.label, option)}
													style={[
														t.chip,
														answers[question.label] === option && t.selected,
													]}
												>
													<Text style={t.tabLabel}>{option}</Text>
												</Pressable>
											))}
										</View>
									</>
								) : (
									<Field
										label={label}
										value={answers[question.label] ?? ""}
										change={(value) => change(question.label, value)}
									/>
								)}
								{question.help && <Text style={t.body}>{question.help}</Text>}
							</View>
						);
					})
				) : (
					<>
						<IconTile icon="shield-checkmark-outline" />
						<Text style={t.cardTitle}>
							{role === "student"
								? "Student or alumni status"
								: "Scholarship award and current activities"}
						</Text>
						<Text style={t.body}>
							Upload a {proof}. You can combine supporting pages into one PDF.
							Cover unrelated information before sharing.
						</Text>
						<Text style={t.body}>
							An email confirmation shows you control your email address. It
							does not verify university attendance or a scholarship award.
							Evidence goes to authorized reviewers only.
						</Text>
						{preview ? (
							<Text style={t.body}>
								Form preview only. No account or document is saved from this
								build.
							</Text>
						) : (
							<Action
								tone="light"
								label={
									evidenceName
										? `Change document · ${evidenceName}`
										: "Choose PDF, JPG or PNG"
								}
								onPress={() => {
									setFeedback("");
									pick?.();
								}}
								disabled={busy}
							/>
						)}
					</>
				)}
				{!!(feedback || error) && (
					<Text accessibilityLiveRegion="polite" style={t.body}>
						{feedback || error}
					</Text>
				)}
				{(section || !preview) && (
					<Action
						label={
							section ? "Continue" : busy ? "Submitting…" : "Submit for review"
						}
						onPress={advance}
						disabled={busy}
					/>
				)}
				{stage > 0 && (
					<Action
						tone="light"
						label="Previous step"
						disabled={busy}
						onPress={() => {
							setStage(stage - 1);
							setFeedback("");
						}}
					/>
				)}
			</Card>
		</>
	);
}
