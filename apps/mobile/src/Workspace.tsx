import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import {
	rank,
	type Traits,
	weights,
	type Factor,
} from "../../../packages/matching-engine";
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
	return (
		<>
			<Text style={s.title}>{section}</Text>
			<Text accessibilityLiveRegion="polite">
				{error || (!ready ? "Loading…" : "")}
			</Text>
			{!ready && error && (
				<Action label="Retry" onPress={() => refresh((x) => x + 1)} />
			)}
			{ready && section === "Scholarships" && (
				<>
					<Field label="Search scholarships" value={query} change={setQuery} />
					{catalog
						.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()))
						.map((c) => (
							<View key={c.id}>
								<Text style={s.brand}>{c.title}</Text>
								<Text style={s.body}>
									{c.degree} · Checked {c.checked_on}
								</Text>
								<Text>{c.requirements}</Text>
								{c.source.endsWith("/erasmus-mundus-joint-masters") && (
									<Eligibility />
								)}
								<Action
									label="View official requirements"
									onPress={() =>
										Linking.openURL(c.source).catch((e) => setError(String(e)))
									}
								/>
							</View>
						))}
				</>
			)}
			{ready && section === "Preparation" && (
				<>
					<Field label="Preparation task" value={draft} change={setDraft} />
					{action("Add task", async () => {
						check(
							await db!
								.from("preparation_tasks")
								.insert({ title: draft.trim() }),
						);
						setDraft("");
					})}
					{tasks.map((t) => (
						<View key={t.id}>
							{action((t.done ? "☑ " : "☐ ") + t.title, async () => {
								check(
									await db!
										.from("preparation_tasks")
										.update({ done: !t.done })
										.eq("id", t.id),
								);
							})}
						</View>
					))}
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
									<View key={m.id}>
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
									</View>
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
									await db!
										.from("mentor_offers")
										.upsert({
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
						<View key={c.id}>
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
						</View>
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
