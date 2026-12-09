import { Card, t } from "./Shell";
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
		"Mentor expertise",
		"Guidance needed",
		"Communication language",
		"Availability",
		"Preferred duration",
	],
];
export default function Academic({
	userId,
	token,
}: {
	userId: string;
	token: string;
}) {
	const [draft, setDraft] = useState<AcademicDraft | null>(null),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false),
		[retry, setRetry] = useState(0);
	useEffect(() => {
		let active = true;
		getAcademicDraft(userId, token)
			.then((v) => {
				if (active) setDraft(v ?? { details: {}, step: 0, complete: false });
			})
			.catch((e) => {
				if (active) setMessage(e.message);
			});
		return () => {
			active = false;
		};
	}, [userId, token, retry]);
	if (!draft)
		return (
			<>
				<Text style={t.body}>{message || "Loading academic profile…"}</Text>
				{!!message && (
					<Action label="Retry" onPress={() => setRetry(retry + 1)} />
				)}
			</>
		);
	async function save(step: number, complete: boolean) {
		if (!draft || busy) return;
		setBusy(true);
		const next = { details: draft.details, step, complete };
		try {
			await saveAcademicDraft(userId, token, next);
			setDraft(next);
			setMessage("Profile saved.");
		} catch (e) {
			setMessage(String(e));
		} finally {
			setBusy(false);
		}
	}
	const [heading, ...fields] = groups[draft.step];
	return (
		<Card>
			<Text style={t.eyebrow}>Academic profile · {draft.step + 1} of 5</Text>
			<Text style={t.cardTitle}>{heading}</Text>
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
			<Action
				label="Save progress"
				disabled={busy}
				onPress={() => save(draft.step, draft.complete)}
			/>
			{draft.step > 0 && (
				<Action
					label="Previous step"
					disabled={busy}
					onPress={() => save(draft.step - 1, false)}
				/>
			)}
			<Action
				label={draft.step === 4 ? "Finish profile" : "Save and continue"}
				disabled={busy}
				onPress={() => save(Math.min(4, draft.step + 1), draft.step === 4)}
			/>
		</Card>
	);
}
