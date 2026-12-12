import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { admin } from "./adminStyles";
import { color } from "./palette";
import { Action, Field } from "./ui";

const sections = ["Reports", "Audit history", "Catalogue"] as const;
const catalogueFields = [
	["title", "Programme title"],
	["degree", "Degree level"],
	["country", "Country (optional)"],
	["funding", "Funding (optional)"],
	["requirements", "Requirements"],
	["source", "Official HTTPS source"],
	["checked_on", "Verified date (YYYY-MM-DD)"],
] as const;
type Report = {
	id: string;
	post_id: string;
	reason: string;
	post: { title: string; body: string; hidden: boolean } | null;
};
type Audit = {
	id: number;
	status: string;
	reason: string;
	reviewed_at: string;
	mentor_id: string;
	reviewer: string;
};

export default function AdminOperations({ db }: { db: SupabaseClient }) {
	const [section, setSection] = useState<(typeof sections)[number]>("Reports");
	const [reports, setReports] = useState<Report[]>([]);
	const [audit, setAudit] = useState<Audit[]>([]);
	const [expanded, setExpanded] = useState<string | null>(null);
	const [draft, setDraft] = useState<Record<string, string>>({});
	const [confirm, setConfirm] = useState(false);
	const [revision, refresh] = useState(0);
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [loadFailed, setLoadFailed] = useState(false);
	useEffect(() => {
		if (section === "Catalogue") return;
		let active = true;
		setLoading(true);
		setLoadFailed(false);
		async function load() {
			if (section === "Reports") {
				const { data, error } = await db
					.from("reports")
					.select("id,post_id,reason,post:posts(title,body,hidden)")
					.eq("resolved", false)
					.order("id")
					.limit(50);
				if (error) throw error;
				if (active) setReports(data as unknown as Report[]);
			} else {
				const { data, error } = await db
					.from("review_history")
					.select("id,status,reason,reviewed_at,mentor_id,reviewer")
					.order("reviewed_at", { ascending: false })
					.limit(50);
				if (error) throw error;
				if (active) setAudit(data);
			}
		}
		void load()
			.catch(() => {
				if (active) setLoadFailed(true);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [db, section, revision]);

	async function action(job: () => Promise<void>) {
		setBusy(true);
		setMessage("");
		try {
			await job();
		} catch (error) {
			setMessage(
				error instanceof Error
					? error.message
					: "Could not save the change. Try again.",
			);
		} finally {
			setBusy(false);
		}
	}
	async function moderate(report: Report, hide: boolean) {
		await action(async () => {
			const { data, error } = hide
				? await db
						.from("posts")
						.update({ hidden: true })
						.eq("id", report.post_id)
						.eq("hidden", false)
						.select("id")
				: await db
						.from("reports")
						.update({ resolved: true })
						.eq("id", report.id)
						.eq("resolved", false)
						.select("id");
			if (error) throw error;
			setMessage(
				data.length
					? hide
						? "Post hidden."
						: "Report resolved."
					: "This report changed. The list has been refreshed.",
			);
			refresh((value) => value + 1);
		});
	}
	async function publish() {
		await action(async () => {
			const values = Object.fromEntries(
				catalogueFields.map(([key]) => [key, draft[key]?.trim() || null]),
			);
			if (
				!values.title ||
				!values.degree ||
				!values.requirements ||
				!values.source ||
				!values.checked_on
			)
				throw new Error("Complete all required fields.");
			let source: URL;
			try {
				source = new URL(values.source);
			} catch {
				throw new Error("Enter a valid official HTTPS source.");
			}
			if (
				source.protocol !== "https:" ||
				!source.hostname ||
				source.username ||
				source.password
			)
				throw new Error("Enter a valid official HTTPS source.");
			const date = new Date(`${values.checked_on}T00:00:00Z`);
			if (
				!/^\d{4}-\d{2}-\d{2}$/.test(values.checked_on) ||
				Number.isNaN(date.valueOf()) ||
				date.toISOString().slice(0, 10) !== values.checked_on
			)
				throw new Error("Enter a valid verified date in YYYY-MM-DD format.");
			const { error } = await db
				.from("scholarships")
				.upsert({ ...values, published: true }, { onConflict: "title" });
			if (error) throw error;
			setDraft({});
			setConfirm(false);
			setMessage("Programme published.");
		});
	}
	return (
		<>
			<Text accessibilityRole="header" style={admin.title}>
				Operations
			</Text>
			<View style={admin.row}>
				{sections.map((option) => (
					<Action
						key={option}
						label={option}
						disabled={busy}
						tone={section === option ? "primary" : "light"}
						onPress={() => {
							setSection(option);
							setMessage("");
						}}
					/>
				))}
			</View>
			{!!message && (
				<Text accessibilityLiveRegion="polite" style={admin.body}>
					{message}
				</Text>
			)}
			{section === "Catalogue" ? (
				<View style={admin.card}>
					<Text style={admin.heading}>Publish a verified programme</Text>
					<Text style={admin.body}>
						A matching programme title updates its existing record. Verify the
						details with the official provider first.
					</Text>
					{catalogueFields.map(([key, label]) => (
						<Field
							key={key}
							label={label}
							value={draft[key] ?? ""}
							multiline={key === "requirements"}
							change={(value) => {
								setConfirm(false);
								setDraft((previous) => ({ ...previous, [key]: value }));
							}}
						/>
					))}
					<Action
						label={
							busy
								? "Publishing…"
								: confirm
									? "Confirm publication"
									: "Publish programme"
						}
						disabled={busy}
						onPress={() => {
							if (confirm) void publish();
							else setConfirm(true);
						}}
					/>
				</View>
			) : (
				<>
					{loading ? (
						<ActivityIndicator
							accessibilityLabel={`Loading ${section.toLowerCase()}`}
							color={color.accent}
						/>
					) : loadFailed ? (
						<Text style={admin.body}>
							Could not load this section. Try refreshing.
						</Text>
					) : section === "Reports" ? (
						<>
							{!reports.length && (
								<Text style={admin.body}>No open community reports.</Text>
							)}
							{reports.map((report) => (
								<View key={report.id} style={admin.card}>
									<Text style={admin.status}>
										{report.post?.hidden ? "Post hidden" : "Open report"}
									</Text>
									<Text style={admin.heading}>
										{report.post?.title || "Reported post"}
									</Text>
									<Text style={admin.body}>{report.reason}</Text>
									{expanded === report.id && report.post && (
										<Text selectable style={admin.body}>
											{report.post.body}
										</Text>
									)}
									<View style={admin.row}>
										{report.post && (
											<Action
												label={
													expanded === report.id ? "Close post" : "Read post"
												}
												tone="light"
												onPress={() =>
													setExpanded(expanded === report.id ? null : report.id)
												}
											/>
										)}
										{expanded === report.id &&
											report.post &&
											!report.post.hidden && (
												<Action
													label="Hide post"
													disabled={busy}
													tone="light"
													onPress={() => void moderate(report, true)}
												/>
											)}
										<Action
											label="Resolve report"
											disabled={busy}
											tone="light"
											onPress={() => void moderate(report, false)}
										/>
									</View>
								</View>
							))}
						</>
					) : (
						<>
							<Text style={admin.body}>
								Most recent mentor verification changes.
							</Text>
							{!audit.length && (
								<Text style={admin.body}>
									No mentor decisions recorded yet.
								</Text>
							)}
							{audit.map((item) => (
								<View key={item.id} style={admin.card}>
									<Text style={admin.status}>
										{item.status.replaceAll("_", " ")}
									</Text>
									<Text style={admin.body}>
										{new Date(item.reviewed_at).toLocaleString()}
									</Text>
									<Text style={admin.label}>{item.reason}</Text>
									<Text selectable style={admin.body}>
										Mentor {item.mentor_id}
										{"\n"}Reviewer {item.reviewer}
									</Text>
								</View>
							))}
						</>
					)}
					<Action
						label="Refresh"
						tone="light"
						disabled={loading || busy}
						onPress={() => refresh((value) => value + 1)}
					/>
				</>
			)}
		</>
	);
}
