import { useState } from "react";
import {
	Pressable,
	StyleSheet,
	Text,
	View,
	useWindowDimensions,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
	EntryFrame,
	EntryHeading,
	Reveal,
	entry,
	type ControlState,
} from "./EntryDesign";
import { color } from "./palette";
import { IconTile, t } from "./Shell";
import { Action, Field } from "./ui";
import ChoiceField from "./ChoiceField";
import {
	academicFields,
	countries,
	fundingProgrammes,
	hostUniversities,
	universities,
} from "./registrationOptions";

export type OnboardingRole = "student" | "mentor";
export type Answers = Record<string, string>;
type Question = {
	label: string;
	options?: string[];
	choices?: readonly string[];
	multiple?: boolean;
	optional?: boolean;
	help?: string;
};
type Stage = {
	label: string;
	title: string;
	summary: string;
	questions: Question[];
};
const education: Stage = {
	label: "Education",
	title: "Education background",
	summary: "Tell us about your current or most recent studies.",
	questions: [
		{
			label: "Graduation status",
			options: ["Currently enrolled", "Graduated", "On a break"],
		},
		{
			label: "University",
			choices: universities,
			help: "Name your current university or the one you last attended.",
		},
		{
			label: "Education level",
			options: ["Undergraduate", "Master’s", "Doctorate", "Other"],
		},
		{
			label: "Highest qualification",
			choices: [
				"Higher Secondary / A Levels",
				"Diploma",
				"Bachelor’s degree",
				"Master’s degree",
				"Doctorate",
				"No qualification yet",
			],
			help: "Enter your highest completed qualification, or No qualification yet.",
		},
		{
			label: "Degree program",
			choices: [
				"BS",
				"BEng",
				"BSc",
				"BA",
				"BBA",
				"MBBS",
				"BDS",
				"BE",
				"MSc",
				"MS",
				"MA",
				"MBA",
				"MPhil",
				"PhD",
			],
		},
		{ label: "Academic field", choices: academicFields },
		{
			label: "Current year or semester",
			optional: true,
			help: "If you’re enrolled, tell us which year or semester you’re in.",
		},
		{
			label: "Expected or actual graduation year",
			optional: true,
			help: "Enter the year you expect to graduate or the year you graduated.",
		},
		{
			label: "GPA",
			help: "Use the grade reported by your university, or Pending if you do not have a result yet.",
		},
		{
			label: "GPA scale",
			choices: ["4.0", "5.0", "10.0", "100%", "Letter grades", "Pending"],
			help: "Examples include 4.0, 100%, and letter grades. Enter Pending if applicable.",
		},
	],
};
const studentStages: Stage[] = [
	education,
	{
		label: "Goals",
		title: "Scholarship goals",
		summary:
			"These answers help ScholarBridge tailor preparation and mentor recommendations.",
		questions: [
			{
				label: "Target scholarships",
				choices: [...fundingProgrammes, "Undecided"],
				multiple: true,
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
				choices: countries,
				multiple: true,
				help: "Separate countries with commas, or enter Open to options.",
			},
			{
				label: "Intended intake",
				optional: true,
				help: "For example, autumn 2027.",
			},
			{
				label: "Preparation stage",
				optional: true,
				options: [
					"Researching programmes",
					"Preparing documents",
					"Ready to apply",
					"Waiting for decisions",
				],
			},
		],
	},
	{
		label: "Guidance",
		title: "Mentorship preferences",
		summary:
			"Describe what support would help and how you prefer to work with a mentor.",
		questions: [
			{
				label: "Guidance needed",
				choices: [
					"Eligibility review",
					"Shortlisting programmes",
					"Application planning",
					"CV feedback",
					"Statement of purpose",
					"References",
					"Interview practice",
					"Funding and relocation",
				],
				multiple: true,
				help: "Separate topics with commas. For example, eligibility review, application planning, interview practice.",
			},
			{
				label: "Communication language",
				choices: [
					"English",
					"Urdu",
					"Sindhi",
					"Punjabi",
					"Pashto",
					"Balochi",
					"German",
					"French",
				],
				multiple: true,
				optional: true,
				help: "List the languages you’re comfortable using with a mentor.",
			},
			{
				label: "Availability",
				choices: [
					"Weekends",
					"Weekday mornings",
					"Weekday afternoons",
					"Weekday evenings",
					"Flexible",
				],
				multiple: true,
				optional: true,
				help: "For example, weekends or weekday evenings.",
			},
			{
				label: "First mentoring goal",
				optional: true,
				help: "What would you like to accomplish in your first conversation?",
			},
		],
	},
];
const mentorStages: Stage[] = [
	education,
	{
		label: "Award",
		title: "Scholarship award",
		summary:
			"Describe the award you earned, where you studied and where you are based now.",
		questions: [
			{ label: "Scholarship received", choices: fundingProgrammes },
			{ label: "Award year" },
			{ label: "Host university", choices: hostUniversities },
			{
				label: "Host country",
				choices: countries.filter((country) => country !== "Open to options"),
			},
			{
				label: "Country of residence",
				choices: countries.filter((country) => country !== "Open to options"),
			},
			{
				label: "Scholarship status",
				options: [
					"Currently studying on scholarship",
					"Completed scholarship",
					"Awarded, not yet started",
				],
			},
		],
	},
	{
		label: "Mentoring",
		title: "Mentoring experience",
		summary:
			"Tell students what you can help them with and what experience you bring.",
		questions: [
			{
				label: "Current work or activities",
				help: "Summarize your current study, research, job, or volunteering. Do not include employer contact details.",
			},
			{
				label: "Mentorship topics",
				choices: [
					"Eligibility review",
					"Shortlisting programmes",
					"Application planning",
					"CV feedback",
					"Statement of purpose",
					"References",
					"Interview practice",
					"Funding and relocation",
				],
				multiple: true,
				help: "Which parts of the application can you help students with?",
			},
			{
				label: "Previous mentoring experience",
				optional: true,
				help: "Describe relevant peer support, advising, or volunteering.",
			},
			{
				label: "Professional biography",
				help: "Your summary may be visible after approval. Leave out private contact details.",
			},
		],
	},
];

export default function OnboardingForm({
	role,
	preview = false,
	initial,
	evidenceName,
	onStepChange,
	pick,
	submit,
	busy = false,
	error,
}: {
	role: OnboardingRole;
	preview?: boolean;
	initial?: Answers;
	evidenceName?: string;
	onStepChange?: () => void;
	pick?: () => void;
	submit?: (answers: Answers) => void;
	busy?: boolean;
	error?: string;
}) {
	const [stage, setStage] = useState(0);
	const { width } = useWindowDimensions();
	const wide = width >= 730;
	const [answers, setAnswers] = useState<Answers>(initial ?? {});
	const [feedback, setFeedback] = useState("");
	const steps = role === "student" ? studentStages : mentorStages;
	const section = steps[stage];
	const stepLabels = [...steps.map((item) => item.label), "Proof"];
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
			onStepChange?.();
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
		<EntryFrame>
			<View
				accessibilityLabel={`Step ${stage + 1} of ${stepLabels.length}`}
				style={form.progress}
			>
				{stepLabels.map((label, index) => {
					const current = stage === index,
						complete = index < stage;
					return (
						<View key={label} style={form.progressItem}>
							<View
								style={[form.segment, (current || complete) && form.segmentOn]}
							/>
							<Text style={[form.stepLabel, current && form.stepOn]}>
								{label}
							</Text>
						</View>
					);
				})}
			</View>
			<Reveal key={stage}>
				<EntryHeading
					icon={
						!section
							? "shield-checkmark-outline"
							: stage === 0
								? "school-outline"
								: role === "student"
									? "compass-outline"
									: "ribbon-outline"
					}
					label={role === "student" ? "STUDENT PROFILE" : "MENTOR PROFILE"}
					title={
						section?.title ??
						(role === "student"
							? "Verify your student status"
							: "Verify your scholarship award")
					}
					summary={
						section?.summary ??
						"Provide one private document so an authorized reviewer can confirm your details."
					}
				/>
				<View style={entry.surface}>
					{section ? (
						<View style={[form.questions, wide && form.grid]}>
							{section.questions.map((question) => {
								const label =
									question.label + (question.optional ? " (optional)" : "");
								const half =
									wide &&
									!question.options &&
									question.label !== "Professional biography" &&
									question.label !== "Current work or activities" &&
									question.label !== "Previous application outcome";
								return (
									<View
										key={question.label}
										style={[form.question, half && form.half]}
									>
										{question.options ? (
											<>
												<Text style={form.label}>{label}</Text>
												<View accessibilityRole="radiogroup" style={t.row}>
													{question.options.map((option) => {
														const selected = answers[question.label] === option;
														return (
															<Pressable
																key={option}
																accessibilityRole="radio"
																accessibilityState={{ checked: selected }}
																aria-checked={selected}
																accessibilityLabel={option}
																onPress={() => change(question.label, option)}
																style={({ pressed, hovered }: ControlState) => [
																	form.option,
																	selected && form.optionSelected,
																	(pressed || hovered) && form.touched,
																]}
															>
																<Ionicons
																	name={
																		selected
																			? "checkmark-circle"
																			: "ellipse-outline"
																	}
																	size={16}
																	color={selected ? color.accent : color.subtle}
																/>
																<Text
																	style={[
																		form.optionText,
																		selected && form.optionTextSelected,
																	]}
																>
																	{option}
																</Text>
															</Pressable>
														);
													})}
												</View>
											</>
										) : question.choices ? (
											<ChoiceField
												label={label}
												value={answers[question.label] ?? ""}
												change={(value) => change(question.label, value)}
												choices={question.choices}
												multiple={question.multiple}
											/>
										) : (
											<Field
												label={label}
												value={answers[question.label] ?? ""}
												change={(value) => change(question.label, value)}
												multiline={
													!half &&
													[
														"Professional biography",
														"Current work or activities",
														"Previous application outcome",
													].includes(question.label)
												}
												maxLength={500}
											/>
										)}
										{question.help && (
											<Text style={form.help}>{question.help}</Text>
										)}
									</View>
								);
							})}
						</View>
					) : (
						<>
							<View style={form.evidence}>
								<IconTile icon="document-outline" />
								<View style={{ flex: 1, gap: 5 }}>
									<Text style={t.cardTitle}>
										{role === "student"
											? "Student or alumni status"
											: "Scholarship and activity evidence"}
									</Text>
									<Text style={t.body}>
										Upload a {proof}. You can combine pages into one PDF. Cover
										unrelated information before sharing.
									</Text>
								</View>
							</View>
							<Text style={t.body}>
								Email confirmation verifies your email address. Your university
								or award evidence is reviewed separately and shared only with
								authorized reviewers.
							</Text>
							{preview ? (
								<Text style={form.help}>
									Document upload is available after you create and verify an
									account.
								</Text>
							) : (
								<Action
									tone="light"
									label={
										evidenceName
											? `Change document · ${evidenceName}`
											: "Choose PDF, JPG or PNG"
									}
									disabled={busy}
									onPress={() => {
										setFeedback("");
										pick?.();
									}}
								/>
							)}
						</>
					)}
					{!!(feedback || error) && (
						<Text accessibilityLiveRegion="polite" style={form.error}>
							{feedback || error}
						</Text>
					)}
					<View style={form.footer}>
						{stage > 0 && (
							<Pressable
								accessibilityRole="button"
								disabled={busy}
								onPress={() => {
									setStage(stage - 1);
									setFeedback("");
									onStepChange?.();
								}}
								style={form.previous}
							>
								<Ionicons name="arrow-back" size={16} color={color.accent} />
								<Text style={t.link}>Previous step</Text>
							</Pressable>
						)}
						{(section || !preview) && (
							<View style={{ flexGrow: 1 }}>
								<Action
									label={
										section
											? "Continue"
											: busy
												? "Submitting…"
												: "Submit for review"
									}
									onPress={advance}
									disabled={busy}
								/>
							</View>
						)}
					</View>
				</View>
			</Reveal>
		</EntryFrame>
	);
}

const form = StyleSheet.create({
	progress: { flexDirection: "row", gap: 8 },
	progressItem: { flex: 1, gap: 5 },
	segment: { height: 4, borderRadius: 4, backgroundColor: color.line },
	segmentOn: { backgroundColor: color.accent },
	stepLabel: { fontSize: 11, fontWeight: "600", color: color.subtle },
	stepOn: { fontWeight: "800", color: color.accent },
	questions: { gap: 17 },
	grid: {
		flexDirection: "row",
		flexWrap: "wrap",
		justifyContent: "space-between",
		rowGap: 18,
		columnGap: 12,
	},
	question: { width: "100%", gap: 6 },
	half: { width: "48%" },
	label: { fontSize: 14, fontWeight: "700", color: color.ink },
	option: {
		minHeight: 43,
		paddingHorizontal: 10,
		paddingVertical: 7,
		borderWidth: 1,
		borderColor: color.line,
		borderRadius: 13,
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
	},
	optionSelected: { backgroundColor: color.soft, borderColor: color.focus },
	touched: { backgroundColor: color.soft },
	optionText: { fontSize: 12, fontWeight: "700", color: color.subtle },
	optionTextSelected: { color: color.accent },
	help: { fontSize: 12, lineHeight: 18, color: color.subtle },
	evidence: {
		flexDirection: "row",
		gap: 11,
		alignItems: "flex-start",
		padding: 13,
		borderRadius: 16,
		backgroundColor: color.soft,
	},
	error: {
		color: color.danger,
		backgroundColor: color.dangerSoft,
		padding: 10,
		borderRadius: 10,
		fontSize: 13,
		lineHeight: 18,
	},
	footer: {
		flexDirection: "row",
		alignItems: "center",
		gap: 13,
		flexWrap: "wrap",
	},
	previous: {
		minHeight: 44,
		alignItems: "center",
		flexDirection: "row",
		gap: 6,
		paddingHorizontal: 6,
	},
});
