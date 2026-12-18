import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import {
	assessErasmus,
	type Answer,
	chinaTypeAChecks,
	type DegreeStatus,
	type eligibilityFor,
	knowledgeCorridorChecks,
	officialEligibility,
	planHecEligibility,
	type HecCall,
	type ProgrammeLevel,
} from "../../../packages/matching-engine/eligibility";
import type { ControlState } from "./EntryDesign";
import { t } from "./Shell";
import { Action, s } from "./ui";
import { db } from "./client";

type Rule = NonNullable<ReturnType<typeof eligibilityFor>>;
type NextStep = { label: string; run: () => void; busy?: boolean };

export default function Eligibility({
	rule,
	closed = false,
	nextStep,
	scholarship,
}: {
	rule: Rule;
	closed?: boolean;
	nextStep?: NextStep;
	scholarship?: string;
}) {
	return rule === "erasmus" ? (
		<ErasmusEligibility nextStep={nextStep} scholarship={scholarship} />
	) : (
		<HecEligibility
			key={rule}
			call={rule}
			closed={closed}
			nextStep={nextStep}
			scholarship={scholarship}
		/>
	);
}

function ErasmusEligibility({
	nextStep,
	scholarship,
}: {
	nextStep?: NextStep;
	scholarship?: string;
}) {
	const [open, show] = useState(false),
		[degree, choose] = useState<DegreeStatus>("Unknown"),
		[graduation, setGraduation] = useState<"Yes" | "No" | "Unknown">("Unknown");
	const assessment = assessErasmus(degree, graduation);
	const next =
		degree === "Final year" && graduation === "No"
			? "Look for a later intake that starts after your graduation date."
			: degree === "Final year" && graduation === "Unknown"
				? "Ask your university for your expected graduation date and compare it with the consortium’s start date."
				: assessment.status === "Potentially eligible"
					? "Choose a specific programme, confirm its entry requirements and record the consortium’s deadline in your plan."
					: assessment.next;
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
					<Text style={s.body}>{assessment.reason}</Text>
					<Text style={t.rowTitle}>Next step</Text>
					<Text style={t.body}>{next}</Text>
					<OfficialLink
						label={officialEligibility.erasmus.label}
						url={officialEligibility.erasmus.criteria}
					/>
					{scholarship && degree !== "Unknown" && (
						<SaveActions scholarship={scholarship} steps={[next]} />
					)}
					{nextStep && (
						<Action
							label={nextStep.label}
							onPress={nextStep.run}
							disabled={nextStep.busy}
						/>
					)}
				</>
			)}
		</>
	);
}

const levels = ["Bachelor", "Master", "PhD"] as const;
const choices = ["Yes", "No", "Unsure"] as const;

function HecEligibility({
	call,
	closed,
	nextStep,
	scholarship,
}: {
	call: HecCall;
	closed: boolean;
	nextStep?: NextStep;
	scholarship?: string;
}) {
	const china = call === "china-type-a";
	const [open, setOpen] = useState(false);
	const [level, setLevel] = useState<ProgrammeLevel>();
	const [answers, setAnswers] = useState<Partial<Record<string, Answer>>>({});
	const [baseline, setBaseline] = useState<{
		level: ProgrammeLevel | undefined;
		answers: Partial<Record<string, Answer>>;
	}>();
	const [showMet, setShowMet] = useState(false);
	const checks = china
		? level
			? chinaTypeAChecks(level)
			: []
		: knowledgeCorridorChecks;
	const outcome = planHecEligibility(call, checks, answers, closed);
	const baselineOutcome =
		baseline &&
		planHecEligibility(
			call,
			china && baseline.level
				? chinaTypeAChecks(baseline.level)
				: knowledgeCorridorChecks,
			baseline.answers,
			closed,
		);
	const source = officialEligibility[call];
	const answered = Object.values(answers).some(
		(answer) => answer !== undefined,
	);
	const gapSteps = outcome.findings.flatMap(({ id, next }) =>
		next && answers[id] ? [next] : [],
	);
	const nextActions = closed || !gapSteps.length ? [outcome.next] : gapSteps;
	function exitScenario() {
		if (!baseline) return;
		setLevel(baseline.level);
		setAnswers(baseline.answers);
		setShowMet(false);
		setBaseline(undefined);
	}
	return (
		<>
			<Action
				label={open ? "Close eligibility check" : "Check my eligibility"}
				tone="light"
				onPress={() => {
					if (open) exitScenario();
					setOpen(!open);
				}}
			/>
			{open && (
				<View style={{ gap: 13 }}>
					<Text style={t.body}>
						Check your answers against selected requirements for{" "}
						{china ? "the 2027–28 Type A call" : "the Fall 2027 PhD call"}. Your
						answers stay in this screen.
					</Text>
					{baselineOutcome ? (
						<>
							<Text style={t.rowTitle}>What-if scenario</Text>
							<Text style={t.body}>
								Change the answers below to see what would happen. Your original
								answers and academic profile are kept.
							</Text>
							<Text style={t.body}>
								Original result · {baselineOutcome.status}
							</Text>
							<Action
								label="Return to original answers"
								tone="light"
								onPress={exitScenario}
							/>
						</>
					) : (
						answered && (
							<Action
								label="Try a what-if scenario"
								tone="light"
								onPress={() => setBaseline({ level, answers })}
							/>
						)
					)}
					{china && (
						<Options
							question="Which degree are you applying for?"
							options={levels}
							selected={level}
							onChange={(value) => {
								if (level === value) return;
								setLevel(value);
								setAnswers({});
								setShowMet(false);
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
					{checks.length > 0 && answered && (
						<View style={{ gap: 12 }} accessibilityLiveRegion="polite">
							<Text accessibilityRole="header" style={s.brand}>
								{outcome.status}
							</Text>
							<Text style={t.body}>{outcome.next}</Text>
							<Text style={t.rowTitle}>
								Met{" "}
								{checks.length -
									outcome.unmet.length -
									outcome.unanswered.length}
								{" · "}Gaps {outcome.unmet.length}
								{" · "}To confirm {outcome.unanswered.length}
							</Text>
							{outcome.findings
								.filter((finding) => finding.outcome !== "Met" || showMet)
								.map(({ id, outcome: finding, requirement, next }) => (
									<View
										key={id}
										style={[
											t.menu,
											{
												flexDirection: "column",
												alignItems: "stretch",
												gap: 5,
											},
										]}
									>
										<Text style={t.eyebrow}>{finding}</Text>
										<Text style={t.rowTitle}>{requirement}</Text>
										{next && <Text style={t.body}>{next}</Text>}
									</View>
								))}
							{outcome.findings.some(({ outcome }) => outcome === "Met") && (
								<Action
									label={
										showMet
											? "Hide met requirements"
											: "Show why requirements are met"
									}
									tone="light"
									onPress={() => setShowMet(!showMet)}
								/>
							)}
							<Text style={t.body}>
								These findings use your answers and the requirements checked
								here. HEC and the university make the eligibility decision.
							</Text>
							{!baseline && scholarship && (
								<SaveActions scholarship={scholarship} steps={nextActions} />
							)}
							{!baseline && nextStep && (
								<Action
									label={nextStep.label}
									onPress={nextStep.run}
									disabled={nextStep.busy}
								/>
							)}
						</View>
					)}
					<OfficialLink label={source.label} url={source.criteria} />
					<OfficialLink
						label="Official application instructions"
						url={source.application}
					/>
				</View>
			)}
		</>
	);
}

export function SaveActions({
	scholarship,
	steps,
}: {
	scholarship: string;
	steps: string[];
}) {
	const [busy, setBusy] = useState(false);
	const [feedback, setFeedback] = useState("");
	const [saved, setSaved] = useState("");
	const signature = JSON.stringify(steps);
	async function save() {
		if (!db || busy) return;
		setBusy(true);
		setFeedback("");
		const name = Array.from(scholarship).slice(0, 80).join("");
		try {
			const { data, error } = await db.rpc(
				"save_eligibility_preparation_actions",
				{
					task_titles: steps.map((step) => `${name} · ${step}`),
				},
			);
			if (error) throw error;
			setSaved(signature);
			setFeedback(
				data === 0
					? "These actions are already in your Preparation list."
					: "Next actions saved to your Preparation list.",
			);
		} catch {
			setFeedback("Couldn’t save the next actions. Try again.");
		} finally {
			setBusy(false);
		}
	}
	return (
		<>
			<Action
				label="Save next actions"
				tone="light"
				onPress={save}
				disabled={busy || saved === signature}
			/>
			{!!feedback && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					{feedback}
				</Text>
			)}
		</>
	);
}

function OfficialLink({ label, url }: { label: string; url: string }) {
	const [failed, setFailed] = useState(false);
	return (
		<>
			<Action
				label={label}
				tone="light"
				onPress={() => {
					setFailed(false);
					void Linking.openURL(url).catch(() => setFailed(true));
				}}
			/>
			{failed && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					The official page couldn’t open.
				</Text>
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
