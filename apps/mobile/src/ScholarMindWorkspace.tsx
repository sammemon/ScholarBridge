import { useEffect, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import type {
	ScholarMindInput,
	ScholarMindRun,
} from "../../api/src/scholarMind";
import { apiBaseUrl } from "./client";
import { SaveActions } from "./Eligibility";
import AcademicSimulation from "./AcademicSimulation";
import { Action } from "./ui";
import { Card, IconTile, t } from "./Shell";

const workspaceUrl =
	process.env.EXPO_PUBLIC_SCHOLARMIND_API_URL?.trim().replace(/\/+$/, "") ||
	apiBaseUrl;

const stepLabels: Record<string, string> = {
	academic: "Academic preferences",
	catalogue: "Published scholarship sources",
	mentors: "Verified mentor directory",
	workload: "Assigned mentorships",
	mentorSession: "Mentorship review",
	studentSession: "Mentorship review",
};
const qualifications = [
	"Bachelor completed",
	"Final year",
	"Recognised equivalent",
	"Other",
	"Unknown",
] as const;
type Degree = (typeof qualifications)[number];

export default function ScholarMindWorkspace({
	token,
	student,
	openExplore,
	mentorshipId,
	openVerification,
}: {
	token: string;
	student: boolean;
	openExplore?: (query: string) => void;
	mentorshipId?: string;
	openVerification?: () => void;
}) {
	const [run, setRun] = useState<ScholarMindRun>();
	const [programmeId, setProgramme] = useState<string>();
	const [degree, setDegree] = useState<Degree>("Unknown");
	const [graduates, setGraduates] = useState<"Yes" | "No" | "Unknown">(
		"Unknown",
	);
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const [needsReview, setNeedsReview] = useState(false);
	const active = useRef<AbortController | null>(null);
	useEffect(
		() => () => {
			active.current?.abort();
			active.current = null;
		},
		[],
	);
	async function execute(request: ScholarMindInput) {
		if (!workspaceUrl || active.current) return;
		const controller = new AbortController();
		active.current = controller;
		const timeout = setTimeout(() => controller.abort(), 13000);
		setBusy(true);
		setMessage("");
		setRun(undefined);
		setNeedsReview(false);
		try {
			const response = await fetch(`${workspaceUrl}/v1/assistant/workspace`, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(request),
				signal: controller.signal,
			});
			const data = await response.json().catch(() => null);
			if (response.status === 403 && active.current === controller)
				setNeedsReview(true);
			if (!response.ok || !data?.steps || !data?.cards)
				throw new Error(
					data?.error || "ScholarMind workspace is unavailable on this server.",
				);
			if (active.current === controller) setRun(data);
		} catch (error) {
			if (active.current === controller)
				setMessage(
					controller.signal.aborted
						? "ScholarMind run stopped."
						: error instanceof Error
							? error.message
							: "Try again.",
				);
		} finally {
			clearTimeout(timeout);
			if (active.current === controller) {
				active.current = null;
				setBusy(false);
			}
		}
	}

	return (
		<Card dark>
			<IconTile icon="compass-outline" />
			<Text accessibilityRole="header" style={t.cardTitle}>
				{student ? "ScholarMind Navigator" : "ScholarMind Copilot"}
			</Text>
			<Text style={t.body}>
				{mentorshipId
					? "Review the goal and prepare for the next step in this mentorship."
					: student
						? "Check the published catalogue, identify what to confirm and find verified mentor matches."
						: "Review your pending requests and active mentorships."}
			</Text>
			<Action
				label={
					busy
						? "Checking your workspace…"
						: mentorshipId
							? "Review this mentorship"
							: student
								? "Build my scholarship brief"
								: "Check my mentor workload"
				}
				disabled={busy || !workspaceUrl}
				onPress={() => {
					setProgramme(undefined);
					void execute(
						mentorshipId
							? {
									intent: student ? "student-session" : "mentor-session",
									mentorshipId,
								}
							: student
								? { intent: "student-plan" }
								: { intent: "mentor-workload" },
					);
				}}
			/>
			{busy && (
				<Action
					label="Stop ScholarMind run"
					tone="light"
					onPress={() => active.current?.abort()}
				/>
			)}
			{programmeId && (
				<View style={{ gap: 8 }}>
					<Text style={t.rowTitle}>Highest relevant qualification</Text>
					<View style={t.row}>
						{qualifications.map((item) => (
							<Action
								key={item}
								label={item}
								tone={degree === item ? "primary" : "light"}
								onPress={() => setDegree(item)}
								disabled={busy}
							/>
						))}
					</View>
					{degree === "Final year" && (
						<>
							<Text style={t.body}>
								Will you graduate before the programme starts?
							</Text>
							<View style={t.row}>
								{(["Yes", "No", "Unknown"] as const).map((item) => (
									<Action
										key={item}
										label={item}
										tone={graduates === item ? "primary" : "light"}
										onPress={() => setGraduates(item)}
										disabled={busy}
									/>
								))}
							</View>
						</>
					)}
					<Action
						label="Check degree requirement"
						disabled={busy}
						onPress={() =>
							void execute({
								intent: "student-plan",
								programmeId,
								degreeStatus: degree,
								graduates,
							})
						}
					/>
				</View>
			)}
			{!!message && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
			)}
			{needsReview && openVerification && (
				<Action
					label="Check my verification"
					tone="light"
					onPress={openVerification}
				/>
			)}
			{!workspaceUrl && (
				<Text style={t.body}>
					ScholarMind needs a configured API connection.
				</Text>
			)}
			{run && (
				<View style={{ gap: 10 }} accessibilityLiveRegion="polite">
					<Text style={t.body}>{run.summary}</Text>
					{run.steps.map(({ name, status }) => (
						<Text key={name} style={t.body}>
							{stepLabels[name] ?? name} · {status}
						</Text>
					))}
					{run.cards.map((card) => (
						<View key={card.programmeId ?? card.title} style={{ gap: 6 }}>
							<Text style={t.rowTitle}>{card.title}</Text>
							<Text style={t.body}>{card.description}</Text>
							{student && card.nextAction && (
								<>
									<Text style={t.body}>
										Proposed preparation task · {card.nextAction}
									</Text>
									<SaveActions
										scholarship={card.title}
										steps={[card.nextAction]}
									/>
								</>
							)}
							{card.source && (
								<Action
									label="Read official source"
									tone="light"
									onPress={() =>
										void Linking.openURL(card.source!).catch(() =>
											setMessage("Couldn’t open the official source."),
										)
									}
								/>
							)}
							{card.programmeId && openExplore && (
								<Action
									label="Open in Explore"
									tone="light"
									onPress={() => openExplore(card.title)}
								/>
							)}
							{card.degreeCheck && programmeId !== card.programmeId && (
								<Action
									label="Add my degree details"
									tone="light"
									onPress={() => {
										setProgramme(card.programmeId);
										setDegree("Unknown");
										setGraduates("Unknown");
									}}
								/>
							)}
						</View>
					))}
					{run.historySaved === false && (
						<Text style={t.body}>
							Run history could not be saved. Your results are available here.
						</Text>
					)}
				</View>
			)}
			{student && run && !mentorshipId && <AcademicSimulation />}
		</Card>
	);
}
