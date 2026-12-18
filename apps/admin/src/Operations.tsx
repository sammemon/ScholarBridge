import Sentinel from "./Sentinel";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
type Case = { id: string; post_id: string; reason: string; resolved: boolean };
type Log = {
	id: number;
	mentor_id: string;
	reviewer: string;
	status: string;
	reviewed_at: string;
	reason: string;
};
export default function Operations({ db }: { db: SupabaseClient }) {
	const [reports, setReports] = useState<Case[]>([]),
		[history, setHistory] = useState<Log[]>([]),
		[revision, refresh] = useState(0),
		[message, setMessage] = useState(""),
		[counts, setCounts] = useState<Record<string, number>>({});
	useEffect(() => {
		let live = true;
		(async () => {
			const [r, h, p, a, students] = await Promise.all([
				db.from("reports").select("*").eq("resolved", false),
				db
					.from("review_history")
					.select("*")
					.order("reviewed_at", { ascending: false })
					.limit(50),
				db.from("profiles").select("*", { count: "exact", head: true }),
				db
					.from("mentor_applications")
					.select("*", { count: "exact", head: true })
					.eq("status", "submitted"),
				db
					.from("student_verifications")
					.select("id", { count: "exact", head: true })
					.eq("status", "submitted"),
			]);
			if (!live) return;
			const error = r.error || h.error || p.error || a.error || students.error;
			if (error) {
				setMessage(error.message);
				return;
			}
			setReports(r.data || []);
			setHistory(h.data || []);
			setCounts({
				Accounts: p.count || 0,
				"Mentor reviews": a.count || 0,
				"Student reviews": students.count || 0,
				"Open reports": r.data?.length || 0,
			});
		})();
		return () => {
			live = false;
		};
	}, [db, revision]);
	return (
		<section>
			<h2>Platform overview</h2>
			<Sentinel
				db={db}
				students={counts["Student reviews"]}
				mentors={counts["Mentor reviews"]}
			/>
			<p>
				{Object.entries(counts)
					.map(([k, v]) => k + " · " + v)
					.join("　")}
			</p>
			<button type="button" onClick={() => refresh((v) => v + 1)}>
				Refresh overview
			</button>
			<p role="status">{message}</p>
			<details>
				<summary>Scholarship catalogue</summary>
				<form
					onSubmit={async (e) => {
						e.preventDefault();
						const form = e.currentTarget;
						const values = Object.fromEntries(new FormData(form));
						const r = await db
							.from("scholarships")
							.upsert({ ...values, published: true }, { onConflict: "title" });
						setMessage(r.error?.message || "Catalogue record saved.");
						if (!r.error) form.reset();
					}}
				>
					<h3>Publish or update a verified programme</h3>
					{[
						"title",
						"degree",
						"country",
						"funding",
						"requirements",
						"source",
						"checked_on",
					].map((k) => (
						<label key={k}>
							{k.replace("_", " ")}
							<input
								name={k}
								required={!["country", "funding"].includes(k)}
								type={
									k === "source" ? "url" : k === "checked_on" ? "date" : "text"
								}
							/>
						</label>
					))}
					<button type="submit">Save verified record</button>
				</form>
			</details>
			<details>
				<summary>Community reports ({reports.length})</summary>
				{reports.map((r) => (
					<article key={r.id}>
						<p>{r.reason}</p>
						<button
							type="button"
							onClick={async () => {
								const post = await db
									.from("posts")
									.select("title,body")
									.eq("id", r.post_id)
									.single();
								setMessage(
									post.error?.message ||
										post.data?.title + " · " + post.data?.body,
								);
							}}
						>
							Read reported post
						</button>
						<button
							type="button"
							onClick={async () => {
								const result = await db
									.from("posts")
									.update({ hidden: true })
									.eq("id", r.post_id);
								setMessage(result.error?.message || "Post hidden.");
							}}
						>
							Hide post
						</button>
						<button
							type="button"
							onClick={async () => {
								const result = await db
									.from("reports")
									.update({ resolved: true })
									.eq("id", r.id);
								setMessage(result.error?.message || "Report resolved.");
								refresh((v) => v + 1);
							}}
						>
							Resolve report
						</button>
					</article>
				))}
			</details>
			<details>
				<summary>Verification audit trail</summary>
				{history.map((h) => (
					<p key={h.id}>
						{h.reviewed_at} · {h.status} · {h.reason}
						<br />
						Mentor {h.mentor_id} · Reviewer {h.reviewer}
					</p>
				))}
			</details>
		</section>
	);
}
