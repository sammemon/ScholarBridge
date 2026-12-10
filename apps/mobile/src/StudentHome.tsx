import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Card, Heading, IconTile, MenuRow, t } from "./Shell";
import { db } from "./client";
import { shortDate } from "./dateOnly";
import { readOnboardingReview } from "./GuidedRegistration";
import { getAcademicDraft } from "./memberData";
import { color } from "./palette";
import { Action } from "./ui";

type Programme = {
	id: string;
	title: string;
	country: string | null;
	degree: string;
	deadline: string | null;
};
type Application = {
	scholarship_id: string;
	status: string;
	target_date: string | null;
};
type Deadline = { id: string; title: string; date: string; label: string };
type Summary = {
	goal?: string;
	destinations?: string;
	verification?: string;
	progress: { done: number; total: number };
	applications: Application[];
	deadlines: Deadline[];
	recommendations: Programme[];
	personalized: boolean;
};

export default function StudentHome({
	userId,
	name,
	openPlan,
	openScholarships,
	openMentors,
	openAi,
	openResources,
	openVerification,
}: {
	userId: string;
	name: string;
	openPlan: () => void;
	openScholarships: (query?: string) => void;
	openMentors: () => void;
	openAi: () => void;
	openResources: () => void;
	openVerification: () => void;
}) {
	const [summary, setSummary] = useState<Summary>();
	const [error, setError] = useState(false);
	const [revision, refresh] = useState(0);
	useEffect(() => {
		const client = db;
		if (!client) return;
		let active = true;
		const count = (
			table: "preparation_tasks" | "mentorship_tasks",
			done?: boolean,
		) => {
			const query = client
				.from(table)
				.select("id", { count: "exact", head: true });
			return done ? query.eq("done", true) : query;
		};
		void Promise.all([
			getAcademicDraft(userId),
			readOnboardingReview("student", userId),
			client
				.from("scholarship_applications")
				.select("scholarship_id,status,target_date"),
			client
				.from("scholarships")
				.select("id,title,country,degree,deadline")
				.eq("published", true)
				.order("title"),
			count("preparation_tasks"),
			count("preparation_tasks", true),
			count("mentorship_tasks"),
			count("mentorship_tasks", true),
		])
			.then(
				([
					academic,
					review,
					saved,
					catalogue,
					personal,
					personalDone,
					assigned,
					assignedDone,
				]) => {
					if (!active) return;
					if (
						saved.error ||
						catalogue.error ||
						personal.error ||
						personalDone.error ||
						assigned.error ||
						assignedDone.error
					) {
						setError(true);
						return;
					}
					const details = academic?.details;
					const goal = details?.["Target degree"]?.trim();
					const destinations = details?.["Destination countries"]?.trim();
					const preferredCountries =
						destinations
							?.toLowerCase()
							.split(",")
							.map((part) => part.trim())
							.filter(Boolean) ?? [];
					const applications = saved.data;
					const programmes = catalogue.data;
					const match = (programme: Programme) =>
						Number(
							!!programme.country &&
								preferredCountries.includes(programme.country.toLowerCase()),
						) *
							2 +
						Number(
							!!goal &&
								programme.degree.toLowerCase().includes(goal.toLowerCase()),
						);
					const savedIds = new Set(
						applications.map((application) => application.scholarship_id),
					);
					const recommendations = programmes
						.filter((programme) => !savedIds.has(programme.id))
						.sort((a, b) => match(b) - match(a))
						.slice(0, 2);
					const deadlines = applications
						.flatMap((application) => {
							const programme = programmes.find(
								(item) => item.id === application.scholarship_id,
							);
							if (
								!programme ||
								application.status === "submitted" ||
								application.status === "decided"
							)
								return [];
							const date = application.target_date || programme.deadline;
							return date
								? [
										{
											id: programme.id,
											title: programme.title,
											date,
											label: application.target_date
												? "Target date"
												: "Published deadline",
										},
									]
								: [];
						})
						.sort((a, b) => a.date.localeCompare(b.date))
						.slice(0, 3);
					setSummary({
						goal,
						destinations,
						verification: review?.status,
						progress: {
							done: (personalDone.count ?? 0) + (assignedDone.count ?? 0),
							total: (personal.count ?? 0) + (assigned.count ?? 0),
						},
						applications,
						deadlines,
						recommendations,
						personalized: recommendations.some(
							(programme) => match(programme) > 0,
						),
					});
				},
			)
			.catch(() => {
				if (active) setError(true);
			});
		return () => {
			active = false;
		};
	}, [userId, revision]);

	const percent = summary?.progress.total
		? Math.round((summary.progress.done / summary.progress.total) * 100)
		: 0;
	const activeApplications = summary?.applications.filter(
		(item) => item.status !== "decided",
	).length;
	const verification = summary?.verification;
	const verificationLabel =
		verification === "approved"
			? "Verified student"
			: verification === "submitted" || verification === "under_review"
				? "Verification in review"
				: verification
					? "Verification needs attention"
					: "Student verification";
	return (
		<>
			<Heading
				title={name ? `Hello, ${name}.` : "Welcome."}
				summary="Your scholarships, deadlines and next steps in one place."
			/>
			<Card dark>
				<View style={styles.feature}>
					<IconTile icon="flag-outline" tint="sand" />
					<View style={styles.fill}>
						<Text style={styles.kicker}>Study goal</Text>
						<Text style={[t.cardTitle, t.light]}>
							{summary?.goal || "Build your application plan"}
						</Text>
						{!!summary?.destinations && (
							<Text style={t.lightBody}>{summary.destinations}</Text>
						)}
					</View>
				</View>
				{summary && (
					<>
						<View style={styles.metrics}>
							<View style={styles.fill}>
								<Text style={styles.number}>{activeApplications}</Text>
								<Text style={t.lightBody}>Active applications</Text>
							</View>
							<View style={styles.fill}>
								<Text style={styles.number}>
									{summary.progress.done}/{summary.progress.total}
								</Text>
								<Text style={t.lightBody}>Preparation tasks done</Text>
							</View>
						</View>
						{summary.progress.total > 0 && (
							<View
								style={styles.track}
								accessibilityRole="progressbar"
								accessibilityLabel="Preparation progress"
								accessibilityValue={{ min: 0, max: 100, now: percent }}
							>
								<View style={[styles.progress, { width: `${percent}%` }]} />
							</View>
						)}
					</>
				)}
				<Action label="Open application plan" onPress={openPlan} />
			</Card>
			{error ? (
				<Card>
					<Text style={t.body}>
						Your student overview is temporarily unavailable.
					</Text>
					<Action
						label="Retry overview"
						tone="light"
						onPress={() => {
							setError(false);
							refresh((value) => value + 1);
						}}
					/>
				</Card>
			) : !summary ? (
				<ActivityIndicator
					accessibilityLabel="Loading student overview"
					color={color.accent}
				/>
			) : (
				<>
					<Card>
						<View style={styles.feature}>
							<IconTile icon="calendar-outline" />
							<Text accessibilityRole="header" style={t.cardTitle}>
								Deadlines and targets
							</Text>
						</View>
						{summary.deadlines.map((deadline) => (
							<View key={deadline.id} style={styles.divider}>
								<Text style={t.rowTitle}>{deadline.title}</Text>
								<Text style={t.body}>
									{deadline.label} · {shortDate(deadline.date)}
								</Text>
							</View>
						))}
						{summary.deadlines.length === 0 && (
							<Text style={t.body}>
								Add target dates to saved applications to see them here.
							</Text>
						)}
						<Action
							label="Manage target dates"
							tone="light"
							onPress={openPlan}
						/>
					</Card>
					<MenuRow
						icon="shield-checkmark-outline"
						title={verificationLabel}
						detail={
							verification === "approved"
								? "Your verified profile unlocks AI guidance for eligible students."
								: "Track your evidence review and see what to do next."
						}
						onPress={openVerification}
					/>
					{summary.recommendations.length > 0 && (
						<>
							<Text accessibilityRole="header" style={t.cardTitle}>
								{summary.personalized
									? "Scholarships to explore"
									: "From the scholarship catalogue"}
							</Text>
							{summary.recommendations.map((programme) => (
								<MenuRow
									key={programme.id}
									icon="school-outline"
									title={programme.title}
									detail={[programme.country, programme.degree]
										.filter(Boolean)
										.join(" · ")}
									onPress={() => openScholarships(programme.title)}
								/>
							))}
						</>
					)}
				</>
			)}
			<Text accessibilityRole="header" style={t.cardTitle}>
				Preparation toolkit
			</Text>
			<MenuRow
				icon="book-outline"
				title="Application resources"
				detail="CVs, motivation letters and language requirements."
				onPress={openResources}
			/>
			<MenuRow
				icon="sparkles-outline"
				title="AI Navigator"
				detail="Get guidance on application steps and save suggested tasks."
				onPress={openAi}
			/>
			<MenuRow
				icon="people-outline"
				title="Peer mentorship"
				detail="Compare mentor matches and keep up with your conversations."
				onPress={openMentors}
			/>
		</>
	);
}

const styles = StyleSheet.create({
	feature: { flexDirection: "row", alignItems: "center", gap: 12 },
	fill: { flex: 1, gap: 4 },
	kicker: { color: color.sand, fontSize: 13, fontWeight: "700" },
	metrics: {
		flexDirection: "row",
		gap: 16,
		borderTopWidth: 1,
		borderTopColor: color.darkLine,
		paddingTop: 14,
	},
	number: { color: color.ink, fontSize: 26, fontWeight: "800" },
	track: {
		height: 7,
		borderRadius: 7,
		backgroundColor: color.darkLine,
		overflow: "hidden",
	},
	progress: { height: 7, borderRadius: 7, backgroundColor: color.sand },
	divider: {
		gap: 3,
		borderTopWidth: 1,
		borderTopColor: color.line,
		paddingTop: 9,
	},
});
