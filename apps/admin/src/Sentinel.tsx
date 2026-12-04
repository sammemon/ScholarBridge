import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
type Brief = {
	guidance: string;
	uncertainty: string;
	sources: { id: string; source: string; title: string }[];
};
export default function Sentinel({
	db,
	counts,
}: {
	db: SupabaseClient;
	counts: Record<string, number>;
}) {
	const [brief, setBrief] = useState<Brief | null>(null),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
	async function generate() {
		setBusy(true);
		setMessage("");
		try {
			const session = await db.auth.getSession();
			if (!session.data.session)
				throw Error("Sign in again to request a briefing.");
			const endpoint = import.meta.env.VITE_API_URL;
			if (!endpoint)
				throw Error("Configure the dashboard API URL to request a briefing.");
			const question =
				"Summarize these platform queue counts and suggest a review order. Identify published scholarship records that may need a source recheck. Distinguish recommendations from observations. Queue counts: " +
				JSON.stringify(counts);
			const response = await fetch(endpoint + "/v1/assistant", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: "Bearer " + session.data.session.access_token,
				},
				body: JSON.stringify({ question, consent: true }),
			});
			const result = await response.json();
			if (!response.ok) throw Error(result.error || "Briefing unavailable.");
			setBrief(result);
		} catch (error) {
			setMessage(
				error instanceof Error ? error.message : "Briefing unavailable.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<details>
			<summary>AI Sentinel briefing</summary>
			<p>
				Send the displayed queue counts and published scholarship records to the
				configured AI provider for a suggested review order.
			</p>
			<button
				type="button"
				onClick={generate}
				disabled={busy || !Object.keys(counts).length}
			>
				{busy ? "Preparing briefing…" : "Send counts and request briefing"}
			</button>
			<p role="status">{message}</p>
			{brief && (
				<article>
					<h3>Suggested review order</h3>
					<p>{brief.guidance}</p>
					<p>{brief.uncertainty}</p>
					{brief.sources.map((s) => (
						<p key={s.id}>
							<a href={s.source}>{s.title}</a>
						</p>
					))}
				</article>
			)}
		</details>
	);
}
