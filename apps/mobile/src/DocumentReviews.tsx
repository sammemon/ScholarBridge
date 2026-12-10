import * as Picker from "expo-document-picker";
import { useEffect, useRef, useState } from "react";
import { Linking, Text } from "react-native";
import { db } from "./client";
import { color } from "./palette";
import { Card, IconTile, t } from "./Shell";
import { Action, Field, s } from "./ui";

const bucket = "mentorship-documents";
const maxBytes = 5 * 1024 * 1024;
const columns = "id,title,file_path,shared";
type Draft = { id: string; title: string; file_path: string; shared: boolean };
type Review = Draft & { document_review_feedback: { body: string } | null };

export default function DocumentReviews({
	mentorshipId,
	memberRole,
	canShare,
}: {
	mentorshipId: string;
	memberRole: string;
	canShare: boolean;
}) {
	const [items, setItems] = useState<Review[]>();
	const [title, setTitle] = useState("");
	const [comment, setComment] = useState("");
	const [reviewing, setReviewing] = useState("");
	const [message, setMessage] = useState("");
	const [loadError, setLoadError] = useState(false);
	const [revision, refresh] = useState(0);
	const [busy, setBusy] = useState(false);
	const working = useRef(false);
	const student = memberRole === "student";

	useEffect(() => {
		const client = db;
		if (!client) return;
		let current = true;
		void (async () => {
			try {
				const result = await client
					.from("document_reviews")
					.select(`${columns},document_review_feedback(body)`)
					.eq("mentorship_id", mentorshipId)
					.order("created_at", { ascending: false })
					.returns<Review[]>();
				if (result.error) throw result.error;
				if (current) {
					setLoadError(false);
					setItems(result.data);
				}
			} catch {
				if (current) setLoadError(true);
			}
		})();
		return () => {
			current = false;
		};
	}, [mentorshipId, revision]);

	async function run(work: () => Promise<void>) {
		if (working.current) return;
		working.current = true;
		setBusy(true);
		setMessage("");
		try {
			await work();
		} catch (error) {
			const detail =
				error && typeof error === "object" && "message" in error
					? String(error.message)
					: "Try again.";
			setMessage(detail);
		} finally {
			working.current = false;
			setBusy(false);
			refresh((value) => value + 1);
		}
	}

	async function share(draft?: Draft) {
		if (!db || !canShare) return;
		const files = db.storage.from(bucket);
		const stored = draft ? (await files.exists(draft.file_path)).data : false;
		if (!stored) {
			const chosen = await Picker.getDocumentAsync({
				type: "application/pdf",
				copyToCacheDirectory: true,
			});
			if (chosen.canceled) return;
			const file = chosen.assets[0];
			if (file.size !== undefined && file.size > maxBytes)
				throw new Error("Choose a PDF no larger than 5 MB.");
			const bytes = await (file.file ?? (await fetch(file.uri))).arrayBuffer();
			const header = new Uint8Array(bytes, 0, Math.min(5, bytes.byteLength));
			if (
				bytes.byteLength > maxBytes ||
				String.fromCharCode(...header) !== "%PDF-"
			)
				throw new Error("Choose a valid PDF no larger than 5 MB.");
			if (!draft) {
				const created = await db
					.from("document_reviews")
					.insert({ mentorship_id: mentorshipId, title: title.trim() })
					.select(columns)
					.single<Draft>();
				if (created.error) throw created.error;
				draft = created.data;
				setTitle("");
			}
			const upload = await files.upload(draft.file_path, bytes, {
				contentType: "application/pdf",
				cacheControl: "0",
			});
			if (upload.error) throw upload.error;
		}
		if (!draft) return;
		const shared = await db
			.from("document_reviews")
			.update({ shared: true })
			.eq("id", draft.id)
			.select("id")
			.single();
		if (shared.error) throw shared.error;
		setMessage("PDF shared with your mentor.");
	}

	async function open(path: string) {
		if (!db) return;
		const { data, error } = await db.storage
			.from(bucket)
			.createSignedUrl(path, 45);
		if (error) throw error;
		await Linking.openURL(data.signedUrl);
	}

	async function sendFeedback(id: string) {
		if (!db) return;
		const result = await db.from("document_review_feedback").insert({
			review_id: id,
			body: comment.trim(),
		});
		if (result.error) throw result.error;
		setComment("");
		setReviewing("");
		setMessage("Feedback sent to your student.");
	}

	return (
		<Card>
			<IconTile icon="document-text-outline" />
			<Text style={s.brand}>Document review</Text>
			<Text style={t.body}>
				{student
					? "Share a draft CV or motivation letter as a PDF. Your assigned mentor can open it during your active mentorship."
					: "Read a shared draft and send the student feedback."}
			</Text>
			{loadError && (
				<Text accessibilityRole="alert" style={{ color: color.danger }}>
					Could not load document reviews.
				</Text>
			)}
			{!items && !loadError && <Text style={t.body}>Loading documents…</Text>}
			{items?.length === 0 && <Text style={t.body}>No documents yet.</Text>}
			{items?.map((item) => (
				<Card key={item.id}>
					<Text style={s.label}>{item.title}</Text>
					<Text style={t.body}>
						{!item.shared
							? "Private draft"
							: item.document_review_feedback
								? "Feedback received"
								: "Awaiting feedback"}
					</Text>
					{item.shared && (
						<Action
							label="Open PDF"
							tone="light"
							disabled={busy}
							onPress={() => run(() => open(item.file_path))}
						/>
					)}
					{!item.shared && canShare && (
						<Action
							label="Finish sharing"
							tone="light"
							disabled={busy}
							onPress={() => run(() => share(item))}
						/>
					)}
					{item.document_review_feedback && (
						<Text style={t.body}>{item.document_review_feedback.body}</Text>
					)}
					{!student &&
						!item.document_review_feedback &&
						reviewing !== item.id && (
							<Action
								label="Write feedback"
								tone="light"
								disabled={busy}
								onPress={() => {
									setComment("");
									setReviewing(item.id);
								}}
							/>
						)}
					{reviewing === item.id && !item.document_review_feedback && (
						<>
							<Field
								label="Feedback for the student"
								value={comment}
								change={setComment}
								multiline
								maxLength={4000}
							/>
							<Action
								label="Send feedback"
								disabled={!comment.trim() || busy}
								onPress={() => run(() => sendFeedback(item.id))}
							/>
						</>
					)}
				</Card>
			))}
			{student && canShare && (
				<>
					<Field
						label="Document title"
						value={title}
						change={setTitle}
						maxLength={120}
					/>
					<Action
						label="Choose PDF and share"
						disabled={!title.trim() || busy}
						onPress={() => run(() => share())}
					/>
				</>
			)}
			<Action
				label="Refresh documents"
				tone="light"
				disabled={busy}
				onPress={() => refresh((value) => value + 1)}
			/>
			{!!message && (
				<Text accessibilityLiveRegion="polite" style={t.body}>
					{message}
				</Text>
			)}
		</Card>
	);
}
