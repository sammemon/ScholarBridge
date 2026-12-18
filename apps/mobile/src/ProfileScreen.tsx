import { useEffect, useState } from "react";
import {
	AppState,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import Academic from "./Academic";
import { readOnboardingReview, type Review } from "./GuidedRegistration";
import { getAcademicDraft, type AcademicDraft } from "./memberData";
import { color } from "./palette";
import { Card, Heading, IconTile, MenuRow, t } from "./Shell";
import SupportContact from "./SupportContact";
import { Action } from "./ui";
import { verificationCopy } from "./verificationStatus";
import { academicReadiness } from "./academicReadiness";

export default function ProfileScreen({
	userId,
	name,
	email,
	role,
	openVerification,
	openMentors,
	openPlan,
	openExplore,
	openAssistant,
	signOut,
}: {
	userId: string;
	name: string;
	email?: string;
	role: "student" | "mentor";
	openVerification: () => void;
	openMentors: () => void;
	openPlan: () => void;
	openExplore: () => void;
	openAssistant: () => void;
	signOut: () => void;
}) {
	const { width } = useWindowDimensions();
	const split = width >= 840;
	const [review, setReview] = useState<Review | null>();
	const [reviewError, setReviewError] = useState(false);
	const [academic, setAcademic] = useState<AcademicDraft | null>();
	const [edit, setEdit] = useState<number>();
	const [revision, refresh] = useState(0);
	useEffect(() => {
		const appState = AppState.addEventListener("change", (state) => {
			if (state === "active") refresh((value) => value + 1);
		});
		return () => appState.remove();
	}, []);
	useEffect(() => {
		let active = true;
		setReviewError(false);
		readOnboardingReview(role, userId).then(
			(value) => {
				if (active) setReview(value);
			},
			() => {
				if (active) setReviewError(true);
			},
		);
		if (role === "student")
			getAcademicDraft(userId).then(
				(value) => {
					if (active) setAcademic(value);
				},
				() => {
					if (active) setAcademic(null);
				},
			);
		return () => {
			active = false;
		};
	}, [role, userId, revision]);
	const verification = verificationCopy(review?.status);
	const initials = name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0])
		.join("")
		.toUpperCase();
	const details = academic?.details;
	const readiness = academicReadiness(details ?? {});
	if (edit !== undefined)
		return (
			<Academic
				userId={userId}
				section={edit}
				close={() => {
					setEdit(undefined);
					refresh((value) => value + 1);
				}}
			/>
		);
	return (
		<>
			<Heading title="Your account" />
			<View style={styles.identity}>
				<View style={styles.avatar}>
					<Text style={styles.initials}>{initials || "SB"}</Text>
				</View>
				<View style={styles.identityCopy}>
					<Text style={styles.name}>{name}</Text>
					{email && (
						<Text selectable style={t.body}>
							{email}
						</Text>
					)}
					<Text style={t.eyebrow}>
						{role === "student" ? "Student" : "Mentor"}
					</Text>
				</View>
			</View>
			<View style={[styles.columns, split && styles.split]}>
				<View style={styles.column}>
					<Card dark>
						<Text accessibilityRole="header" style={t.cardTitle}>
							Available now
						</Text>
						{role === "student" ? (
							<>
								<Text style={t.body}>
									Explore scholarships, check published requirements, save
									applications, and use your plan while your evidence is being
									reviewed.
								</Text>
								<Action label="Explore scholarships" onPress={openExplore} />
								<Action
									label="Open application plan"
									tone="light"
									onPress={openPlan}
								/>
							</>
						) : (
							<>
								<Text style={t.body}>
									Use the preparation guides and set up your mentoring
									availability. Students can find you once your mentor
									application is approved and you have openings.
								</Text>
								<Action
									label="Open mentoring workspace"
									onPress={openMentors}
								/>
							</>
						)}
						<Action
							label="Open AI and playbooks"
							tone="light"
							onPress={openAssistant}
						/>
					</Card>
					<Card>
						<View style={styles.row}>
							<IconTile
								icon={
									review?.status === "approved"
										? "shield-checkmark"
										: "shield-outline"
								}
							/>
							<View style={styles.identityCopy}>
								<Text style={t.rowTitle}>Verification</Text>
								<Text accessibilityLiveRegion="polite" style={t.body}>
									{reviewError
										? "Couldn’t refresh verification"
										: review === undefined
											? "Checking status…"
											: verification.title}
								</Text>
							</View>
						</View>
						{review !== undefined && !reviewError && (
							<Text style={t.body}>{verification.detail}</Text>
						)}
						{review?.status !== "approved" && (
							<Text style={t.body}>
								{role === "student"
									? "Approval and confirmed email unlock live Gemini Navigator."
									: "Approval and confirmed email unlock live Gemini Copilot. Approval is also required for your mentor listing."}
							</Text>
						)}
						<Action
							label={
								review === null
									? "Start verification"
									: /changes_requested|additional_information/.test(
												review?.status ?? "",
											)
										? "Update evidence"
										: "Open verification"
							}
							tone="light"
							onPress={openVerification}
						/>
						{reviewError && (
							<Action
								label="Retry status check"
								tone="light"
								onPress={() => refresh((value) => value + 1)}
							/>
						)}
					</Card>
				</View>
				<View style={styles.column}>
					{role === "student" && (
						<>
							<Text accessibilityRole="header" style={t.cardTitle}>
								Academic profile
							</Text>
							{academic !== undefined && (
								<Card>
									<Text style={t.rowTitle}>
										{readiness.percent}% of core profile details recorded
									</Text>
									<Text style={t.body}>
										These details help tailor your scholarship search and
										preparation plan.
									</Text>
									{readiness.sections.map((section) => (
										<Text key={section.label} style={t.body}>
											{section.label} · {section.documented}/{section.total}
											{section.missing.length
												? ` · Add ${section.missing.join(", ")}`
												: ""}
										</Text>
									))}
									<Text style={t.body}>
										Scholarship eligibility depends on each provider’s
										requirements.
									</Text>
								</Card>
							)}
							<MenuRow
								icon="person-outline"
								title="Personal details"
								detail={
									[details?.Nationality, details?.["Country of residence"]]
										.filter(Boolean)
										.join(" · ") || "Nationality, residence and language"
								}
								onPress={() => setEdit(0)}
							/>
							<MenuRow
								icon="school-outline"
								title="Education"
								detail={
									[details?.University, details?.["Degree program"]]
										.filter(Boolean)
										.join(" · ") || "University, degree and academic record"
								}
								onPress={() => setEdit(1)}
							/>
							<MenuRow
								icon="compass-outline"
								title="Study goals"
								detail={
									[
										details?.["Target degree"],
										details?.["Destination countries"],
									]
										.filter(Boolean)
										.join(" · ") || "Study level, destinations and funding"
								}
								onPress={() => setEdit(2)}
							/>
							<MenuRow
								icon="clipboard-outline"
								title="Application readiness"
								detail="CV, statement, language tests and references"
								onPress={() => setEdit(3)}
							/>
							<MenuRow
								icon="people-outline"
								title="Mentorship preferences"
								detail="Guidance, language and availability"
								onPress={() => setEdit(4)}
							/>
						</>
					)}
					<Card>
						<Text accessibilityRole="header" style={t.cardTitle}>
							Account
						</Text>
						<SupportContact />
						<Action label="Sign out" tone="light" onPress={signOut} />
					</Card>
				</View>
			</View>
		</>
	);
}

const styles = StyleSheet.create({
	columns: { gap: 16 },
	split: { flexDirection: "row", alignItems: "flex-start" },
	column: { flex: 1, minWidth: 0, gap: 12 },
	identity: {
		backgroundColor: color.darkPanel,
		borderColor: color.darkLine,
		borderWidth: 1,
		borderRadius: 24,
		padding: 20,
		flexDirection: "row",
		alignItems: "center",
		gap: 16,
	},
	avatar: {
		width: 64,
		height: 64,
		borderRadius: 20,
		backgroundColor: color.sand,
		alignItems: "center",
		justifyContent: "center",
	},
	initials: { color: color.midnight, fontSize: 24, fontWeight: "800" },
	identityCopy: { flex: 1, gap: 4 },
	name: { color: color.ink, fontSize: 24, fontWeight: "800" },
	row: { flexDirection: "row", alignItems: "center", gap: 12 },
});
