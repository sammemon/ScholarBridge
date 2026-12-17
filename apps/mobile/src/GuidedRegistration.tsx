import { useEffect, useRef, useState } from "react";
import * as Picker from "expo-document-picker";
import { Text } from "react-native";
import { db } from "./client";
import { getAcademicDraft, saveAcademicDraft } from "./memberData";
import OnboardingForm, {
	type Answers,
	type OnboardingRole,
} from "./OnboardingForm";
import { Card, Heading, IconTile, t } from "./Shell";
import { Action } from "./ui";
import VerificationPacketFields, {
	type PacketFiles,
} from "./VerificationPacketFields";
import {
	evidenceDetails,
	evidenceFormat,
	evidenceFormats,
	maxEvidenceBytes,
	requiredEvidence,
	type EvidenceKind,
} from "../../../packages/verification/evidence";

type Review = {
	status: string;
	reason?: string | null;
	onboarding_details?: Answers;
};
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
					.select("status,reason,onboarding_details")
					.eq("user_id", userId)
					.maybeSingle();
	if (error) throw new Error(error.message);
	return data;
}

export default function GuidedRegistration({
	role,
	userId,
	done,
	back,
	onStepChange,
}: {
	role: OnboardingRole;
	userId: string;
	done: () => void;
	back: () => void;
	onStepChange?: () => void;
}) {
	const [review, setReview] = useState<Review | null>();
	const [initial, setInitial] = useState<Answers>();
	const [loading, setLoading] = useState(true);
	const [revision, reload] = useState(0);
	const [files, setFiles] = useState<PacketFiles>({});
	const [packetInput, setPacketInput] = useState<Record<string, string>>({
		grade_status: "reported",
	});
	const uploaded = useRef<Partial<Record<EvidenceKind, string>>>({});
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		let active = true;
		Promise.all([
			readOnboardingReview(role, userId),
			role === "student" ? getAcademicDraft(userId) : Promise.resolve(null),
		]).then(
			([current, academic]) => {
				if (active) {
					setReview(current);
					setInitial(academic?.details ?? current?.onboarding_details);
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
	}, [role, userId, revision]);
	async function pick(kind: EvidenceKind) {
		setError("");
		try {
			const result = await Picker.getDocumentAsync({
				type: evidenceFormats.map(({ mime }) => mime),
				copyToCacheDirectory: true,
			});
			if (result.canceled) return;
			const candidate = result.assets[0];
			if (candidate.size && candidate.size > maxEvidenceBytes)
				throw new Error("Choose a document no larger than 5 MB.");
			setFiles((current) => ({ ...current, [kind]: candidate }));
			delete uploaded.current[kind];
		} catch (failure) {
			setError(
				failure instanceof Error
					? failure.message
					: "Could not open your document.",
			);
		}
	}
	async function submit(answers: Answers) {
		if (!db || busy) return;
		setBusy(true);
		setError("");
		try {
			const bucket =
				role === "student" ? "student-evidence" : "mentor-evidence";
			const details = evidenceDetails({
				...packetInput,
				institution: answers.University,
			});
			const kinds = requiredEvidence[role];
			const documents = await Promise.all(
				kinds.map(async (kind) => {
					const file = files[kind];
					if (!file)
						throw new Error(
							"Upload each required verification document before submitting.",
						);
					const content = await (await fetch(file.uri)).arrayBuffer();
					const format = evidenceFormat(
						new Uint8Array(content, 0, Math.min(8, content.byteLength)),
					);
					if (!format || content.byteLength > maxEvidenceBytes)
						throw new Error(
							"Each document must be a valid PDF, JPG or PNG of 5 MB or less.",
						);
					return { kind, content, format };
				}),
			);
			for (const [index, document] of documents.entries()) {
				for (const previous of documents.slice(0, index)) {
					const bytes = new Uint8Array(previous.content);
					if (
						bytes.length === document.content.byteLength &&
						new Uint8Array(document.content).every(
							(byte, offset) => byte === bytes[offset],
						)
					) {
						throw new Error("Upload different documents for each requirement.");
					}
				}
			}
			if (role === "student") {
				await saveAcademicDraft(userId, {
					details: { ...initial, ...answers },
					step: 4,
					complete: true,
				});
			}
			for (const { kind, content, format } of documents) {
				if (uploaded.current[kind]) continue;
				const path = `${userId}/packet-${Date.now()}-${Math.random().toString(36).slice(2)}-${kind}.${format.extension}`;
				const { error } = await db.storage
					.from(bucket)
					.upload(path, content, { contentType: format.mime });
				if (error) throw error;
				uploaded.current[kind] = path;
			}
			const {
				identity: identity_path,
				record: record_path,
				award,
			} = uploaded.current;
			const path = role === "student" ? record_path : award;
			if (!identity_path || !record_path || !path)
				throw new Error("Verification uploads are incomplete. Try again.");
			const verification_packet = { ...details, identity_path, record_path };
			const result =
				role === "student"
					? await db.from("student_verifications").insert({
							user_id: userId,
							evidence_path: path,
							verification_packet,
							institution: answers.University,
							academic_status: answers["Graduation status"],
						})
					: review?.status === "additional_information"
						? await db.rpc("resubmit_mentor_packet", {
								new_path: path,
								packet: verification_packet,
								details: answers,
							})
						: await db.from("mentor_applications").insert({
								user_id: userId,
								biography: answers["Professional biography"],
								scholarship: answers["Scholarship received"],
								onboarding_details: answers,
								evidence_path: path,
								verification_packet,
							});
			if (result.error) throw result.error;
			setFiles({});
			uploaded.current = {};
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
					<OnboardingForm
						onStepChange={onStepChange}
						role={role}
						initial={initial}
						proofFields={() => (
							<VerificationPacketFields
								role={role}
								details={packetInput}
								change={(key, value) => {
									setError("");
									setPacketInput((current) => ({ ...current, [key]: value }));
								}}
								files={files}
								pick={(kind) => void pick(kind)}
								busy={busy}
							/>
						)}
						submit={submit}
						busy={busy}
						error={error}
					/>
				</>
			)}
		</>
	);
}
