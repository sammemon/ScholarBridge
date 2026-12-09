import { Card, IconTile, t } from "./Shell";
import { useState } from "react";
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
export default function AssistantPanel({
	token,
	role,
}: {
	token: string;
	role: string;
}) {
	const [question, setQuestion] = useState(""),
		[reply, setReply] = useState<Reply | null>(null),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
	const [useProfile, setUseProfile] = useState(false);
	async function ask() {
		if (!apiBaseUrl) return;
		setBusy(true);
		setMessage("");
		setReply(null);
		try {
			const response = await fetch(apiBaseUrl + "/v1/assistant", {
				method: "POST",
				headers: {
					Authorization: "Bearer " + token,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					question,
					consent: true,
					useAcademicProfile: role === "student" && useProfile,
				}),
			});
			const data = await response.json();
			if (!response.ok) throw new Error(data.error || "Request failed");
			setReply(data);
		} catch (e) {
			setMessage(String(e));
		} finally {
			setBusy(false);
		}
	}
	return (
		<Card>
			<View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
				<IconTile icon="sparkles-outline" />
				<Text style={t.cardTitle}>
					{role === "student" ? "AI Navigator" : "Mentor Copilot"}
				</Text>
			</View>
			<Field
				label="Scholarship preparation question"
				value={question}
				change={setQuestion}
			/>
			<Text style={s.body}>
				Your question and published scholarship records will be sent to the
				configured AI provider. Keep private documents and personal identifiers
				out of your question.
			</Text>
			{role === "student" && apiBaseUrl && (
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
						target scholarships and application history. Private evidence and
						your email address stay out of the request.
					</Text>
				</View>
			)}
			<Action
				label="Send to AI provider"
				disabled={!apiBaseUrl || busy || !question.trim()}
				onPress={ask}
			/>
			<Text style={t.body}>
				{message ||
					(!apiBaseUrl
						? "AI guidance will be available when the ScholarBridge API is online."
						: "")}
			</Text>
			{reply && (
				<>
					<Text style={s.body}>{reply.guidance}</Text>
					<Text style={t.body}>{reply.uncertainty}</Text>
					{reply.sources.map((v) => (
						<Action
							key={v.id}
							label={v.title}
							onPress={() =>
								Linking.openURL(v.source).catch((e) => setMessage(String(e)))
							}
						/>
					))}
					{reply.tasks.map((v, i) => (
						<Action
							key={v}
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
