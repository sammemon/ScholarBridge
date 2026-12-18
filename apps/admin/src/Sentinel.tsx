import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScholarMindRun } from "../../api/src/scholarMind";

export default function Sentinel({
	db,
	students,
	mentors,
}: {
	db: SupabaseClient;
	students?: number;
	mentors?: number;
}) {
	const [run, setRun] = useState<ScholarMindRun>();
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const endpoint = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "");
	async function reviewQueue() {
		if (!endpoint || busy) return;
		setBusy(true);
		setMessage("");
		try {
			const { data } = await db.auth.getSession();
			if (!data.session)
				throw new Error("Sign in again to load the verification queue.");
			const response = await fetch(`${endpoint}/v1/assistant/workspace`, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${data.session.access_token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ intent: "verification-queue" }),
				signal: AbortSignal.timeout(13000),
			});
			const report = await response.json().catch(() => null);
			if (!response.ok || !report?.cards)
				throw new Error(
					"The ScholarMind queue report is unavailable on this server.",
				);
			setRun(report);
		} catch (error) {
			setMessage(
				error instanceof Error ? error.message : "The queue is unavailable.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="sentinel-console" aria-labelledby="sentinel-title">
			<h2 id="sentinel-title">Sentinel verification workspace</h2>
			<p>
				Run Sentinel in a student or mentor case. It reads the uploaded
				documents, flags discrepancies, and compares declared details with an
				authorized registrar export when one is supplied. A reviewer records the
				decision.
			</p>
			<nav aria-label="Verification queues">
				<a href="#student-review">
					Student reviews
					{students === undefined ? "" : ` · ${students} pending`}
				</a>
				<a href="#mentor-review">
					Mentor reviews{mentors === undefined ? "" : ` · ${mentors} pending`}
				</a>
			</nav>
			{endpoint && (
				<button
					type="button"
					disabled={busy}
					onClick={() => void reviewQueue()}
				>
					{busy ? "Checking queues…" : "Run ScholarMind queue review"}
				</button>
			)}
			<div aria-live="polite">
				{message && <p>{message}</p>}
				{run && (
					<>
						<p>{run.summary}</p>
						<ul>
							{run.cards.map((card) => (
								<li key={card.title}>
									{card.title} · {card.description}
								</li>
							))}
						</ul>
					</>
				)}
			</div>
		</section>
	);
}
