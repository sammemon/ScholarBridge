import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Linking,
	Pressable,
	Text,
	View,
} from "react-native";
import {
	rank,
	type Traits,
	weights,
	type Factor,
} from "../../../packages/matching-engine";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, IconTile, t } from "./Shell";
import { color } from "./palette";
import Eligibility from "./Eligibility";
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
type Scholarship = {
	id: string;
	title: string;
	degree: string;
	requirements: string;
	checked_on: string;
	source: string;
};
const guidance: Record<Factor, string> = {
	scholarship: "Target scholarships",
	field: "Academic field",
	country: "Destination countries",
	degree: "Target degree",
	assistance: "Guidance needed",
	availability: "Availability",
	language: "Communication language",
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
}: {
	role: string;
	id: string;
	section: string;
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
	const [tasks, setTasks] = useState<Task[]>([]),
		[catalog, setCatalog] = useState<Scholarship[]>([]),
		[query, setQuery] = useState("");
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
						setOffers(items || []);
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
								Object.entries(offer.traits).map(([k, v]) => [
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
			} else {
				const items = check(
					await db!
						.from("scholarships")
						.select("*")
						.eq("published", true)
						.order("title"),
				);
				if (live) setCatalog(items || []);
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
	const search = query.trim().toLowerCase();
	const filteredCatalog = catalog.filter((item) =>
		(item.title + " " + item.degree).toLowerCase().includes(search),
	);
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
					<Text accessibilityLiveRegion="polite" style={t.body}>
						{error}
					</Text>
					{!ready && (
						<Action label="Retry" onPress={() => refresh((x) => x + 1)} />
					)}
				</Card>
			)}
			{ready && section === "Scholarships" && (
				<>
					<Field label="Search scholarships" value={query} change={setQuery} />
					{filteredCatalog.length === 0 && (
						<Card>
							<IconTile icon="search-outline" />
							<Text style={t.cardTitle}>
								{query.trim()
									? "No matching scholarships"
									: "No scholarships published yet"}
							</Text>
							<Text style={t.body}>
								{query.trim()
									? "Try a shorter search or a degree name."
									: "Published opportunities will appear here."}
							</Text>
						</Card>
					)}
					{filteredCatalog.map((item) => (
						<Card key={item.id}>
							<View
								style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
							>
								<IconTile icon="school-outline" />
								<Text style={[t.cardTitle, { flex: 1 }]}>{item.title}</Text>
							</View>
							<Text style={t.eyebrow}>
								{item.degree} · Checked {item.checked_on}
							</Text>
							<Text style={t.body}>{item.requirements}</Text>
							{item.source.endsWith("/erasmus-mundus-joint-masters") && (
								<Eligibility />
							)}
							<Action
								tone="light"
								label="View official requirements"
								onPress={() => {
									Linking.openURL(item.source).catch((e) =>
										setError(String(e)),
									);
								}}
							/>
						</Card>
					))}
				</>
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
					{role === "student" ? (
						<>
							<Text style={s.brand}>Recommended mentors</Text>
							{scores.length === 0 ? (
								<Text>No approved mentors with open places.</Text>
							) : (
								<>
									<Field
										label="Mentorship goal"
										value={goal}
										change={setGoal}
									/>
									<Field
										label="Duration in weeks (1–26)"
										value={weeks}
										change={setWeeks}
									/>
								</>
							)}
							{scores.map((m) => {
								const o = offers.find((v) => v.id === m.id)!;
								return (
									<Card key={m.id}>
										<Text style={s.brand}>
											{o.full_name} · {m.score}%
										</Text>
										<Text>
											{o.scholarship} · {o.biography}
										</Text>
										{m.breakdown.map((b) => (
											<Text key={b.factor}>
												{b.factor} · {b.points.toFixed(1)} / {b.weight}
												{b.missing ? " · missing information" : ""}
											</Text>
										))}
										{action("Request mentorship", async () => {
											check(
												await db!.rpc("request_mentorship", {
													mentor: m.id,
													goal_text: goal,
													duration_weeks: Number(weeks),
												}),
											);
										})}
									</Card>
								);
							})}
						</>
					) : (
						<>
							<Text style={s.brand}>Availability and expertise</Text>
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
					)}
					<Text style={s.brand}>Your mentorships</Text>
					{!cases.length && <Text>No mentorship requests yet.</Text>}
					{cases.map((c) => (
						<Card key={c.id}>
							<Text style={s.label}>{c.goal}</Text>
							<Text>
								{c.status}
								{c.end_at ? " · Ends " + c.end_at.slice(0, 10) : ""}
							</Text>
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
							{c.status === "active" && (
								<Action
									label="Open conversation"
									onPress={() => {
										setMessages([]);
										select(c.id);
									}}
								/>
							)}
						</Card>
					))}
					{!!selected && (
						<>
							<Text style={s.brand}>Conversation</Text>
							{messages.map((m) => (
								<Text key={m.id}>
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
	);
}
