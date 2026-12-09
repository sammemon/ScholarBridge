import { useEffect, useState } from "react";
import { Text } from "react-native";
import * as Picker from "expo-document-picker";
import { db } from "./client";
import { Action, Field, s } from "./ui";
export default function Mentor({ userId }: { userId: string }) {
	const [bio, setBio] = useState(""),
		[award, setAward] = useState(""),
		[status, setStatus] = useState("Loading…"),
		[note, setNote] = useState(""),
		[busy, setBusy] = useState(false);
	useEffect(() => {
		let active = true;
		db!
			.from("mentor_applications")
			.select("status,reason")
			.eq("user_id", userId)
			.maybeSingle()
			.then(({ data, error }) => {
				if (active) {
					setStatus(error ? "Unavailable" : data?.status || "Draft");
					setNote(error?.message || data?.reason || "");
				}
			});
		return () => {
			active = false;
		};
	}, [userId]);
	async function submit() {
		if (status === "Draft" && (!award.trim() || !bio.trim())) {
			setNote("Enter your scholarship and biography first.");
			return;
		}
		setBusy(true);
		try {
			const result = await Picker.getDocumentAsync({
				type: ["application/pdf", "image/jpeg", "image/png"],
				copyToCacheDirectory: true,
			});
			if (result.canceled) return;
			const file = result.assets[0];
			if (file.size && file.size > 5242880)
				throw new Error("Choose a document under 5 MB.");
			const data = await (await fetch(file.uri)).arrayBuffer();
			const path =
				userId +
				"/" +
				Date.now() +
				"-" +
				file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
			const upload = await db!.storage
				.from("mentor-evidence")
				.upload(path, data, { contentType: file.mimeType });
			if (upload.error) throw upload.error;
			const application =
				status === "additional_information"
					? await db!.rpc("resubmit_evidence", { new_path: path })
					: await db!
							.from("mentor_applications")
							.insert({
								user_id: userId,
								biography: bio.trim(),
								scholarship: award.trim(),
								evidence_path: path,
							});
			if (application.error) throw application.error;
			setStatus("submitted");
			setNote("Evidence submitted for administrator review.");
		} catch (e) {
			setNote(e instanceof Error ? e.message : "Submission failed.");
		} finally {
			setBusy(false);
		}
	}
	return (
		<>
			<Text style={s.brand}>Mentor workspace</Text>
			<Text style={s.title}>Verification</Text>
			<Text style={s.body}>Status · {status}</Text>
			{(status === "Draft" || status === "additional_information") && (
				<>
					{status === "Draft" && (
						<>
							<Field
								label="Scholarship received"
								value={award}
								change={setAward}
							/>
							<Field
								label="Professional biography"
								value={bio}
								change={setBio}
							/>
						</>
					)}
					<Action
						label="Choose evidence and submit"
						disabled={busy}
						onPress={submit}
					/>
				</>
			)}
			<Text style={s.body} accessibilityLiveRegion="polite">
				{note}
			</Text>
		</>
	);
}
