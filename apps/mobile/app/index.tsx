import { useEffect, useState } from "react";
import { Platform, AppState, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Session } from "@supabase/supabase-js";
import Auth from "../src/Auth";
import Academic from "../src/Academic";
import AssistantPanel from "../src/AssistantPanel";
import Explore from "../src/Explore";
import Workspace from "../src/Workspace";
import Mentor from "../src/Mentor";
import { api, db } from "../src/client";
import { Action, Field, s } from "../src/ui";
function Member({ session }: { session: Session }) {
	const [section, setSection] = useState("Profile");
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
	return (
		<>
			{profile ? (
				<>
					<Text style={s.title}>Welcome, {profile.full_name}</Text>
					{(profile.role === "student"
						? [
								"Profile",
								"Scholarships",
								"Mentorship",
								"Preparation",
								"Explore",
								"AI Navigator",
							]
						: profile.role === "mentor"
							? ["Profile", "Mentorship", "Explore", "Mentor Copilot"]
							: []
					).map((tab) => (
						<Text
							key={tab}
							accessibilityRole="button"
							style={s.brand}
							onPress={() => setSection(tab)}
						>
							{tab}
						</Text>
					))}
					{section === "Explore" ? (
						<Explore id={session.user.id} role={profile.role} />
					) : ["AI Navigator", "Mentor Copilot"].includes(section) ? (
						<AssistantPanel token={session.access_token} role={profile.role} />
					) : section !== "Profile" ? (
						<Workspace
							key={section}
							role={profile.role}
							id={session.user.id}
							section={section}
						/>
					) : profile.role === "student" ? (
						<Academic token={session.access_token} />
					) : profile.role === "mentor" ? (
						<Mentor userId={session.user.id} />
					) : (
						<Text>
							Open the administrative dashboard to review applications.
						</Text>
					)}
				</>
			) : (
				<>
					<Text>{message || "Loading account…"}</Text>
					{!!message && (
						<Action label="Retry" onPress={() => setRetry(retry + 1)} />
					)}
				</>
			)}
			<Action
				label="Sign out"
				onPress={async () => {
					const result = await db?.auth.signOut();
					if (result?.error) setMessage(result.error.message);
				}}
			/>
		</>
	);
}
export default function Home() {
	const [session, setSession] = useState<Session | null | undefined>(),
		[recover, setRecover] = useState(false),
		[password, setPassword] = useState(""),
		[message, setMessage] = useState("");
	useEffect(() => {
		if (!db) return;
		const subscription = db.auth.onAuthStateChange((event, value) => {
			setSession(value);
			if (event === "PASSWORD_RECOVERY") setRecover(true);
			if (event === "SIGNED_OUT") setRecover(false);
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
		<SafeAreaView style={{ flex: 1 }}>
			<ScrollView
				contentContainerStyle={s.page}
				keyboardShouldPersistTaps="handled"
			>
				<Text style={s.brand}>ScholarBridge</Text>
				{!db && Platform.OS === "web" ? <Auth /> : !db ? (
					<Text style={s.body}>
						Configure the public Supabase URL and key to connect ScholarBridge.
					</Text>
				) : session === undefined ? (
					<Text>Restoring account…</Text>
				) : recover && session ? (
					<>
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
						<Text>{message}</Text>
					</>
				) : session ? (
					<Member key={session.user.id} session={session} />
				) : (
					<Auth />
				)}
			</ScrollView>
		</SafeAreaView>
	);
}

