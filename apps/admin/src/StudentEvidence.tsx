import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EvidencePacket } from "../../../packages/verification/evidence";
import EvidencePacketReview from "./EvidencePacketReview";

type Review = {
	id: string;
	user_id: string;
	institution: string;
	academic_status: string;
	evidence_path: string;
	verification_packet: EvidencePacket | null;
	status: string;
	reason: string | null;
	profiles: { full_name: string } | null;
};
const decisions = [
	["approved", "Verify"],
	["changes_requested", "Request new evidence"],
	["rejected", "Reject"],
] as const;
export default function StudentEvidence({ db }: { db: SupabaseClient }) {
	const [rows, setRows] = useState<Review[]>([]);
	const [reasons, setReasons] = useState<Record<string, string>>({});
	const [decisionMessages, setDecisionMessages] = useState<
		Record<string, string>
	>({});
	const [status, setStatus] = useState("");
	const [revision, refresh] = useState(0);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		let active = true;
		db.from("student_verifications")
			.select(
				"id,user_id,institution,academic_status,evidence_path,verification_packet,status,reason,profiles!student_verifications_user_id_fkey(full_name)",
			)
			.eq("status", "submitted")
			.order("created_at")
			.limit(50)
			.then(({ data, error }) => {
				if (!active) return;
				if (error)
					setStatus("Student verification queue unavailable: " + error.message);
				else setRows((data ?? []) as unknown as Review[]);
			});
		return () => {
			active = false;
		};
	}, [db, revision]);
	async function decide(row: Review, result: (typeof decisions)[number][0]) {
		if (busy) return;
		const showDecision = (message: string) =>
			setDecisionMessages((current) => ({ ...current, [row.id]: message }));
		const reason = reasons[row.id]?.trim();
		if (!reason) {
			showDecision(
				"Enter a reason before recording a decision for this student.",
			);
			return;
		}
		setBusy(true);
		showDecision("");
		try {
			const response = await db
				.from("student_verifications")
				.update({ status: result, reason })
				.eq("id", row.id)
				.eq("status", "submitted")
				.select("id");
			if (response.error) throw new Error(response.error.message);
			if (!response.data.length)
				throw new Error(
					"The application has already changed. Refresh the queue.",
				);
			setStatus("Student verification decision saved.");
			setRows((current) => current.filter((item) => item.id !== row.id));
			refresh((value) => value + 1);
		} catch (error) {
			showDecision(
				error instanceof Error
					? error.message
					: "Could not record the decision.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<section id="student-review">
			<h2>Student verification</h2>
			<p role="status">{status}</p>
			<button type="button" onClick={() => refresh((value) => value + 1)}>
				Refresh student evidence
			</button>
			{rows.length === 0 && <p>No student submissions awaiting review.</p>}
			{rows.map((row) => (
				<article key={row.id}>
					<h3>{row.profiles?.full_name || "Student applicant"}</h3>
					<p>
						{row.institution} · {row.academic_status}
					</p>
					<EvidencePacketReview
						key={row.evidence_path}
						db={db}
						applicantRole="student"
						path={row.evidence_path}
						packet={row.verification_packet}
						name={row.profiles?.full_name}
						academicStatus={row.academic_status}
					/>
					<label>
						Student verification reason{" "}
						<textarea
							maxLength={3000}
							value={reasons[row.id] || ""}
							onChange={(event) =>
								setReasons((previous) => ({
									...previous,
									[row.id]: event.target.value,
								}))
							}
						/>
					</label>
					{!row.verification_packet && (
						<p>
							Approval requires a separate university ID and academic record.
							Choose Request new evidence and tell the student which documents
							to upload.
						</p>
					)}
					{decisions.map(([value, label]) => (
						<button
							type="button"
							key={value}
							disabled={
								busy || (value === "approved" && !row.verification_packet)
							}
							onClick={() => decide(row, value)}
						>
							{label}
						</button>
					))}
					<p role="status">{decisionMessages[row.id]}</p>
				</article>
			))}
		</section>
	);
}
