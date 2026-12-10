import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

const signatures = [
	{ label: "PDF", format: "application/pdf", bytes: [37, 80, 68, 70, 45] },
	{ label: "JPEG", format: "image/jpeg", bytes: [255, 216, 255] },
	{
		label: "PNG",
		format: "image/png",
		bytes: [137, 80, 78, 71, 13, 10, 26, 10],
	},
];

export default function EvidenceCheck({
	db,
	bucket,
	path,
}: {
	db: SupabaseClient;
	bucket: "student-evidence" | "mentor-evidence";
	path: string;
}) {
	const [busy, setBusy] = useState(false);
	const [result, setResult] = useState("");
	async function check() {
		setBusy(true);
		setResult("");
		try {
			const { data, error } = await db.storage.from(bucket).download(path);
			if (error) throw error;
			if (!data.size || data.size > 5 * 1024 * 1024) {
				setResult("File check failed. The document is empty or exceeds 5 MB.");
				return;
			}
			const header = new Uint8Array(await data.slice(0, 8).arrayBuffer());
			const signature = signatures.find(({ bytes }) =>
				bytes.every((byte, index) => byte === header[index]),
			);
			if (!signature || (data.type && data.type !== signature.format)) {
				setResult(
					"File check failed. The file signature and document format need review.",
				);
				return;
			}
			setResult(
				`${signature.label} format verified. Open the evidence to check the identity, institution, dates, and claims before recording a decision.`,
			);
		} catch {
			setResult(
				"The private file could not be read. Try again before making a decision.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<div>
			<button type="button" onClick={check} disabled={busy}>
				{busy ? "Checking file…" : "Run evidence file check"}
			</button>
			{result && <p role="status">{result}</p>}
		</div>
	);
}
