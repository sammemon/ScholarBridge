import { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import type { Session } from "@supabase/supabase-js";
import Auth from "../src/Auth";
import AdminDashboard from "../src/AdminDashboard";
import AccountChoice, { type AccountEntry } from "../src/AccountChoice";
import ProfileScreen from "../src/ProfileScreen";
import AssistantPanel from "../src/AssistantPanel";
import GuidancePlaybooks from "../src/GuidancePlaybooks";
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
import {
	Card,
	Heading,
	MenuRow,
	Shell,
	memberTabs,
	type Tab,
	t,
} from "../src/Shell";
import { color } from "../src/palette";
import MemberHome from "../src/MemberHome";
import StudentHome from "../src/StudentHome";
import Resources from "../src/Resources";
import { db } from "../src/client";
import {
	clearDeadlineReminders,
	initializeDeadlineReminders,
} from "../src/deadlineReminders";
import { getMember } from "../src/memberData";
import { Action, Field, s } from "../src/ui";
function Member({
	session,
	adminOnly,
}: {
	session: Session;
	adminOnly: boolean;
}) {
	const onboardingScroll = useRef<ScrollView>(null);
	const [tab, setTab] = useState<Tab>("Home");
	const [onboarding, setOnboarding] = useState(false);
	const [section, setSection] = useState("Scholarships");
	const [catalogueQuery, setCatalogueQuery] = useState("");
	const [planApplication, setPlanApplication] = useState<string>();
	const [profile, setProfile] = useState<{
			full_name: string;
			role: string;
		} | null>(null),
		[message, setMessage] = useState(""),
		[retry, setRetry] = useState(0);
	useEffect(() => {
		let active = true;
		getMember(session.user.id)
			.then((p) => {
				if (active) setProfile(p);
			})
			.catch((e) => {
				if (active) setMessage(e.message);
			});
		return () => {
			active = false;
		};
	}, [session.user.id, retry]);
	const role = profile?.role;
	const guided = session.user.user_metadata?.guided_onboarding === true;
	useEffect(() => {
		if (adminOnly || !guided || (role !== "student" && role !== "mentor"))
			return;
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
	}, [adminOnly, guided, role, session.user.id]);
	const choices =
		role === "student"
			? ["Scholarships", "Resources", "Community"]
			: role === "mentor"
				? ["Resources", "Community"]
				: [];
	const selected = choices.includes(section) ? section : choices[0];
	function open(target: Tab, detail?: string) {
		if (detail) setSection(detail);
		setTab(target);
	}
	function openScholarships(query = "") {
		setCatalogueQuery(query);
		open("Explore", "Scholarships");
	}
	if (profile?.role === "admin" && db) {
		return <AdminDashboard db={db} name={profile.full_name} />;
	}
	if (adminOnly && profile) {
		return (
			<Shell tab="Home" change={() => {}} navigation={[]}>
				<Heading
					title="Administrator access required"
					summary="Sign out to return to account options and open your student or mentor workspace."
				/>
				<Action
					label="Sign out"
					onPress={() =>
						void db?.auth
							.signOut()
							.then(({ error }) => setMessage(error?.message ?? ""))
					}
				/>
				{!!message && <Text style={t.body}>{message}</Text>}
			</Shell>
		);
	}
	if (onboarding && (role === "student" || role === "mentor")) {
		return (
			<ScrollView
				ref={onboardingScroll}
				contentContainerStyle={[
					s.page,
					{ width: "100%", maxWidth: 680, alignSelf: "center" },
				]}
				keyboardShouldPersistTaps="handled"
			>
				<GuidedRegistration
					role={role}
					userId={session.user.id}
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
		<Shell
			tab={tab}
			change={setTab}
			navigation={
				role === "student" || role === "mentor" ? memberTabs : undefined
			}
		>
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
					{tab === "Home" && role === "student" && (
						<StudentHome
							userId={session.user.id}
							name={profile.full_name.trim().split(/\s+/)[0]}
							openScholarships={openScholarships}
							openMentors={() => open("Mentors")}
							openAi={() => open("AI")}
							openPlan={() => open("Plan")}
							openResources={() => open("Explore", "Resources")}
							openVerification={() => setOnboarding(true)}
						/>
					)}
					{tab === "Home" && role !== "student" && (
						<MemberHome
							fullName={profile.full_name}
							role={profile.role}
							openScholarships={() => open("Explore", "Scholarships")}
							openMentorship={() => open("Mentors")}
							openPlan={() => open("AI")}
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
										label={item}
										tone={selected === item ? "primary" : "light"}
										onPress={() =>
											item === "Scholarships"
												? openScholarships()
												: setSection(item)
										}
									/>
								))}
							</View>
							{role === "student" && selected === "Scholarships" && (
								<>
									<Card dark>
										<Text style={t.cardTitle}>Find your next programme</Text>
										<Text style={t.body}>
											Search the published catalogue, save suitable
											opportunities, and turn your shortlist into an application
											plan.
										</Text>
										<Action
											label="Browse application resources"
											tone="light"
											onPress={() => setSection("Resources")}
										/>
									</Card>
									<MenuRow
										icon="list-outline"
										title="Application tracker"
										detail="Saved programmes, deadlines and preparation tasks."
										onPress={() => open("Plan")}
									/>
									<Scholarships
										key={catalogueQuery}
										initialQuery={catalogueQuery}
										openApplication={(id) => {
											setPlanApplication(id);
											open("Plan");
										}}
									/>
								</>
							)}
							{selected === "Resources" && <Resources />}
							{selected === "Community" && (
								<Explore id={session.user.id} role={profile.role} />
							)}
						</>
					)}
					{tab === "Mentors" && (role === "student" || role === "mentor") && (
						<>
							<Heading
								title="Peer mentorship"
								summary={
									role === "student"
										? "Find a mentor and manage messages, tasks and document reviews."
										: "Manage availability, student requests and active mentorships."
								}
							/>
							<Workspace
								role={profile.role}
								id={session.user.id}
								section="Mentorship"
								openResources={() => open("Explore", "Resources")}
								openVerification={() => setOnboarding(true)}
							/>
						</>
					)}
					{tab === "AI" && (role === "student" || role === "mentor") && (
						<>
							<Heading
								title={
									role === "student"
										? "Scholarship guidance"
										: "Mentor guidance"
								}
								summary="Prepare your next steps using guidance grounded in published scholarship sources."
							/>
							<AssistantPanel
								token={session.access_token}
								role={profile.role}
								openVerification={() => setOnboarding(true)}
							/>
							<GuidancePlaybooks
								student={role === "student"}
								openNext={() => open(role === "student" ? "Plan" : "Mentors")}
							/>
						</>
					)}
					{tab === "Plan" && role === "student" && (
						<>
							<Heading
								title="Application tracker"
								summary="Track saved programmes, next deadlines and the tasks you need to finish."
							/>
							<Scholarships
								view="plan"
								userId={session.user.id}
								initialApplication={planApplication}
								openMentors={() => open("Mentors")}
							/>
							<AssignedTasks memberRole="student" />
							<Workspace
								role={profile.role}
								id={session.user.id}
								section="Preparation"
							/>
						</>
					)}
					{tab === "Profile" && (role === "student" || role === "mentor") && (
						<ProfileScreen
							userId={session.user.id}
							name={profile.full_name}
							email={session.user.email}
							role={role}
							openVerification={() => setOnboarding(true)}
							openPlan={() => open("Plan")}
							openMentors={() => open("Mentors")}
							signOut={() =>
								void db?.auth
									.signOut()
									.then(({ error }) => setMessage(error?.message ?? ""))
							}
						/>
					)}
				</>
			)}
			{(!profile ||
				(tab === "Profile" && role !== "student" && role !== "mentor")) && (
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
			{tab === "Profile" && !!profile && !!message && (
				<Text style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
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
		void initializeDeadlineReminders()?.catch(() => {});
		let previousUserId: string | undefined;
		const subscription = db.auth.onAuthStateChange((event, value) => {
			const currentUserId = value?.user.id;
			if (previousUserId && previousUserId !== currentUserId) {
				void clearDeadlineReminders(previousUserId)?.catch(() => {});
			}
			previousUserId = currentUserId;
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
				<Member
					key={session.user.id}
					session={session}
					adminOnly={entry === "auth" && authEntry === "Administrator"}
				/>
			) : entry === "demo" && !db ? (
				<Demo exit={() => setEntry("welcome")} />
			) : showWelcome ? (
				<>
					<Welcome
						signIn={() => setChoiceOpen(true)}
						demo={!db ? () => setEntry("demo") : undefined}
					/>
					<AccountChoice
						administrator={!!db}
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
