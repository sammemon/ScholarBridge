import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Card, Heading, IconTile, MenuRow, t } from "./Shell";
import { db } from "./client";
import { color } from "./palette";
import { Action } from "./ui";

type Props = {
	fullName: string;
	role: string;
	openScholarships: () => void;
	openMentorship: () => void;
	openPlan: () => void;
	openProfile: () => void;
};
type Progress = { done: number; total: number };

export default function MemberHome(props: Props) {
	const [progress, setProgress] = useState<Progress>();
	const [unavailable, setUnavailable] = useState(false);
	const student = props.role === "student";
	const mentor = props.role === "mentor";
	useEffect(() => {
		const client = db;
		if (!student || !client) return;
		let active = true;
		const count = (
			table: "preparation_tasks" | "mentorship_tasks",
			done?: boolean,
		) => {
			const query = client
				.from(table)
				.select("id", { count: "exact", head: true });
			return done === undefined ? query : query.eq("done", done);
		};
		Promise.all([
			count("preparation_tasks"),
			count("preparation_tasks", true),
			count("mentorship_tasks"),
			count("mentorship_tasks", true),
		]).then(
			([personal, personalDone, assigned, assignedDone]) => {
				if (!active) return;
				if (
					personal.error ||
					personalDone.error ||
					assigned.error ||
					assignedDone.error
				)
					setUnavailable(true);
				else
					setProgress({
						done: (personalDone.count ?? 0) + (assignedDone.count ?? 0),
						total: (personal.count ?? 0) + (assigned.count ?? 0),
					});
			},
			() => {
				if (active) setUnavailable(true);
			},
		);
		return () => {
			active = false;
		};
	}, [student]);
	const percent = progress?.total
		? Math.min(100, (progress.done / progress.total) * 100)
		: 0;
	const name = props.fullName.trim().split(/\s+/)[0];
	return (
		<>
			<Heading
				title={name ? `Hello, ${name}.` : "Welcome."}
				summary={
					mentor
						? "Manage your mentorship and help students prepare."
						: student
							? "Choose your next step toward a European scholarship."
							: "Manage your ScholarBridge account."
				}
			/>
			{(student || mentor) && (
				<Card dark>
					<View
						style={{
							flexDirection: "row",
							justifyContent: "space-between",
							alignItems: "center",
							gap: 12,
						}}
					>
						<View style={{ flex: 1, gap: 4 }}>
							<Text style={[t.eyebrow, { color: color.sand }]}>
								{student ? "APPLICATION WORKSPACE" : "MENTOR WORKSPACE"}
							</Text>
							<Text style={[t.cardTitle, t.light, { fontSize: 23 }]}>
								{student ? "Your preparation plan" : "Your mentorships"}
							</Text>
						</View>
						<IconTile
							icon={student ? "flag-outline" : "people-outline"}
							tint="sand"
						/>
					</View>
					{student &&
						(progress ? (
							<>
								<View
									accessibilityRole="progressbar"
									accessibilityValue={{
										min: 0,
										max: 100,
										now: Math.round(percent),
									}}
									style={{
										height: 7,
										borderRadius: 7,
										backgroundColor: color.darkLine,
									}}
								>
									<View
										style={{
											width: `${percent}%`,
											height: 7,
											borderRadius: 7,
											backgroundColor: color.sand,
										}}
									/>
								</View>
								<Text style={t.lightBody}>
									{progress.total
										? `${progress.done} of ${progress.total} tasks complete`
										: "Add your first task to start tracking progress."}
								</Text>
							</>
						) : unavailable ? (
							<Text style={t.lightBody}>
								Progress is temporarily unavailable. You can still open your
								plan.
							</Text>
						) : (
							<ActivityIndicator
								accessibilityLabel="Loading preparation progress"
								color={color.sand}
							/>
						))}
					{mentor && (
						<Text style={t.lightBody}>
							Set your availability, review requests, and open your active
							conversations.
						</Text>
					)}
					<Action
						tone="light"
						label={student ? "Open my plan" : "Open mentorship"}
						onPress={student ? props.openPlan : props.openMentorship}
					/>
				</Card>
			)}
			<Text accessibilityRole="header" style={t.cardTitle}>
				Quick actions
			</Text>
			{student && (
				<MenuRow
					icon="school-outline"
					title="Browse scholarships"
					detail="Check funding and programme requirements."
					onPress={props.openScholarships}
				/>
			)}
			{(student || mentor) && (
				<MenuRow
					icon="people-outline"
					title={student ? "Find peer mentors" : "Review requests"}
					detail={
						student
							? "See recommendations based on your profile."
							: "Set capacity and manage student requests."
					}
					onPress={props.openMentorship}
				/>
			)}
			<MenuRow
				icon="person-outline"
				title="Edit your profile"
				detail={
					student
						? "Update your study goals and preferences."
						: "View and update your account details."
				}
				onPress={props.openProfile}
			/>
		</>
	);
}
