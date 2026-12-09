import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useId, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ControlState } from "./EntryDesign";
import { Card, IconTile, t } from "./Shell";
import { db } from "./client";
import { shortDate, validDate } from "./dateOnly";
import { color } from "./palette";
import { Action, Field } from "./ui";

type Task = { id: string; title: string; due: string | null; done: boolean };

export default function AssignedTasks({
	memberRole,
	mentorshipId,
	canAssign = false,
}: {
	memberRole: "student" | "mentor";
	mentorshipId?: string;
	canAssign?: boolean;
}) {
	const channelId = useId();
	const saving = useRef(false);
	const [tasks, setTasks] = useState<Task[]>();
	const [title, setTitle] = useState("");
	const [due, setDue] = useState("");
	const [busy, setBusy] = useState(false);
	const [loadError, setLoadError] = useState(false);
	const [message, setMessage] = useState("");
	const [revision, refresh] = useState(0);
	const student = memberRole === "student";

	useEffect(() => {
		const client = db;
		if (!client) return;
		let active = true;
		let request = 0;
		const filter = mentorshipId
			? { filter: `mentorship_id=eq.${mentorshipId}` }
			: {};
		async function read() {
			if (!client) return;
			const pending = ++request;
			try {
				const query = client
					.from("mentorship_tasks")
					.select("id,title,due,done")
					.order("done")
					.order("due", { nullsFirst: false })
					.order("created_at", { ascending: false });
				const result = await (mentorshipId
					? query.eq("mentorship_id", mentorshipId)
					: query);
				if (!active || pending !== request) return;
				if (result.error) setLoadError(true);
				else {
					setLoadError(false);
					setTasks(result.data);
				}
			} catch {
				if (active && pending === request) setLoadError(true);
			}
		}
		const channel = client
			.channel(`mentorship-tasks-${channelId}-${revision}`)
			.on(
				"postgres_changes",
				{
					event: "INSERT",
					schema: "public",
					table: "mentorship_tasks",
					...filter,
				},
				read,
			)
			.on(
				"postgres_changes",
				{
					event: "UPDATE",
					schema: "public",
					table: "mentorship_tasks",
					...filter,
				},
				read,
			)
			.subscribe((status) => {
				if (status === "SUBSCRIBED") void read();
			});
		void read();
		return () => {
			active = false;
			void client.removeChannel(channel);
		};
	}, [channelId, mentorshipId, revision]);

	async function save(task?: Task) {
		if (!db || saving.current) return;
		const deadline = due.trim();
		if (!task) {
			if (!canAssign || !mentorshipId || !title.trim()) return;
			if (deadline && !validDate(deadline)) {
				setMessage("Enter a valid due date in YYYY-MM-DD format.");
				return;
			}
		}
		saving.current = true;
		setBusy(true);
		setMessage("");
		try {
			const result = task
				? await db
						.from("mentorship_tasks")
						.update({ done: !task.done })
						.eq("id", task.id)
						.select("id")
						.single()
				: await db.from("mentorship_tasks").insert({
						mentorship_id: mentorshipId,
						title: title.trim(),
						due: deadline || null,
					});
			if (result.error) throw result.error;
			setMessage(
				task
					? task.done
						? "Task reopened."
						: "Task marked complete."
					: "Task assigned.",
			);
			if (!task) {
				setTitle("");
				setDue("");
			}
			refresh((count) => count + 1);
		} catch {
			setMessage(
				task
					? "Couldn’t update the task. Try again."
					: "Couldn’t assign the task. Check that the mentorship is active and try again.",
			);
		} finally {
			saving.current = false;
			setBusy(false);
		}
	}

	return (
		<Card>
			<View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
				<IconTile icon="clipboard-outline" />
				<Text accessibilityRole="header" style={t.cardTitle}>
					{student ? "Tasks from mentors" : "Assigned tasks"}
				</Text>
			</View>
			{loadError && (
				<>
					<Text style={t.body} accessibilityLiveRegion="polite">
						Couldn’t load assigned tasks.
					</Text>
					<Action
						tone="light"
						label="Reload assigned tasks"
						onPress={() => refresh((count) => count + 1)}
					/>
				</>
			)}
			{!tasks && !loadError && (
				<Text style={t.body}>Loading assigned tasks…</Text>
			)}
			{tasks?.length === 0 && (
				<Text style={t.body}>No tasks assigned yet.</Text>
			)}
			{tasks?.map((task) => {
				const detail = task.due ? `Due ${shortDate(task.due)}` : "No due date";
				const content = (
					<>
						<Ionicons
							aria-hidden
							name={task.done ? "checkmark-circle" : "ellipse-outline"}
							size={21}
							color={color.accent}
						/>
						<View style={{ flex: 1 }}>
							<Text style={t.rowTitle}>{task.title}</Text>
							<Text style={t.body}>
								{student
									? detail
									: `${task.done ? "Completed" : "Open"} · ${detail}`}
							</Text>
						</View>
					</>
				);
				return student ? (
					<Pressable
						key={task.id}
						accessibilityRole="checkbox"
						accessibilityLabel={`${task.title}. ${detail}`}
						accessibilityState={{ checked: task.done, disabled: busy }}
						aria-checked={task.done}
						disabled={busy}
						onPress={() => {
							void save(task);
						}}
						style={({ hovered, pressed }: ControlState) => [
							t.menu,
							(task.done || hovered || pressed) && t.selected,
						]}
					>
						{content}
					</Pressable>
				) : (
					<View key={task.id} style={t.menu}>
						{content}
					</View>
				);
			})}
			{canAssign && (
				<>
					<Field
						label="Task title"
						value={title}
						change={setTitle}
						maxLength={250}
					/>
					<Field
						label="Due date (optional, YYYY-MM-DD)"
						value={due}
						change={setDue}
						maxLength={10}
					/>
					<Action
						label="Assign task"
						disabled={busy || !title.trim()}
						onPress={() => {
							void save();
						}}
					/>
				</>
			)}
			{!!message && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
			)}
		</Card>
	);
}
