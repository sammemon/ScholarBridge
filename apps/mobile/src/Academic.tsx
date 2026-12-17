import { Card, Heading, t } from "./Shell";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import {
	getAcademicDraft,
	saveAcademicDraft,
	type AcademicDraft,
} from "./memberData";
import { Action, Field } from "./ui";
const groups = [
	[
		"Personal information",
		"Nationality",
		"Country of residence",
		"Preferred language",
	],
	[
		"Academic background",
		"University",
		"Degree program",
		"Academic field",
		"Education level",
		"Semester",
		"Graduation status",
		"Graduation year",
		"GPA",
		"GPA scale",
		"Achievements",
	],
	[
		"Scholarship preferences",
		"Target degree",
		"Destination countries",
		"Preferred fields",
		"Target scholarships",
		"Intended intake",
		"Funding preferences",
		"Research interests",
	],
	[
		"Preparation",
		"English proficiency",
		"Language test status",
		"Research experience",
		"Work experience",
		"CV readiness",
		"SOP readiness",
		"Recommendation letters",
		"Passport availability",
	],
	[
		"Mentorship preferences",
		"Guidance needed",
		"Communication language",
		"Availability",
		"Preferred duration",
	],
];
export default function Academic({
	userId,
	section,
	close,
}: {
	userId: string;
	section: number;
	close: () => void;
}) {
	const [draft, setDraft] = useState<AcademicDraft | null>(null),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false),
		[retry, setRetry] = useState(0);
	useEffect(() => {
		let active = true;
		getAcademicDraft(userId)
			.then((v) => {
				if (active) setDraft(v ?? { details: {}, step: 0, complete: false });
			})
			.catch((e) => {
				if (active) setMessage(e.message);
			});
		return () => {
			active = false;
		};
	}, [userId, retry]);
	if (!draft)
		return (
			<>
				<Text style={t.body}>{message || "Loading academic profile…"}</Text>
				{!!message && (
					<Action label="Retry" onPress={() => setRetry(retry + 1)} />
				)}
				<Action label="Back to profile" tone="light" onPress={close} />
			</>
		);
	async function save() {
		if (!draft || busy) return;
		setBusy(true);
		try {
			await saveAcademicDraft(userId, draft);
			close();
		} catch (e) {
			setMessage(String(e));
		} finally {
			setBusy(false);
		}
	}
	const [heading, ...fields] = groups[section];
	return (
		<>
			<Heading title={heading} />
			<Card>
				{fields.map((f) => (
					<Field
						key={f}
						label={f}
						value={draft.details[f] || ""}
						change={(v) =>
							setDraft({ ...draft, details: { ...draft.details, [f]: v } })
						}
					/>
				))}
				<Text style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
				<Action label="Save changes" disabled={busy} onPress={save} />
				<Action
					label="Back to profile"
					tone="light"
					disabled={busy}
					onPress={close}
				/>
			</Card>
		</>
	);
}
