import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import {
	compareUniversityRecord,
	readUniversityExport,
	analyzeEvidenceText,
} from "../../../packages/verification/compare";
import {
	evidenceFormat,
	maxEvidenceBytes,
	packetFiles,
	requiredEvidence,
	type EvidencePacket,
	type EvidenceRole,
} from "../../../packages/verification/evidence";
import EvidenceCheck from "./EvidenceCheck";

export default function EvidencePacketReview({
	db,
	applicantRole,
	path,
	packet,
	name,
	academicStatus,
	award,
}: {
	db: SupabaseClient;
	applicantRole: EvidenceRole;
	path: string;
	packet?: EvidencePacket | null;
	name?: string;
	academicStatus?: string;
	award?: { scholarship: string; year?: string };
}) {
	const bucket =
		applicantRole === "student" ? "student-evidence" : "mentor-evidence";
	const files = packetFiles(applicantRole, path, packet);
	const [busy, setBusy] = useState(false);
	const [findings, setFindings] = useState<
		{ label: string; notes: string[]; needsReview: boolean }[]
	>([]);
	const [comparison, setComparison] =
		useState<ReturnType<typeof compareUniversityRecord>>();
	const [feedback, setFeedback] = useState("");
	const [preview, setPreview] = useState<{
		label: string;
		url: string;
		image: boolean;
	}>();
	async function analyze() {
		if (!packet || busy) return;
		setBusy(true);
		setFindings([]);
		setFeedback("");
		try {
			const { readEvidenceText } = await import("./readEvidenceText");
			const inspected = new Map<string, string>();
			for (const [index, document] of files.entries()) {
				let notes: string[];
				let needsReview = false;
				try {
					const { data, error } = await db.storage
						.from(bucket)
						.download(document.path);
					if (error || !data)
						throw new Error("The private document could not be loaded.");
					const format = evidenceFormat(
						new Uint8Array(await data.slice(0, 8).arrayBuffer()),
					);
					if (
						!format ||
						!data.size ||
						data.size > maxEvidenceBytes ||
						(data.type && data.type !== format.mime)
					) {
						throw new Error("The file format or size needs manual review.");
					}
					const digest = await crypto.subtle.digest(
						"SHA-256",
						await data.arrayBuffer(),
					);
					const fingerprint = new Uint8Array(digest).join("-");
					const duplicate = inspected.get(fingerprint);
					inspected.set(fingerprint, document.label);
					const text = await readEvidenceText(data, format.mime);
					const kind = requiredEvidence[applicantRole][index];
					({ notes, needsReview } = analyzeEvidenceText(
						text,
						packet,
						name,
						kind === "award" ? award?.scholarship : undefined,
						kind,
					));
					if (duplicate) {
						needsReview = true;
						notes.unshift(
							`Identical upload to ${duplicate}. Check whether separate evidence is required.`,
						);
					}
				} catch (failure) {
					needsReview = true;
					notes = [
						failure instanceof Error &&
						[
							"The private document could not be loaded.",
							"The file format or size needs manual review.",
						].includes(failure.message)
							? failure.message
							: "Sentinel could not read this file. Open it for manual review.",
					];
				}
				setFindings((previous) => [
					...previous,
					{ label: document.label, notes, needsReview },
				]);
			}
		} catch {
			setFeedback(
				"The local document reader could not start. Open the files for manual review.",
			);
		} finally {
			setBusy(false);
		}
	}
	const hasRecordProblems =
		comparison &&
		(!comparison.fields.length ||
			comparison.fields.some(({ result }) => result !== "Matches"));
	const summary = busy
		? `Inspecting ${findings.length} of ${files.length} documents…`
		: !findings.length
			? "Run Sentinel to extract and compare the evidence in this case."
			: findings.some(({ needsReview }) => needsReview) || hasRecordProblems
				? "Manual follow-up needed. Review the flags and contact the issuing institution if a discrepancy remains."
				: comparison
					? "The supplied record is consistent with the compared claims. Check the export’s source and the original files before deciding."
					: "Document checks finished. Compare with an authorized registrar export or confirm details with the institution before deciding.";
	return (
		<section className="evidence-packet">
			<h3>Sentinel evidence review</h3>
			{packet ? (
				<>
					<p>
						{packet.institution} · {packet.term}
					</p>
					<p>Student number {packet.student_number}</p>
					<p>
						{packet.grade_status === "reported"
							? `Semester GPA ${packet.sgpa} · Cumulative GPA ${packet.cgpa} · Scale ${packet.scale}`
							: packet.grade_status === "pending"
								? "Grades pending"
								: "Record uses a different grading system"}
					</p>
				</>
			) : (
				<p>
					This submission has one legacy upload. Request the complete evidence
					packet before verification.
				</p>
			)}
			{files.map((file) => (
				<div key={file.path}>
					<strong>{file.label}</strong>
					{!packet && (
						<EvidenceCheck db={db} bucket={bucket} path={file.path} />
					)}
					<button
						type="button"
						onClick={async () => {
							setFeedback("");
							const { data, error } = await db.storage
								.from(bucket)
								.createSignedUrl(file.path, 60);
							if (error) setFeedback("Could not open the private document.");
							else
								setPreview({
									label: file.label,
									url: data.signedUrl,
									image: /\.(?:jpe?g|png)$/i.test(file.path),
								});
						}}
					>
						{" "}
						{packet
							? `Open ${file.label.toLowerCase()}`
							: applicantRole === "student"
								? "Open private student evidence"
								: "Open private evidence"}
					</button>
				</div>
			))}
			{packet && (
				<>
					<p role="status">
						<strong>Sentinel assessment</strong> {summary}
					</p>
					<p>
						Sentinel reads images and the first two PDF pages on this computer.
						Check detected differences and inspect the original documents before
						deciding.
					</p>
					<button type="button" disabled={busy} onClick={() => void analyze()}>
						{busy ? "Reading evidence…" : "Analyze uploaded evidence"}
					</button>
					{!busy && findings.length > 0 && (
						<p>
							{findings.filter((finding) => finding.needsReview).length} of{" "}
							{files.length} documents need follow-up ·{" "}
							{comparison
								? `${comparison.fields.filter((field) => field.result === "Matches").length} of ${comparison.fields.length} registrar fields match`
								: "Registrar confirmation pending"}
						</p>
					)}
					{findings.map(({ label, notes, needsReview }) => (
						<div key={label} aria-live="polite">
							<strong>{label}</strong>
							<p>
								{needsReview
									? "Inspect the original and clarify missing or conflicting fields."
									: "Checked fields located. Confirm the issuer and dates."}
							</p>
							<ul>
								{notes.map((note) => (
									<li key={note}>{note}</li>
								))}
							</ul>
						</div>
					))}
					<h4>Compare with university records</h4>
					<p>
						Choose an authorized registrar export. The comparison runs on this
						computer. The registrar or scholarship issuer can confirm
						authenticity.
					</p>
					<label>
						University record export (JSON)
						<input
							type="file"
							accept="application/json,.json"
							onChange={async (event) => {
								const file = event.currentTarget.files?.[0];
								event.currentTarget.value = "";
								setComparison(undefined);
								setFeedback("");
								if (!file) return;
								try {
									if (file.size > maxEvidenceBytes)
										throw new Error(
											"Choose an export under 5 MB that covers this applicant.",
										);
									setComparison(
										compareUniversityRecord(
											readUniversityExport(await file.text()),
											packet,
											name,
											applicantRole,
											award,
											academicStatus,
										),
									);
								} catch (error) {
									setFeedback(
										error instanceof SyntaxError
											? "The university export is not valid JSON."
											: error instanceof Error
												? error.message
												: "The export could not be read.",
									);
								}
							}}
						/>
					</label>
					<p aria-live="polite">
						{comparison?.message ?? "No university record export loaded."}
					</p>
					{comparison?.fields.map(({ label, result }) => (
						<p key={label}>
							<strong>{label}</strong> · {result}
						</p>
					))}
				</>
			)}
			{!!feedback && <p role="status">{feedback}</p>}
			{preview && (
				<dialog
					aria-label={preview.label}
					ref={(element) => {
						if (element && !element.open) element.showModal();
					}}
					onClose={() => setPreview(undefined)}
					className="evidence-preview"
				>
					<header>
						<strong>{preview.label}</strong>
						<button type="button" onClick={() => setPreview(undefined)}>
							Close evidence
						</button>
					</header>
					{preview.image ? (
						<img src={preview.url} alt={preview.label} />
					) : (
						<iframe title={preview.label} src={preview.url} />
					)}
					<a href={preview.url} target="_blank" rel="noreferrer">
						Open document in a separate tab
					</a>
				</dialog>
			)}
		</section>
	);
}
