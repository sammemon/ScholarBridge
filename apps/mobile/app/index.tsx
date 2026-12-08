import { useEffect, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Session } from "@supabase/supabase-js";
import Auth from "../src/Auth";
import Academic from "../src/Academic";
import AssistantPanel from "../src/AssistantPanel";
import Explore from "../src/Explore";
import Workspace from "../src/Workspace";
import Demo from "../src/Demo";
import Welcome from "../src/Welcome";
import { Card, Heading, Shell, type Tab, t } from "../src/Shell";
import { color } from "../src/palette";
import Mentor from "../src/Mentor";
import { api, db } from "../src/client";
import { Action, Field, s } from "../src/ui";
function Member({ session }: { session: Session }) {
	const [tab, setTab] = useState<Tab>("Home");
	const [section, setSection] = useState("Scholarships");
	const [profile, setProfile] = useState<{
			full_name: string;
			role: string;
		} | null>(null),
		[message, setMessage] = useState(""),
		[retry, setRetry] = useState(0);
	useEffect(() => {
		let active = true;
		api<{ full_name: string; role: string }>("me", session.access_token)
			.then((p) => {
				if (active) setProfile(p);
			})
			.catch((e) => {
				if (active) setMessage(e.message);
			});
		return () => {
			active = false;
		};
	}, [session.access_token, retry]);
	const role = profile?.role;
	const choices =
		role === "student"
			? ["Scholarships", "Mentorship", "Explore"]
			: role === "mentor"
				? ["Mentorship", "Explore"]
				: [];
	const selected = choices.includes(section) ? section : choices[0];
	function open(target: Tab, detail?: string) {
		if (detail) setSection(detail);
		setTab(target);
	}
	return (
		<Shell tab={tab} change={setTab}>
			{!profile ? (
				<Card>
					<Text style={t.body}>{message || "Loading account…"}</Text>
					{!!message && (
						<Action
							label="Retry"
							onPress={() => {
								setMessage("");
								setRetry(retry + 1);
							}}
						/>
					)}
				</Card>
			) : (
				<>
					{tab === "Home" && (
						<>
							<Heading
								label={
									role === "mentor" ? "MENTOR WORKSPACE" : "STUDENT WORKSPACE"
								}
								title={`Hello, ${profile.full_name.split(" ")[0]}.`}
								summary={
									role === "mentor"
										? "Manage your mentorship and share your experience."
										: "Find funding, meet mentors, and work through your application plan."
								}
							/>
							<Card dark>
								<Text style={[t.cardTitle, t.light]}>
									{role === "mentor"
										? "Your mentorship workspace"
										: "Your scholarship journey"}
								</Text>
								<Text style={t.lightBody}>
									{role === "mentor"
										? "Set your availability and review requests."
										: "Find a programme and keep your application moving."}
								</Text>
								{choices.length > 0 && (
									<Action
										tone="light"
										label="Explore opportunities"
										onPress={() => open("Explore")}
									/>
								)}
							</Card>
							<Card>
								<Text style={t.cardTitle}>Your profile</Text>
								<Text style={t.body}>
									Update your background and preferences.
								</Text>
								<Action label="Open profile" onPress={() => open("Profile")} />
							</Card>
						</>
					)}
					{tab === "Explore" && (
						<>
							<Heading
								title="Explore"
								summary="Browse opportunities, peer guidance, and resources."
							/>
							<View style={t.row}>
								{choices.map((item) => (
									<Action
										key={item}
										label={item === "Explore" ? "Community" : item}
										tone={selected === item ? "primary" : "light"}
										onPress={() => setSection(item)}
									/>
								))}
							</View>
							{selected === "Explore" ? (
								<Explore id={session.user.id} role={profile.role} />
							) : (
								selected && (
									<Workspace
										key={selected}
										role={profile.role}
										id={session.user.id}
										section={selected}
									/>
								)
							)}
						</>
					)}
					{tab === "Plan" && (
						<>
							<Heading
								title={role === "mentor" ? "Mentor tools" : "Application plan"}
							/>
							{role === "student" && (
								<Workspace
									role={profile.role}
									id={session.user.id}
									section="Preparation"
								/>
							)}
							{(role === "student" || role === "mentor") && (
								<AssistantPanel
									token={session.access_token}
									role={profile.role}
								/>
							)}
						</>
					)}
					{tab === "Profile" && (
						<>
							<Heading title={profile.full_name} />
							{role === "student" ? (
								<Academic token={session.access_token} />
							) : role === "mentor" ? (
								<Mentor userId={session.user.id} />
							) : (
								<Text style={t.body}>
									Open the administrative dashboard to review applications.
								</Text>
							)}
						</>
					)}
				</>
			)}
			{(tab === "Profile" || !profile) && (
				<>
					<Action
						label="Sign out"
						onPress={async () => {
							const result = await db?.auth.signOut();
							if (result?.error) setMessage(result.error.message);
						}}
					/>
					{!!profile && !!message && <Text style={t.body}>{message}</Text>}
				</>
			)}
		</Shell>
	);
}
export default function Home() {
	const [entry, setEntry] = useState<"welcome" | "auth" | "demo">("welcome");
	const [session, setSession] = useState<Session | null | undefined>(),
		[recover, setRecover] = useState(false),
		[password, setPassword] = useState(""),
		[message, setMessage] = useState("");
	useEffect(() => {
		if (!db) return;
		const subscription = db.auth.onAuthStateChange((event, value) => {
			setSession(value);
			if (event === "PASSWORD_RECOVERY") setRecover(true);
			if (event === "SIGNED_OUT") {
				setRecover(false);
				setEntry("welcome");
			}
		}).data.subscription;
		const listener = AppState.addEventListener("change", (state) => {
			if (state === "active") db?.auth.startAutoRefresh();
			else db?.auth.stopAutoRefresh();
		});
		return () => {
			subscription.unsubscribe();
			listener.remove();
		};
	}, []);
	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }}>
			{session && !recover ? (
				<Member key={session.user.id} session={session} />
			) : entry === "demo" && !db ? (
				<Demo exit={() => setEntry("welcome")} />
			) : (
				<ScrollView
					contentContainerStyle={s.page}
					keyboardShouldPersistTaps="handled"
				>
					{db && session === undefined ? (
						<Text style={t.body}>Restoring account…</Text>
					) : recover && session ? (
						<>
							<Heading title="Reset password" />
							<Field
								label="New password"
								value={password}
								change={setPassword}
								secret
							/>
							<Action
								label="Update password"
								onPress={async () => {
									const { error } = await db!.auth.updateUser({ password });
									if (error) setMessage(error.message);
									else {
										setRecover(false);
										setPassword("");
									}
								}}
							/>
							<Text style={t.body}>{message}</Text>
						</>
					) : entry === "auth" ? (
						<Auth
							back={() => setEntry("welcome")}
							onDemo={!db ? () => setEntry("demo") : undefined}
						/>
					) : (
						<Welcome
							signIn={() => setEntry("auth")}
							demo={!db ? () => setEntry("demo") : undefined}
						/>
					)}
				</ScrollView>
			)}
		</SafeAreaView>
	);
}
