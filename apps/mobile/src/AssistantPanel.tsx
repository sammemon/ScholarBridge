import { Card, IconTile, t } from "./Shell";
import { useEffect, useState } from "react";
import { Text, Linking, View, Switch } from "react-native";
import { apiBaseUrl, db } from "./client";
import { Action, Field, s } from "./ui";
import { color } from "./palette";
type Reply = {
	id: string;
	guidance: string;
	uncertainty: string;
	tasks: string[];
	sources: { id: string; title: string; source: string }[];
};
type Options =
	| { mode: "question" }
	| { mode: "topics"; topics: { id: string; label: string }[] }
	| { mode: "unavailable"; message: string };

export default function AssistantPanel({
	token,
	role,
	openVerification,
}: {
	token: string;
	role: string;
	openVerification?: () => void;
}) {
	const [question, setQuestion] = useState(""),
		[reply, setReply] = useState<Reply | null>(null),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
	const [useProfile, setUseProfile] = useState(false);
	const [options, setOptions] = useState<Options>();
	const [topic, setTopic] = useState("");
	const [adultInPakistan, setAdultInPakistan] = useState(false);
	const [attempt, retry] = useState(0);
	const topicMode = options?.mode === "topics";
	const starters =
		role === "student"
			? [
					[
						"Plan my shortlist",
						"Help me compare scholarship options by eligibility, deadlines and preparation tasks.",
					],
					[
						"Review my timeline",
						"Help me plan the documents, tests and references to prepare before a scholarship deadline.",
					],
				]
			: [
					[
						"Plan a first session",
						"Give me an agenda for a first mentorship session about scholarship applications.",
					],
					[
						"Prepare draft feedback",
						"Give me a rubric for constructive feedback on a scholarship motivation letter.",
					],
				];
	useEffect(() => {
		if (!apiBaseUrl) return;
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 12000);
		let active = true;
		fetch(apiBaseUrl + "/v1/assistant/options", {
			headers: { Authorization: "Bearer " + token },
			signal: controller.signal,
		})
			.then((response) => {
				if (!response.ok) throw new Error("AI settings unavailable");
				return response.json() as Promise<Options>;
			})
			.then((data) => {
				if (active) setOptions(data);
			})
			.catch(() => {
				if (active)
					setOptions({
						mode: "unavailable",
						message: "Could not load AI settings. Try again.",
					});
			})
			.finally(() => clearTimeout(timeout));
		return () => {
			active = false;
			controller.abort();
			clearTimeout(timeout);
		};
	}, [token, attempt]);
	async function ask() {
		if (
			!apiBaseUrl ||
			busy ||
			(options?.mode !== "question" && options?.mode !== "topics")
		)
			return;
		setBusy(true);
		setMessage("");
		setReply(null);
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 35000);
		try {
			const response = await fetch(apiBaseUrl + "/v1/assistant", {
				method: "POST",
				headers: {
					Authorization: "Bearer " + token,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(
					topicMode
						? { topic, consent: true, adultInPakistan }
						: {
								question,
								consent: true,
								useAcademicProfile: role === "student" && useProfile,
							},
				),
				signal: controller.signal,
			});
			const data = await response.json().catch(() => null);
			if (!response.ok || !data)
				throw new Error(
					data?.error || "AI guidance is temporarily unavailable.",
				);
			setReply(data);
		} catch (e) {
			setMessage(
				controller.signal.aborted
					? "AI guidance took too long. Try again."
					: e instanceof Error
						? e.message
						: "Try again.",
			);
		} finally {
			clearTimeout(timeout);
			setBusy(false);
		}
	}
	return (
		<Card dark>
			<View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
				<IconTile icon="sparkles-outline" />
				<Text style={t.cardTitle}>
					{role === "student" ? "AI Navigator" : "Mentor Copilot"}
				</Text>
			</View>
			{!apiBaseUrl && (
				<Text style={t.body}>
					AI guidance will be available after the API is connected.
				</Text>
			)}
			{apiBaseUrl && !options && (
				<Text style={t.body}>Checking AI availability…</Text>
			)}
			{options?.mode === "unavailable" && (
				<>
					<Text style={t.body}>{options.message}</Text>
					{openVerification && (
						<Action
							label="View verification"
							tone="light"
							onPress={openVerification}
						/>
					)}
					<Action
						label="Check AI availability"
						tone="light"
						onPress={() => {
							setOptions(undefined);
							retry((count) => count + 1);
						}}
					/>
				</>
			)}
			{options?.mode === "topics" && (
				<>
					<Text style={t.body}>
						Choose a topic to send to Gemini with published scholarship records.
					</Text>
					{options.topics.map((choice) => (
						<Action
							key={choice.id}
							label={choice.label}
							tone={choice.id === topic ? "primary" : "light"}
							disabled={busy}
							onPress={() => {
								setTopic(choice.id);
								setReply(null);
								setMessage("");
							}}
						/>
					))}
					<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
						<Text style={[t.body, { flex: 1 }]}>
							I am 18 or older and currently in Pakistan.
						</Text>
						<Switch
							accessibilityLabel="I am 18 or older and currently in Pakistan"
							value={adultInPakistan}
							onValueChange={setAdultInPakistan}
						/>
					</View>
				</>
			)}
			{options?.mode === "question" && (
				<>
					<Text style={t.rowTitle}>Start with a question</Text>
					<View style={t.row}>
						{starters.map(([label, prompt]) => (
							<Action
								key={label}
								label={label}
								tone="light"
								disabled={busy}
								onPress={() => setQuestion(prompt)}
							/>
						))}
					</View>
					<Field
						label="Scholarship preparation question"
						value={question}
						change={setQuestion}
						maxLength={2000}
					/>
					<Text style={s.body}>
						Your question and published scholarship records will be sent to the
						configured AI provider. Keep private documents and personal
						identifiers out of your question.
					</Text>
					{role === "student" && (
						<View style={{ gap: 4 }}>
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<Text style={[t.rowTitle, { flex: 1 }]}>
									Include my scholarship profile
								</Text>
								<Switch
									accessibilityLabel="Include my scholarship profile"
									value={useProfile}
									onValueChange={setUseProfile}
									trackColor={{ false: color.controlLine, true: color.accent }}
									thumbColor={useProfile ? color.onAccent : color.ink}
								/>
							</View>
							<Text style={t.body}>
								If enabled, the AI provider receives selected education, grades,
								target scholarships and application history. Private evidence
								and your email address stay out of the request.
							</Text>
						</View>
					)}
				</>
			)}
			{(options?.mode === "question" || options?.mode === "topics") && (
				<Action
					label={
						busy
							? "Generating guidance…"
							: topicMode
								? "Ask Gemini"
								: "Send to AI provider"
					}
					disabled={
						busy || !(topicMode ? topic && adultInPakistan : question.trim())
					}
					onPress={ask}
				/>
			)}
			{!!message && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
			)}
			{reply && (
				<>
					<Text accessibilityRole="header" style={t.cardTitle}>
						Your guidance
					</Text>
					<Text style={s.body}>{reply.guidance}</Text>
					<Text style={t.body}>{reply.uncertainty}</Text>
					{reply.sources.length > 0 && (
						<Text style={t.rowTitle}>Official sources</Text>
					)}
					{reply.sources.map((v) => (
						<Action
							key={v.id}
							label={v.title}
							onPress={() =>
								Linking.openURL(v.source).catch((e) => setMessage(String(e)))
							}
						/>
					))}
					{reply.tasks.length > 0 && (
						<Text style={t.rowTitle}>Suggested next steps</Text>
					)}
					{reply.tasks.map((v, i) => (
						<Action
							key={`${reply.id}:${i}`}
							label={"Add task · " + v}
							onPress={async () => {
								const { error } = await db!.rpc("approve_task", {
									session_key: reply.id,
									task_index: i,
								});
								setMessage(error?.message || "Task saved to Preparation.");
							}}
						/>
					))}
				</>
			)}
		</Card>
	);
}
