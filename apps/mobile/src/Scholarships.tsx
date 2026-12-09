import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Linking,
	Pressable,
	Text,
	View,
} from "react-native";
import Eligibility from "./Eligibility";
import type { ControlState } from "./EntryDesign";
import { Card, IconTile, t } from "./Shell";
import { db } from "./client";
import { color } from "./palette";
import { Action, Field } from "./ui";

const stages = [
	["saved", "Saved"],
	["preparing", "Preparing"],
	["submitted", "Submitted"],
	["decided", "Decision received"],
] as const;

type Stage = (typeof stages)[number][0];
type Application = {
	scholarship_id: string;
	status: Stage;
	target_date: string | null;
};
type Scholarship = {
	id: string;
	title: string;
	country: string | null;
	degree: string;
	field: string | null;
	funding: string | null;
	deadline: string | null;
	requirements: string;
	checked_on: string;
	source: string;
};

function shortDate(date: string) {
	return new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(`${date}T00:00:00Z`));
}

export default function Scholarships({
	view = "catalogue",
}: {
	view?: "catalogue" | "plan";
}) {
	const [catalogue, setCatalogue] = useState<Scholarship[]>([]);
	const [applications, setApplications] = useState<Application[]>([]);
	const [query, setQuery] = useState("");
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState(false);
	const [revision, setRevision] = useState(0);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [editor, setEditor] = useState<{ id: string; date: string }>();
	const plan = view === "plan";

	useEffect(() => {
		if (!db) return;
		let active = true;
		setLoading(true);
		setLoadError(false);
		Promise.all([
			db
				.from("scholarships")
				.select(
					"id,title,country,degree,field,funding,deadline,requirements,checked_on,source",
				)
				.eq("published", true)
				.order("title"),
			db
				.from("scholarship_applications")
				.select("scholarship_id,status,target_date"),
		])
			.then(
				([catalogue, applications]) => {
					if (!active) return;
					if (catalogue.error || applications.error) setLoadError(true);
					else {
						setCatalogue(catalogue.data);
						setApplications(applications.data as Application[]);
					}
				},
				() => {
					if (active) setLoadError(true);
				},
			)
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [revision]);

	async function change(
		id: string,
		next: Partial<Pick<Application, "status" | "target_date">> | null,
	) {
		if (!db || busy) return;
		setBusy(true);
		setMessage("");
		try {
			const existing = applications.some((item) => item.scholarship_id === id);
			if (next === null) {
				const { error } = await db
					.from("scholarship_applications")
					.delete()
					.eq("scholarship_id", id);
				if (error) throw error;
				setApplications((items) =>
					items.filter((item) => item.scholarship_id !== id),
				);
			} else {
				const result = existing
					? await db
							.from("scholarship_applications")
							.update(next)
							.eq("scholarship_id", id)
							.select("scholarship_id,status,target_date")
							.single()
					: await db.from("scholarship_applications").upsert(
							{ scholarship_id: id },
							{
								onConflict: "user_id,scholarship_id",
								ignoreDuplicates: true,
							},
						);
				if (result.error) throw result.error;
				if (existing) {
					const updated = result.data as Application;
					setApplications((items) =>
						items.map((item) => (item.scholarship_id === id ? updated : item)),
					);
				} else {
					setRevision((value) => value + 1);
				}
			}
			setEditor(undefined);
		} catch {
			setMessage("Couldn’t update your plan. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	const savedById = new Map(
		applications.map((item) => [item.scholarship_id, item]),
	);
	const search = query.trim().toLowerCase();
	const rows = plan
		? applications
				.map((application) => ({
					id: application.scholarship_id,
					scholarship: catalogue.find(
						(item) => item.id === application.scholarship_id,
					),
					application,
				}))
				.sort(
					(first, second) =>
						(first.application.target_date ?? "9999").localeCompare(
							second.application.target_date ?? "9999",
						) ||
						(first.scholarship?.title ?? "").localeCompare(
							second.scholarship?.title ?? "",
						),
				)
		: catalogue
				.filter((item) =>
					[item.title, item.degree, item.country, item.field].some((value) =>
						value?.toLowerCase().includes(search),
					),
				)
				.map((scholarship) => ({
					id: scholarship.id,
					scholarship,
					application: savedById.get(scholarship.id),
				}));

	if (loading)
		return (
			<ActivityIndicator
				accessibilityLabel="Loading scholarships"
				color={color.accent}
			/>
		);
	if (loadError)
		return (
			<Card>
				<Text style={t.body}>Scholarships are temporarily unavailable.</Text>
				<Action
					label="Retry"
					onPress={() => setRevision((value) => value + 1)}
				/>
			</Card>
		);

	return (
		<>
			{plan ? (
				<Text accessibilityRole="header" style={t.cardTitle}>
					Tracked applications
				</Text>
			) : (
				<Field
					label="Search by scholarship, country or degree"
					value={query}
					change={setQuery}
				/>
			)}
			{!!message && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
			)}
			{!rows.length && (
				<Card>
					<Text style={t.body}>
						{plan
							? "Add a scholarship from Explore to start tracking an application."
							: search
								? "No scholarships match your search."
								: "No scholarships are published yet."}
					</Text>
				</Card>
			)}
			{rows.map(({ id, scholarship, application }) => (
				<Card key={id}>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
						<IconTile icon={plan ? "bookmark-outline" : "school-outline"} />
						<Text style={[t.cardTitle, { flex: 1 }]}>
							{scholarship?.title ?? "Unlisted scholarship"}
						</Text>
					</View>
					{scholarship && (
						<Text style={t.eyebrow}>
							{[scholarship.degree, scholarship.country]
								.filter(Boolean)
								.join(" · ")}
						</Text>
					)}
					{!plan && scholarship && (
						<>
							{!!scholarship.funding && (
								<Text style={t.body}>{scholarship.funding}</Text>
							)}
							<Text style={t.body}>{scholarship.requirements}</Text>
							<Text style={t.body}>
								{scholarship.deadline
									? `Published deadline ${shortDate(scholarship.deadline)}`
									: "Check the official source for deadlines."}
							</Text>
							<Text style={t.eyebrow}>
								Source checked {shortDate(scholarship.checked_on)}
							</Text>
							{scholarship.source.endsWith("/erasmus-mundus-joint-masters") && (
								<Eligibility />
							)}
						</>
					)}
					{plan && application && (
						<>
							<View style={t.row}>
								{stages.map(([value, label]) => (
									<Pressable
										key={value}
										accessibilityRole="button"
										accessibilityState={{
											selected: application.status === value,
											disabled: busy,
										}}
										disabled={busy}
										onPress={() => {
											if (application.status !== value)
												void change(id, { status: value });
										}}
										style={({ hovered, pressed }: ControlState) => [
											t.chip,
											(hovered || pressed || application.status === value) &&
												t.selected,
										]}
									>
										<Text style={t.body}>{label}</Text>
									</Pressable>
								))}
							</View>
							{editor?.id === id ? (
								<>
									<Field
										label="Target date (YYYY-MM-DD)"
										value={editor.date}
										change={(date) => setEditor({ id, date })}
										maxLength={10}
									/>
									<Action
										label="Save target date"
										disabled={busy}
										onPress={() => {
											const value = editor.date.trim();
											if (value) {
												const date = new Date(`${value}T00:00:00Z`);
												if (
													!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
													value.startsWith("0000") ||
													Number.isNaN(date.getTime()) ||
													date.toISOString().slice(0, 10) !== value
												) {
													setMessage(
														"Enter a valid date in YYYY-MM-DD format.",
													);
													return;
												}
											}
											void change(id, { target_date: value || null });
										}}
									/>
									<Action
										label="Cancel"
										tone="light"
										disabled={busy}
										onPress={() => {
											setEditor(undefined);
											setMessage("");
										}}
									/>
								</>
							) : (
								<Action
									label={
										application.target_date
											? `Target date · ${shortDate(application.target_date)}`
											: "Set a target date"
									}
									tone="light"
									disabled={busy}
									onPress={() =>
										setEditor({ id, date: application.target_date ?? "" })
									}
								/>
							)}
						</>
					)}
					{scholarship && (
						<Action
							label="Open official source"
							tone="light"
							onPress={() => {
								Linking.openURL(scholarship.source).catch(() =>
									setMessage("Couldn’t open the official source."),
								);
							}}
						/>
					)}
					{!application || plan ? (
						<Action
							label={plan ? "Remove from plan" : "Add to my plan"}
							tone={plan ? "light" : "primary"}
							disabled={busy}
							onPress={() => change(id, plan ? null : {})}
						/>
					) : (
						<Text style={t.eyebrow}>In your plan</Text>
					)}
				</Card>
			))}
		</>
	);
}
