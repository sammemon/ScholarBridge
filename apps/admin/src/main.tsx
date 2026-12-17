import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient, type Session } from "@supabase/supabase-js";
import Operations from "./Operations";
import StudentEvidence from "./StudentEvidence";
import EvidencePacketReview from "./EvidencePacketReview";
import type { EvidencePacket } from "../../../packages/verification/evidence";
import AdminAuth from "./AdminAuth";
import "./style.css";
const url = import.meta.env.VITE_SUPABASE_URL,
	key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
type Application = {
	user_id: string;
	biography: string;
	scholarship: string;
	evidence_path: string;
	verification_packet?: EvidencePacket | null;
	profiles?: { full_name: string } | null;
	status: string;
	reason: string | null;
	onboarding_details?: Record<string, string>;
};
function Review({ session }: { session: Session }) {
	const [rows, setRows] = useState<Application[]>([]),
		[name, setName] = useState(""),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false),
		[reasons, setReasons] = useState<Record<string, string>>({}),
		[revision, setRevision] = useState(0);
	useEffect(() => {
		let active = true;
		(async () => {
			const profile = await db!
				.from("profiles")
				.select("role,full_name")
				.eq("id", session.user.id)
				.single();
			if (!active) return;
			if (profile.error || profile.data?.role !== "admin") {
				setMessage("Administrator access required.");
				return;
			}
			setName(profile.data.full_name);
			const result = await db!
				.from("mentor_applications")
				.select("*,profiles!mentor_applications_user_id_fkey(full_name)")
				.order("status");
			if (active) {
				if (result.error) setMessage(result.error.message);
				else setRows(result.data);
			}
		})();
		return () => {
			active = false;
		};
	}, [session.user.id, revision]);
	async function review(row: Application, status: string) {
		setBusy(true);
		try {
			const reason = reasons[row.user_id]?.trim();
			if (!reason) throw new Error("Record a reason for this decision.");
			const { data, error } = await db!
				.from("mentor_applications")
				.update({ status, reason })
				.eq("user_id", row.user_id)
				.eq("status", row.status)
				.select("user_id");
			if (error) throw error;
			if (!data.length)
				throw new Error(
					"This case has changed. Refresh to view the latest decision.",
				);
			setRevision((v) => v + 1);
			setMessage("Decision recorded.");
		} catch (e) {
			setMessage(e instanceof Error ? e.message : "Review failed.");
		} finally {
			setBusy(false);
		}
	}
	return (
		<>
			<header>
				<h1>ScholarBridge Administration</h1>
				<button type="button" onClick={() => db!.auth.signOut()}>
					Sign out
				</button>
			</header>
			<p>{name}</p>
			<p role="status">{message}</p>
			{name && (
				<>
					<Operations db={db!} />
					<StudentEvidence db={db!} />
					<h2 id="mentor-review">Mentor verification</h2>
					<button type="button" onClick={() => setRevision((v) => v + 1)}>
						Refresh cases
					</button>
					{!rows.length && <p>No applications to display.</p>}
				</>
			)}
			{rows.map((r) => (
				<article key={r.user_id}>
					<small>{r.status.replaceAll("_", " ")}</small>
					<h2>{r.scholarship}</h2>
					<p>{r.biography}</p>
					{!!r.onboarding_details &&
						Object.keys(r.onboarding_details).length > 0 && (
							<dl>
								{Object.entries(r.onboarding_details)
									.filter(([label]) => label !== "Professional biography")
									.map(([label, value]) => (
										<React.Fragment key={label}>
											<dt>{label}</dt>
											<dd>{value}</dd>
										</React.Fragment>
									))}
							</dl>
						)}
					<p>{r.reason}</p>
					{db && (
						<EvidencePacketReview
							key={r.evidence_path}
							db={db}
							applicantRole="mentor"
							path={r.evidence_path}
							packet={r.verification_packet}
							name={r.profiles?.full_name}
							academicStatus={r.onboarding_details?.["Graduation status"]}
							award={{
								scholarship: r.scholarship,
								year: r.onboarding_details?.["Award year"],
							}}
						/>
					)}
					<label>
						Decision reason
						<textarea
							value={reasons[r.user_id] || ""}
							onChange={(e) =>
								setReasons({ ...reasons, [r.user_id]: e.target.value })
							}
						/>
					</label>
					{["approved", "additional_information", "rejected", "suspended"]
						.filter((v) => v !== r.status)
						.map((v) => (
							<button
								type="button"
								key={v}
								disabled={busy || (v === "approved" && !r.verification_packet)}
								onClick={() => review(r, v)}
							>
								{
									{
										approved: "Approve",
										additional_information: "Request more evidence",
										rejected: "Reject",
										suspended: "Suspend",
									}[v]
								}
							</button>
						))}
				</article>
			))}
		</>
	);
}
function App() {
	const [session, setSession] = useState<Session | null>(null);
	useEffect(() => {
		const sub = db?.auth.onAuthStateChange((_e, s) => setSession(s));
		return () => sub?.data.subscription.unsubscribe();
	}, []);
	return (
		<main>
			<div className="brand">
				ScholarBridge <span>Administration</span>
			</div>
			{!db || !url || !key ? (
				<>
					<h1>Connect the dashboard</h1>
					<p>
						Set the public Supabase URL and key in the dashboard environment.
					</p>
				</>
			) : session ? (
				<Review key={session.user.id} session={session} />
			) : (
				<AdminAuth db={db} url={url} publicKey={key} />
			)}
		</main>
	);
}
createRoot(document.getElementById("root")!).render(
	<React.StrictMode>
		<App />
	</React.StrictMode>,
);
