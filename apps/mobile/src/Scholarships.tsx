import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Linking,
	Pressable,
	Text,
	View,
} from "react-native";
import Eligibility from "./Eligibility";
import ScholarshipComparison from "./ScholarshipComparison";
import ApplicationChecklist from "./ApplicationChecklist";
import { eligibilityFor } from "../../../packages/matching-engine/eligibility";
import type { ControlState } from "./EntryDesign";
import { Card, IconTile, t } from "./Shell";
import { db } from "./client";
import { color } from "./palette";
import { deadlineReminderTime, shortDate, validDate } from "./dateOnly";
import {
	setDeadlineReminder,
	supportsDeadlineReminders,
	synchronizeDeadlineReminders,
} from "./deadlineReminders";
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
	preparation_checklist: string[];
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

export default function Scholarships({
	view = "catalogue",
	initialQuery = "",
	userId,
	initialApplication,
	openApplication,
	openMentors,
}: {
	view?: "catalogue" | "plan";
	initialQuery?: string;
	userId?: string;
	initialApplication?: string;
	openApplication?: (id: string) => void;
	openMentors?: () => void;
}) {
	const [catalogue, setCatalogue] = useState<Scholarship[]>([]);
	const [applications, setApplications] = useState<Application[]>([]);
	const [query, setQuery] = useState(initialQuery);
	const [filter, setFilter] = useState<"all" | "saved" | "deadline">("all");
	const [compareIds, setCompareIds] = useState<string[]>([]);
	const [comparing, setComparing] = useState(false);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState(false);
	const [revision, setRevision] = useState(0);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [editor, setEditor] = useState<{ id: string; date: string }>();
	const [workspace, setWorkspace] = useState(initialApplication);
	const [reminders, setReminders] = useState<Record<string, string>>({});
	const [checkingReminders, setCheckingReminders] = useState(true);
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
				.select("scholarship_id,status,target_date,preparation_checklist"),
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

	useEffect(() => {
		if (!plan || !userId || !supportsDeadlineReminders || loading || loadError)
			return;
		let active = true;
		const published = new Map(
			catalogue.map((item) => [item.id, item.deadline]),
		);
		const dates: Record<string, string> = {};
		for (const item of applications) {
			const date = trackedDeadline(item, published.get(item.scholarship_id));
			if (date) dates[item.scholarship_id] = date;
		}
		setCheckingReminders(true);
		void synchronizeDeadlineReminders(userId, dates)
			.then(
				(result) => {
					if (active) setReminders(result);
				},
				() => {
					if (active) setMessage("Couldn’t check reminders on this device.");
				},
			)
			.finally(() => {
				if (active) setCheckingReminders(false);
			});
		return () => {
			active = false;
		};
	}, [applications, catalogue, loadError, loading, plan, userId]);

	async function toggleReminder(id: string, date: string) {
		if (!userId || busy || checkingReminders) return;
		const target = reminders[id] ? null : date;
		setBusy(true);
		setMessage("");
		try {
			await setDeadlineReminder(userId, id, target);
			setReminders((current) => {
				const next = { ...current };
				if (target) next[id] = target;
				else delete next[id];
				return next;
			});
		} catch (error) {
			setMessage(
				error instanceof Error
					? error.message
					: "Couldn’t update this reminder on your device.",
			);
		} finally {
			setBusy(false);
		}
	}

	async function change(
		id: string,
		next: Partial<Pick<Application, "status" | "target_date">> | null,
	) {
		if (!db || busy) return false;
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
							.select("scholarship_id,status,target_date,preparation_checklist")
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
			return true;
		} catch {
			setMessage("Couldn’t update your plan. Please try again.");
			return false;
		} finally {
			setBusy(false);
		}
	}

	async function updateChecklist(id: string, step: string, done: boolean) {
		if (!db || busy) return;
		setBusy(true);
		setMessage("");
		try {
			const { data, error } = await db.rpc("set_application_checklist_item", {
				application_id: id,
				item: step,
				completed: done,
			});
			if (error || !Array.isArray(data))
				throw new Error(
					"The application checklist couldn’t be updated. Try again.",
				);
			setApplications((current) =>
				current.map((application) =>
					application.scholarship_id === id
						? { ...application, preparation_checklist: data }
						: application,
				),
			);
		} catch (error) {
			setMessage(
				error instanceof Error
					? error.message
					: "The application checklist couldn’t be updated.",
			);
		} finally {
			setBusy(false);
		}
	}

	const savedById = new Map(
		applications.map((item) => [item.scholarship_id, item]),
	);
	const search = query.trim().toLowerCase();
	const today = new Date();
	const dateKey = [
		today.getFullYear(),
		String(today.getMonth() + 1).padStart(2, "0"),
		String(today.getDate()).padStart(2, "0"),
	].join("-");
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
				.filter((item) => {
					if (filter === "saved") return savedById.has(item.id);
					if (filter === "deadline")
						return !!item.deadline && item.deadline >= dateKey;
					return true;
				})
				.filter((item) =>
					[item.title, item.degree, item.country, item.field].some((value) =>
						value?.toLowerCase().includes(search),
					),
				)
				.sort((first, second) =>
					filter === "deadline"
						? (first.deadline ?? "").localeCompare(second.deadline ?? "") ||
							first.title.localeCompare(second.title)
						: first.title.localeCompare(second.title),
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

	function toggleComparison(id: string) {
		setCompareIds((items) =>
			items.includes(id)
				? items.filter((item) => item !== id)
				: items.length < 3
					? [...items, id]
					: items,
		);
	}
	if (!plan && comparing)
		return (
			<ScholarshipComparison
				items={catalogue.filter(({ id }) => compareIds.includes(id))}
				close={() => setComparing(false)}
				remove={toggleComparison}
			/>
		);

	return (
		<>
			{plan ? (
				<Text accessibilityRole="header" style={t.cardTitle}>
					Tracked applications
				</Text>
			) : (
				<>
					<Field
						label="Search by scholarship, country or degree"
						value={query}
						change={setQuery}
					/>
					<View style={t.row}>
						{(
							[
								["all", "All programmes"],
								["deadline", "Upcoming deadlines"],
								["saved", "Saved"],
							] as const
						).map(([key, label]) => (
							<Action
								key={key}
								label={label}
								tone={filter === key ? "primary" : "light"}
								onPress={() => setFilter(key)}
							/>
						))}
					</View>
					<Text accessibilityLiveRegion="polite" style={t.body}>
						{rows.length} {rows.length === 1 ? "programme" : "programmes"}
					</Text>
					{compareIds.length > 0 && (
						<Action
							label={`Compare selected programmes (${compareIds.length}/3)`}
							tone="light"
							onPress={() => setComparing(true)}
						/>
					)}
				</>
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
							: search || filter !== "all"
								? "No scholarships match your search."
								: "No scholarships are published yet."}
					</Text>
				</Card>
			)}
			{rows.map(({ id, scholarship, application }) => {
				const rule = scholarship
					? eligibilityFor(scholarship.source, scholarship.deadline)
					: null;
				return (
					<Card key={id}>
						<View
							style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
						>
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
								{rule && (
									<Eligibility
										rule={rule}
										scholarship={scholarship.title}
										closed={
											!!scholarship.deadline && scholarship.deadline < dateKey
										}
										nextStep={
											openApplication
												? {
														label: application
															? "Open my application plan"
															: "Save and start an application plan",
														busy,
														run: async () => {
															if (application || (await change(id, {})))
																openApplication(id);
														},
													}
												: undefined
										}
									/>
								)}
								<Action
									label={
										compareIds.includes(id)
											? "Remove from comparison"
											: "Add to comparison"
									}
									tone="light"
									disabled={compareIds.length === 3 && !compareIds.includes(id)}
									onPress={() => toggleComparison(id)}
								/>
							</>
						)}
						{plan && application && (
							<>
								<Action
									label={
										workspace === id
											? "Close application checklist"
											: "Open application checklist"
									}
									tone={workspace === id ? "light" : "primary"}
									onPress={() =>
										setWorkspace(workspace === id ? undefined : id)
									}
								/>
								{workspace === id && (
									<>
										<ApplicationChecklist
											completed={application.preparation_checklist ?? []}
											busy={busy}
											change={(step, done) =>
												void updateChecklist(id, step, done)
											}
											openMentors={openMentors}
											rule={rule}
										/>
										{rule && (
											<Eligibility
												rule={rule}
												scholarship={scholarship?.title}
												closed={
													!!scholarship?.deadline &&
													scholarship.deadline < dateKey
												}
											/>
										)}
									</>
								)}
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
												if (value && !validDate(value)) {
													setMessage(
														"Enter a valid date in YYYY-MM-DD format.",
													);
													return;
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
								{supportsDeadlineReminders && userId && editor?.id !== id && (
									<DeadlineReminder
										application={application}
										publishedDate={scholarship?.deadline}
										scheduled={!!reminders[id]}
										disabled={busy || checkingReminders}
										toggle={(date) => void toggleReminder(id, date)}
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
							<Action
								label="Open application workspace"
								onPress={() => openApplication?.(id)}
							/>
						)}
					</Card>
				);
			})}
		</>
	);
}

function trackedDeadline(
	application: Application,
	publishedDate?: string | null,
) {
	return application.status === "saved" || application.status === "preparing"
		? (application.target_date ?? publishedDate ?? null)
		: null;
}

function DeadlineReminder({
	application,
	publishedDate,
	scheduled,
	disabled,
	toggle,
}: {
	application: Application;
	publishedDate?: string | null;
	scheduled: boolean;
	disabled: boolean;
	toggle: (date: string) => void;
}) {
	const date = trackedDeadline(application, publishedDate);
	const when = deadlineReminderTime(date);
	if (!date || !when) return null;
	const time = new Intl.DateTimeFormat(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	}).format(when);
	return (
		<>
			{scheduled && <Text style={t.body}>Reminder on this phone · {time}</Text>}
			<Action
				label={scheduled ? "Turn off reminder" : "Remind me"}
				tone="light"
				disabled={disabled}
				onPress={() => toggle(date)}
			/>
		</>
	);
}
