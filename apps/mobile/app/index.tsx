import { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import type { Session } from "@supabase/supabase-js";
import Auth from "../src/Auth";
import AccountChoice, { type AccountEntry } from "../src/AccountChoice";
import Academic from "../src/Academic";
import AssistantPanel from "../src/AssistantPanel";
import Explore from "../src/Explore";
import Scholarships from "../src/Scholarships";
import AssignedTasks from "../src/AssignedTasks";
import Workspace from "../src/Workspace";
import Demo from "../src/Demo";
import GuidedRegistration, {
	readOnboardingReview,
} from "../src/GuidedRegistration";
import Welcome from "../src/Welcome";
import SupportContact from "../src/SupportContact";
import { Card, Heading, Shell, type Tab, t } from "../src/Shell";
import { color } from "../src/palette";
import MemberHome from "../src/MemberHome";
import Mentor from "../src/Mentor";
import { db } from "../src/client";
import { getMember } from "../src/memberData";
import { Action, Field, s } from "../src/ui";
function Member({ session }: { session: Session }) {
	const onboardingScroll = useRef<ScrollView>(null);
	const [tab, setTab] = useState<Tab>("Home");
	const [onboarding, setOnboarding] = useState(false);
	const [section, setSection] = useState("Scholarships");
	const [profile, setProfile] = useState<{
			full_name: string;
			role: string;
		} | null>(null),
		[message, setMessage] = useState(""),
		[retry, setRetry] = useState(0);
	useEffect(() => {
		let active = true;
		getMember(session.user.id, session.access_token)
			.then((p) => {
				if (active) setProfile(p);
			})
			.catch((e) => {
				if (active) setMessage(e.message);
			});
		return () => {
			active = false;
		};
	}, [session.access_token, session.user.id, retry]);
	const role = profile?.role;
	const guided = session.user.user_metadata?.guided_onboarding === true;
	useEffect(() => {
		if (!guided || (role !== "student" && role !== "mentor")) return;
		let active = true;
		readOnboardingReview(role, session.user.id).then(
			(review) => {
				if (active && !review) setOnboarding(true);
			},
			() => {
				if (active)
					setMessage(
						"Verification is temporarily unavailable. You can retry from Profile.",
					);
			},
		);
		return () => {
			active = false;
		};
	}, [guided, role, session.user.id]);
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
	if (onboarding && (role === "student" || role === "mentor")) {
		return (
			<ScrollView
				ref={onboardingScroll}
				contentContainerStyle={s.page}
				keyboardShouldPersistTaps="handled"
			>
				<GuidedRegistration
					role={role}
					userId={session.user.id}
					token={session.access_token}
					onStepChange={() =>
						onboardingScroll.current?.scrollTo({ y: 0, animated: false })
					}
					done={() => {
						setOnboarding(false);
						open("Home");
					}}
					back={() => {
						setOnboarding(false);
						open("Profile");
					}}
				/>
			</ScrollView>
		);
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
						<MemberHome
							fullName={profile.full_name}
							role={profile.role}
							openScholarships={() => open("Explore", "Scholarships")}
							openMentorship={() => open("Explore", "Mentorship")}
							openPlan={() => open("Plan")}
							openProfile={() => open("Profile")}
						/>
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
							) : selected === "Scholarships" ? (
								<Scholarships />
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
								<>
									<Scholarships view="plan" />
									<AssignedTasks memberRole="student" />
									<Workspace
										role={profile.role}
										id={session.user.id}
										section="Preparation"
									/>
								</>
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
							{(role === "student" || role === "mentor") && (
								<Action
									label="Profile and verification"
									tone="light"
									onPress={() => setOnboarding(true)}
								/>
							)}
							{role === "student" ? (
								<Academic
									userId={session.user.id}
									token={session.access_token}
								/>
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
					<SupportContact />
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
	const accountScroll = useRef<ScrollView>(null);
	const [entry, setEntry] = useState<"welcome" | "auth" | "demo">("welcome");
	const [choiceOpen, setChoiceOpen] = useState(false);
	const [authEntry, setAuthEntry] = useState<AccountEntry>("Sign in");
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
	const showWelcome =
		entry === "welcome" && !session && (!db || session === null);
	return (
		<SafeAreaView
			style={{
				flex: 1,
				backgroundColor: color.canvas,
			}}
		>
			<StatusBar style="light" />
			{session && !recover ? (
				<Member key={session.user.id} session={session} />
			) : entry === "demo" && !db ? (
				<Demo exit={() => setEntry("welcome")} />
			) : showWelcome ? (
				<>
					<Welcome
						signIn={() => setChoiceOpen(true)}
						demo={!db ? () => setEntry("demo") : undefined}
					/>
					<AccountChoice
						open={choiceOpen}
						close={() => setChoiceOpen(false)}
						choose={(mode) => {
							setAuthEntry(mode);
							setChoiceOpen(false);
							setEntry("auth");
						}}
					/>
				</>
			) : (
				<ScrollView
					ref={accountScroll}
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
							initialMode={authEntry}
							onStepChange={() =>
								accountScroll.current?.scrollTo({ y: 0, animated: false })
							}
							back={() => setEntry("welcome")}
							onDemo={!db ? () => setEntry("demo") : undefined}
						/>
					) : null}
				</ScrollView>
			)}
		</SafeAreaView>
	);
}
