import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Card, IconTile, t } from "./Shell";
import { Action, Field, s } from "./ui";
import { db } from "./client";
type Post = { id: string; title: string; body: string; category: string };
export default function Explore({ id, role }: { id: string; role: string }) {
	const [posts, setPosts] = useState<Post[]>([]),
		[saved, setSaved] = useState<string[]>([]),
		[approved, allow] = useState(false),
		[title, setTitle] = useState(""),
		[body, setBody] = useState(""),
		[message, setMessage] = useState(""),
		[report, setReport] = useState(""),
		[reason, setReason] = useState(""),
		[revision, refresh] = useState(0);
	useEffect(() => {
		let active = true;
		(async () => {
			const p = await db!
					.from("posts")
					.select("id,title,body,category")
					.order("created_at", { ascending: false })
					.limit(50),
				b = await db!.from("post_bookmarks").select("post_id");
			if (!active) return;
			if (p.error || b.error) {
				setMessage("Unable to load community posts.");
				return;
			}
			setPosts(p.data);
			setSaved(b.data.map((x) => x.post_id));
			if (role === "mentor") {
				const result = await db!
					.from("mentor_applications")
					.select("status")
					.eq("user_id", id)
					.maybeSingle();
				if (active) allow(result.data?.status === "approved");
			}
		})();
		return () => {
			active = false;
		};
	}, [id, role, revision]);
	function finish(error: { message: string } | null) {
		setMessage(error?.message || "Saved.");
		if (!error) refresh((v) => v + 1);
	}
	return (
		<>
			<View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
				<IconTile icon="people-outline" />
				<Text style={t.cardTitle}>Community resources</Text>
			</View>
			<Text style={t.body}>{message}</Text>
			{approved && (
				<>
					<Field label="Resource title" value={title} change={setTitle} />
					<Field label="Resource or advice" value={body} change={setBody} />
					<Action
						label="Publish resource"
						onPress={async () => {
							const r = await db!
								.from("posts")
								.insert({ title, body, category: "Resource" });
							finish(r.error);
							if (!r.error) {
								setTitle("");
								setBody("");
							}
						}}
					/>
				</>
			)}
			{!posts.length && <Text style={t.body}>No publications to display.</Text>}
			{posts.map((p) => (
				<Card key={p.id}>
					<Text style={s.label}>{p.category}</Text>
					<Text style={s.brand}>{p.title}</Text>
					<Text style={s.body}>{p.body}</Text>
					<Action
						label={saved.includes(p.id) ? "Remove bookmark" : "Bookmark"}
						onPress={async () => {
							const r = saved.includes(p.id)
								? await db!.from("post_bookmarks").delete().eq("post_id", p.id)
								: await db!.from("post_bookmarks").insert({ post_id: p.id });
							finish(r.error);
						}}
					/>
					<Action
						label="Report"
						onPress={() => {
							setReport(p.id);
							setReason("");
						}}
					/>
					{report === p.id && (
						<>
							<Field
								label="Reason for reporting"
								value={reason}
								change={setReason}
							/>
							<Action
								label="Submit report"
								onPress={async () => {
									const r = await db!
										.from("reports")
										.insert({ post_id: p.id, reason });
									finish(r.error);
									if (!r.error) setReport("");
								}}
							/>
						</>
					)}
				</Card>
			))}
		</>
	);
}
