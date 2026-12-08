import { Card, IconTile, t } from "./Shell";
import { useState } from "react";
import { Text, Linking, View } from "react-native";
import { db } from "./client";
import { Action, Field, s } from "./ui";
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
	async function ask() {
		setBusy(true);
		setMessage("");
		setReply(null);
		try {
			const response = await fetch(
				process.env.EXPO_PUBLIC_API_URL + "/v1/assistant",
				{
					method: "POST",
					headers: {
						Authorization: "Bearer " + token,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ question, consent: true }),
				},
			);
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
			<Action
				label="Send to AI provider"
				disabled={busy || !question.trim()}
				onPress={ask}
			/>
			<Text>{message}</Text>
			{reply && (
				<>
					<Text style={s.body}>{reply.guidance}</Text>
					<Text>{reply.uncertainty}</Text>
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
