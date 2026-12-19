import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import {
	rank,
	readTraits,
	type Traits,
	weights,
	type Factor,
} from "../../../packages/matching-engine";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, IconTile, t } from "./Shell";
import { color } from "./palette";
import AssignedTasks from "./AssignedTasks";
import ScholarMindWorkspace from "./ScholarMindWorkspace";
import DocumentReviews from "./DocumentReviews";
import { db } from "./client";
import { Action, Field, s } from "./ui";
type Offer = {
	id: string;
	full_name: string;
	biography: string;
	scholarship: string;
	traits: Traits;
	capacity: number;
	active: number;
};
type Case = { id: string; goal: string; status: string; end_at: string | null };
type Task = { id: string; title: string; done: boolean };
const guidance: Record<Factor, string> = {
	scholarship: "Target scholarships",
	field: "Academic field",
	country: "Destination countries",
	degree: "Target degree",
	assistance: "Guidance needed",
	availability: "Availability",
	language: "Communication language",
};
const factorLabels: Record<Factor, string> = {
	scholarship: "Scholarship experience",
	field: "Academic field",
	country: "Destination",
	degree: "Degree level",
	assistance: "Guidance",
	availability: "Availability",
	language: "Language",
};
const words = (v: string = "") =>
	v
		.split(",")
		.map((x) => x.trim())
		.filter(Boolean);
function check<T>(r: {
	data: T | null;
	error: { message: string } | null;
}): T | null {
	if (r.error) throw new Error(r.error.message);
	return r.data;
}
export default function Workspace({
	role,
	id,
	section,
	openResources,
	openVerification,
	token,
}: {
	role: string;
	id: string;
	section: string;
	openResources?: () => void;
	openVerification?: () => void;
	token?: string;
}) {
	const [revision, refresh] = useState(0),
		[error, setError] = useState(""),
		[busy, setBusy] = useState(false),
		[ready, setReady] = useState(false);
	const [offers, setOffers] = useState<Offer[]>([]),
		[prefs, setPrefs] = useState<Traits>({}),
		[cases, setCases] = useState<Case[]>([]),
		[selected, select] = useState(""),
		[messages, setMessages] = useState<
			{ id: string; body: string; sender_id: string }[]
		>([]);
	const [goal, setGoal] = useState(""),
		[weeks, setWeeks] = useState("4"),
		[draft, setDraft] = useState(""),
		[capacity, setCapacity] = useState("1"),
		[accept, setAccept] = useState(false),
		[traits, setTraits] = useState<Record<string, string>>({});
	const [tasks, setTasks] = useState<Task[]>([]);
	const [assignmentCase, setAssignmentCase] = useState("");
	const [reviewCase, setReviewCase] = useState("");
	const [matchDetails, setMatchDetails] = useState("");
	const [view, setView] = useState<"directory" | "cases">(
		role === "student" ? "directory" : "cases",
	);
	const [search, setSearch] = useState("");
	const [requestFor, setRequestFor] = useState("");
	const [notice, setNotice] = useState("");
	useEffect(() => {
		let live = true;
		setReady(false);
		setError("");
		(async () => {
			if (section === "Mentorship") {
				const list = check(
					await db!
						.from("mentorships")
						.select("id,goal,status,end_at")
						.order("created_at", { ascending: false }),
				);
				if (live) setCases(list || []);
				if (role === "student") {
					const items = check(await db!.rpc("mentor_directory")) as Offer[];
					const profile = check<{ details: Record<string, string> }>(
						await db!
							.from("academic_profiles")
							.select("details")
							.eq("user_id", id)
							.maybeSingle(),
					);
					if (live) {
						setOffers(
							(items || []).map((item) => ({
								...item,
								traits: readTraits(item.traits),
							})),
						);
						setPrefs(
							Object.fromEntries(
								Object.entries(guidance).map(([k, f]) => [
									k,
									words(profile?.details?.[f]),
								]),
							),
						);
					}
				} else {
					const offer = check<{
						accepting: boolean;
						capacity: number;
						traits: Traits;
					}>(
						await db!
							.from("mentor_offers")
							.select("*")
							.eq("mentor_id", id)
							.maybeSingle(),
					);
					if (live && offer) {
						setAccept(offer.accepting);
						setCapacity(String(offer.capacity));
						setTraits(
							Object.fromEntries(
								Object.entries(readTraits(offer.traits)).map(([k, v]) => [
									k,
									Array.isArray(v) ? v.join(", ") : "",
								]),
							),
						);
					}
				}
			} else if (section === "Preparation") {
				const items = check(
					await db!
						.from("preparation_tasks")
						.select("id,title,done")
						.order("title"),
				);
				if (live) setTasks(items || []);
			}
			if (live) setReady(true);
		})().catch((e) => {
			if (live) setError(String(e));
		});
		return () => {
			live = false;
		};
	}, [section, role, id, revision]);
	useEffect(() => {
		if (!selected) return;
		let live = true;
		async function read() {
			const result = await db!
				.from("messages")
				.select("id,body,sender_id")
				.eq("mentorship_id", selected)
				.order("created_at");
			if (live) {
				if (result.error) setError(result.error.message);
				else setMessages(result.data);
			}
		}
		const channel = db!
			.channel("messages-" + selected)
			.on(
				"postgres_changes",
				{
					event: "INSERT",
					schema: "public",
					table: "messages",
					filter: "mentorship_id=eq." + selected,
				},
				read,
			)
			.subscribe((status) => {
				if (status === "SUBSCRIBED") void read();
			});
		void read();
		return () => {
			live = false;
			void db!.removeChannel(channel);
		};
	}, [selected, revision]);
	async function act(job: () => Promise<void>) {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			await job();
			refresh((x) => x + 1);
		} catch (e) {
			setError(String(e));
		} finally {
			setBusy(false);
		}
	}
	function action(label: string, job: () => Promise<void>) {
		return (
			<Action
				key={label}
				label={label}
				disabled={busy}
				onPress={() => act(job)}
			/>
		);
	}
	const scores = rank(
		prefs,
		offers.map((o) => ({ ...o, accepting: true, status: "approved" })),
	);
	const query = search.trim().toLowerCase();
	const visibleMentors = scores.filter((score) => {
		const offer = offers.find(({ id }) => id === score.id);
		return (
			offer &&
			(!query ||
				[
					offer.full_name,
					offer.scholarship,
					offer.biography,
					...Object.values(offer.traits).flat(),
				].some((value) => value.toLowerCase().includes(query)))
		);
	});
	const validRequest =
		goal.trim().length >= 10 &&
		/^\d+$/.test(weeks.trim()) &&
		Number(weeks) >= 1 &&
		Number(weeks) <= 26;
	return (
		<>
			{!ready && !error && (
				<ActivityIndicator
					accessibilityLabel="Loading workspace"
					color={color.accent}
				/>
			)}
			{!!error && (
				<Card>
					<Text style={t.body} accessibilityLiveRegion="polite">
						{error}
					</Text>
					{!ready && (
						<Action label="Retry" onPress={() => refresh((x) => x + 1)} />
					)}
				</Card>
			)}
			{ready && section === "Preparation" && (
				<>
					<Card>
						<View
							style={{ flexDirection: "row", gap: 10, alignItems: "center" }}
						>
							<IconTile icon="list-outline" />
							<Text style={t.cardTitle}>Preparation checklist</Text>
						</View>
						<Text style={t.body}>
							{tasks.length
								? tasks.filter((task) => task.done).length +
									" of " +
									tasks.length +
									" completed"
								: "Add a task to start planning your application."}
						</Text>
						{tasks.map((task) => (
							<Pressable
								key={task.id}
								disabled={busy}
								accessibilityRole="checkbox"
								accessibilityState={{ checked: task.done, disabled: busy }}
								onPress={() =>
									act(async () => {
										check(
											await db!
												.from("preparation_tasks")
												.update({ done: !task.done })
												.eq("id", task.id),
										);
									})
								}
								style={[t.menu, task.done && t.selected]}
							>
								<Ionicons
									name={task.done ? "checkmark-circle" : "ellipse-outline"}
									size={21}
									color={color.accent}
								/>
								<Text style={[t.body, { flex: 1 }]}>{task.title}</Text>
							</Pressable>
						))}
						<Field label="Preparation task" value={draft} change={setDraft} />
						<Action
							label="Add task"
							disabled={!draft.trim() || busy}
							onPress={() =>
								act(async () => {
									check(
										await db!
											.from("preparation_tasks")
											.insert({ title: draft.trim() }),
									);
									setDraft("");
								})
							}
						/>
					</Card>
				</>
			)}
			{ready && section === "Mentorship" && (
				<>
					<Card dark>
						<View
							style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
						>
							<IconTile icon="people-outline" tint="sand" />
							<View style={{ flex: 1, gap: 3 }}>
								<Text style={t.cardTitle}>
									{role === "student"
										? "Mentorship that fits your goals"
										: "Your mentoring practice"}
								</Text>
								<Text style={t.body}>
									{role === "student"
										? "Connect with a verified scholarship recipient for feedback and application planning."
										: "Manage incoming requests and share your experience with applicants."}
								</Text>
							</View>
						</View>
						<Text style={t.body}>
							{cases.filter((item) => item.status === "active").length} active ·{" "}
							{cases.filter((item) => item.status === "pending").length} pending
						</Text>
					</Card>
					<View style={t.row}>
						<Action
							label={role === "student" ? "Find mentors" : "Availability"}
							tone={view === "directory" ? "primary" : "light"}
							onPress={() => setView("directory")}
						/>
						<Action
							label="My mentorships"
							tone={view === "cases" ? "primary" : "light"}
							onPress={() => setView("cases")}
						/>
					</View>
					{!!notice && (
						<Text style={t.body} accessibilityLiveRegion="polite">
							{notice}
						</Text>
					)}
					{view === "directory" &&
						(role === "student" ? (
							<>
								<Text accessibilityRole="header" style={t.cardTitle}>
									Mentor directory
								</Text>
								{scores.length === 0 ? (
									<Card>
										<IconTile icon="calendar-outline" />
										<Text style={t.rowTitle}>No mentor openings right now</Text>
										<Text style={t.body}>
											While you wait, choose one application and write down the
											two questions you want a mentor to help you answer.
										</Text>
										{openResources && (
											<Action
												label="Open application resources"
												tone="light"
												onPress={openResources}
											/>
										)}
										<Action
											label="Refresh directory"
											tone="light"
											onPress={() => refresh((value) => value + 1)}
										/>
									</Card>
								) : (
									<Field
										label="Search by mentor, scholarship or expertise"
										value={search}
										change={setSearch}
									/>
								)}
								{scores.length > 0 && visibleMentors.length === 0 && (
									<Text style={t.body}>No mentors match your search.</Text>
								)}
								{visibleMentors.map((m) => {
									const o = offers.find((v) => v.id === m.id)!;
									return (
										<Card key={m.id}>
											<Text style={t.eyebrow}>VERIFIED MENTOR</Text>
											<Text style={t.cardTitle}>{o.full_name}</Text>
											<Text style={t.rowTitle}>{o.scholarship}</Text>
											<Text style={t.body}>{o.biography}</Text>
											{o.traits.assistance?.length ? (
												<Text style={t.body}>
													{o.traits.assistance.join(" · ")}
												</Text>
											) : null}
											<Text style={t.body}>
												{m.breakdown.some((factor) => !factor.missing)
													? `${m.score} of 100 preference points`
													: "Compatibility details are incomplete."}
											</Text>
											<Text style={t.body}>
												{o.capacity - o.active}{" "}
												{o.capacity - o.active === 1 ? "place" : "places"}{" "}
												available
											</Text>
											<Action
												label={
													matchDetails === m.id
														? "Hide match details"
														: "Why this mentor?"
												}
												tone="light"
												onPress={() =>
													setMatchDetails(matchDetails === m.id ? "" : m.id)
												}
											/>
											{matchDetails === m.id && (
												<View style={{ gap: 5 }}>
													{m.breakdown.map(
														({ factor, weight, points, matches, missing }) => (
															<Text key={factor} style={t.body}>
																{factorLabels[factor]} ·{" "}
																{missing
																	? "More information needed"
																	: matches.length
																		? `${Number(points.toFixed(1))}/${weight} · ${matches.join(", ")}`
																		: `0/${weight} · No stated overlap`}
															</Text>
														),
													)}
													<Text style={t.body}>
														Points compare listed preferences and expertise.
														Available places can change before acceptance.
													</Text>
												</View>
											)}
											{requestFor === m.id ? (
												<>
													{!goal && (
														<Action
															label="Draft a request from my preferences"
															tone="light"
															onPress={() => {
																const target =
																	prefs.scholarship?.[0] ||
																	"a scholarship application";
																const focus =
																	prefs.assistance?.slice(0, 2).join(" and ") ||
																	"reviewing the application requirements";
																setGoal(
																	`Hello ${o.full_name}, I’m preparing for ${target}. Your experience with ${o.scholarship} could help me with ${focus}. Could we agree on a first milestone and a date to review my progress?`.slice(
																		0,
																		1500,
																	),
																);
															}}
														/>
													)}
													<Field
														label="What would you like help with?"
														value={goal}
														change={setGoal}
													/>
													<Field
														label="Duration in weeks (1–26)"
														value={weeks}
														change={setWeeks}
													/>
													<Text style={t.body}>
														Describe one goal in at least 10 characters. Keep
														contact details and documents out of the request.
													</Text>
													<Action
														label="Send mentorship request"
														disabled={busy || !validRequest}
														onPress={() =>
															act(async () => {
																check(
																	await db!.rpc("request_mentorship", {
																		mentor: m.id,
																		goal_text: goal.trim(),
																		duration_weeks: Number(weeks),
																	}),
																);
																setRequestFor("");
																setGoal("");
																setNotice("Mentorship request sent.");
																setView("cases");
															})
														}
													/>
													<Action
														label="Cancel request draft"
														tone="light"
														onPress={() => setRequestFor("")}
													/>
												</>
											) : (
												<Action
													label="Request mentorship"
													onPress={() => setRequestFor(m.id)}
												/>
											)}
										</Card>
									);
								})}
							</>
						) : (
							<>
								<Text style={s.brand}>Availability and expertise</Text>
								{openVerification && (
									<Action
										label="View mentor verification"
										tone="light"
										onPress={openVerification}
									/>
								)}
								{(Object.keys(weights) as Factor[]).map((f) => (
									<Field
										key={f}
										label={f + " (comma separated)"}
										value={traits[f] || ""}
										change={(v) => setTraits({ ...traits, [f]: v })}
									/>
								))}
								<Field
									label="Maximum active mentees"
									value={capacity}
									change={setCapacity}
								/>
								<Action
									label={accept ? "Accepting requests" : "Unavailable"}
									onPress={() => setAccept(!accept)}
								/>
								{action("Save availability", async () => {
									check(
										await db!.from("mentor_offers").upsert({
											mentor_id: id,
											traits: Object.fromEntries(
												Object.entries(traits).map(([k, v]) => [k, words(v)]),
											),
											capacity: Number(capacity),
											accepting: accept,
										}),
									);
								})}
							</>
						))}
					{view === "cases" && (
						<>
							<Text accessibilityRole="header" style={t.cardTitle}>
								Your mentorships
							</Text>
							{!cases.length && (
								<Card>
									<Text style={t.rowTitle}>No mentorship requests yet</Text>
									<Text style={t.body}>
										{role === "student"
											? "Requests and active sessions appear here. Once a mentor accepts, you can exchange messages and share drafts for review."
											: "New student requests will appear here when you publish your availability."}
									</Text>
									<Action
										label={
											role === "student" ? "Browse mentors" : "Set availability"
										}
										tone="light"
										onPress={() => setView("directory")}
									/>
								</Card>
							)}
							{cases.map((c) => (
								<Card key={c.id}>
									<Text style={s.label}>{c.goal}</Text>
									<Text style={t.body}>
										{c.status}
										{c.end_at ? " · Ends " + c.end_at.slice(0, 10) : ""}
									</Text>
									{token &&
										(c.status === "pending" ||
											(c.status === "active" &&
												(role === "student" ||
													Date.parse(c.end_at ?? "") > Date.now())) ||
											(role === "student" &&
												["completed", "expired"].includes(c.status))) && (
											<ScholarMindWorkspace
												key={c.status + revision}
												token={token}
												student={role === "student"}
												mentorshipId={c.id}
												openVerification={openVerification}
											/>
										)}
									{(c.status === "pending"
										? role === "mentor"
											? ["active", "declined"]
											: ["cancelled"]
										: c.status === "active"
											? ["completed", "cancelled"]
											: []
									).map((d) =>
										action(
											{
												active: "Accept",
												declined: "Decline",
												cancelled: "Cancel mentorship",
												completed: "Mark complete",
											}[d]!,
											async () => {
												check(
													await db!.rpc("change_mentorship", {
														case_id: c.id,
														decision: d,
													}),
												);
											},
										),
									)}
									{role === "mentor" && c.end_at && (
										<Action
											tone="light"
											label={
												assignmentCase === c.id
													? "Hide assigned tasks"
													: "View assigned tasks"
											}
											onPress={() =>
												setAssignmentCase(assignmentCase === c.id ? "" : c.id)
											}
										/>
									)}
									{role === "mentor" && assignmentCase === c.id && (
										<AssignedTasks
											key={c.id}
											memberRole="mentor"
											mentorshipId={c.id}
											canAssign={
												c.status === "active" &&
												c.end_at !== null &&
												Date.parse(c.end_at) > Date.now()
											}
										/>
									)}
									{c.status === "active" && (
										<Action
											label="Open conversation"
											onPress={() => {
												setMessages([]);
												select(c.id);
											}}
										/>
									)}
									{!!c.end_at && (
										<Action
											tone="light"
											label={
												reviewCase === c.id
													? "Hide document review"
													: "Document review"
											}
											onPress={() =>
												setReviewCase(reviewCase === c.id ? "" : c.id)
											}
										/>
									)}
									{reviewCase === c.id && (
										<DocumentReviews
											key={c.id}
											mentorshipId={c.id}
											memberRole={role}
											canShare={
												c.status === "active" &&
												c.end_at !== null &&
												Date.parse(c.end_at) > Date.now()
											}
										/>
									)}
								</Card>
							))}
							{!!selected && (
								<>
									<Text style={s.brand}>Conversation</Text>
									{messages.map((m) => (
										<Text key={m.id} style={t.body}>
											{m.sender_id === id ? "You" : "Peer"} · {m.body}
										</Text>
									))}
									<Field label="Message" value={draft} change={setDraft} />
									{action("Send message", async () => {
										check(
											await db!
												.from("messages")
												.insert({ mentorship_id: selected, body: draft }),
										);
										setDraft("");
									})}
								</>
							)}
						</>
					)}
				</>
			)}
		</>
	);
}
