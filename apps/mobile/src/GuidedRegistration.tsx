import { useEffect, useState } from "react";
import * as Picker from "expo-document-picker";
import { Text } from "react-native";
import { api, db } from "./client";
import OnboardingForm, {
	type Answers,
	type OnboardingRole,
} from "./OnboardingForm";
import { Card, Heading, IconTile, t } from "./Shell";
import { Action } from "./ui";

type Review = { status: string; reason?: string | null };
type StudentDraft = { details: Answers; step: number; complete: boolean };
const fileTypes = ["application/pdf", "image/jpeg", "image/png"];
const reviewLabels: Record<string, string> = {
	submitted: "Awaiting review",
	under_review: "Under review",
	approved: "Verified",
	additional_information: "More information needed",
	changes_requested: "More information needed",
	rejected: "Not verified",
	suspended: "Suspended",
};

export async function readOnboardingReview(
	role: OnboardingRole,
	userId: string,
): Promise<Review | null> {
	if (!db) throw new Error("ScholarBridge is not connected.");
	const { data, error } =
		role === "student"
			? await db
					.from("student_verifications")
					.select("status,reason")
					.eq("user_id", userId)
					.order("created_at", { ascending: false })
					.limit(1)
					.maybeSingle()
			: await db
					.from("mentor_applications")
					.select("status,reason")
					.eq("user_id", userId)
					.maybeSingle();
	if (error) throw new Error(error.message);
	return data;
}

export default function GuidedRegistration({
	role,
	userId,
	token,
	done,
	back,
	onStepChange,
}: {
	role: OnboardingRole;
	userId: string;
	token: string;
	done: () => void;
	back: () => void;
	onStepChange?: () => void;
}) {
	const [review, setReview] = useState<Review | null>();
	const [initial, setInitial] = useState<Answers>();
	const [loading, setLoading] = useState(true);
	const [revision, reload] = useState(0);
	const [file, setFile] = useState<Picker.DocumentPickerAsset>();
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		let active = true;
		Promise.all([
			readOnboardingReview(role, userId),
			role === "student"
				? api<StudentDraft | null>("academic", token)
				: Promise.resolve(null),
		]).then(
			([current, academic]) => {
				if (active) {
					setReview(current);
					setInitial(academic?.details);
					setLoading(false);
				}
			},
			(failure) => {
				if (active) {
					setError(
						failure instanceof Error
							? failure.message
							: "Unable to load verification.",
					);
					setLoading(false);
				}
			},
		);
		return () => {
			active = false;
		};
	}, [role, userId, token, revision]);
	async function pick() {
		setError("");
		try {
			const result = await Picker.getDocumentAsync({
				type: fileTypes,
				copyToCacheDirectory: true,
			});
			if (result.canceled) return;
			const candidate = result.assets[0];
			if (candidate.size && candidate.size > 5 * 1024 * 1024)
				throw new Error("Choose a document no larger than 5 MB.");
			if (!candidate.mimeType || !fileTypes.includes(candidate.mimeType))
				throw new Error("Choose a PDF, JPG or PNG.");
			setFile(candidate);
		} catch (failure) {
			setError(
				failure instanceof Error
					? failure.message
					: "Could not open your document.",
			);
		}
	}
	async function submit(answers: Answers) {
		if (!db || !file || busy) return;
		setBusy(true);
		setError("");
		try {
			const content = await (await fetch(file.uri)).arrayBuffer();
			if (content.byteLength === 0 || content.byteLength > 5 * 1024 * 1024)
				throw new Error("Choose a nonempty document no larger than 5 MB.");
			const extension =
				file.mimeType === "application/pdf"
					? "pdf"
					: file.mimeType === "image/png"
						? "png"
						: "jpg";
			const path =
				userId +
				"/" +
				Date.now() +
				"-" +
				Math.random().toString(36).slice(2, 9) +
				"." +
				extension;
			const bucket =
				role === "student" ? "student-evidence" : "mentor-evidence";
			if (role === "student") {
				await api("academic", token, {
					details: { ...initial, ...answers },
					step: 4,
					complete: true,
				});
			}
			const upload = await db.storage
				.from(bucket)
				.upload(path, content, { contentType: file.mimeType });
			if (upload.error) throw upload.error;
			const result =
				role === "student"
					? await db.from("student_verifications").insert({
							user_id: userId,
							evidence_path: path,
							institution: answers.University,
							academic_status: answers["Graduation status"],
						})
					: review?.status === "additional_information"
						? await db.rpc("resubmit_evidence", { new_path: path })
						: await db.from("mentor_applications").insert({
								user_id: userId,
								biography: answers["Professional biography"],
								scholarship: answers["Scholarship received"],
								onboarding_details: answers,
								evidence_path: path,
							});
			if (result.error) throw result.error;
			setFile(undefined);
			setReview({ status: "submitted" });
		} catch (failure) {
			setError(
				failure instanceof Error
					? failure.message
					: "Unable to submit. Check your connection and retry.",
			);
		} finally {
			setBusy(false);
		}
	}
	const waiting =
		review &&
		!["additional_information", "changes_requested"].includes(review.status) &&
		!(role === "student" && review.status === "rejected");
	return (
		<>
			<Action label="Back" tone="light" onPress={back} disabled={busy} />
			{loading ? (
				<Text style={t.body}>Loading profile and verification…</Text>
			) : review === undefined ? (
				<Card>
					<Text style={t.body}>{error}</Text>
					<Action
						label="Retry"
						onPress={() => {
							setLoading(true);
							setError("");
							reload((count) => count + 1);
						}}
					/>
				</Card>
			) : waiting ? (
				<>
					<Heading title="Verification status" />
					<Card>
						<IconTile icon="shield-checkmark-outline" />
						<Text style={t.cardTitle}>
							{reviewLabels[review.status] ?? review.status}
						</Text>
						<Text style={t.body}>
							{review.reason ||
								"Your profile and evidence were received. Only authorized reviewers can access the document."}
						</Text>
						<Action label="Continue to dashboard" onPress={done} />
					</Card>
				</>
			) : (
				<>
					{!!review?.reason && (
						<Card>
							<Text style={t.body}>{review.reason}</Text>
						</Card>
					)}
					{role === "mentor" && review?.status === "additional_information" ? (
						<Card>
							<Text style={t.cardTitle}>
								Send updated verification evidence
							</Text>
							<Text style={t.body}>
								Upload an updated scholarship award letter or the supporting
								document requested by the reviewer.
							</Text>
							<Action
								tone="light"
								label={file?.name || "Choose verification document"}
								onPress={pick}
								disabled={busy}
							/>
							<Action
								label="Send updated proof"
								onPress={() => submit({})}
								disabled={busy || !file}
							/>
							{!!error && <Text style={t.body}>{error}</Text>}
						</Card>
					) : (
						<OnboardingForm
							onStepChange={onStepChange}
							role={role}
							initial={initial}
							evidenceName={file?.name}
							pick={pick}
							submit={submit}
							busy={busy}
							error={error}
						/>
					)}
				</>
			)}
		</>
	);
}
