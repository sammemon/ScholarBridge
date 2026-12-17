import Ionicons from "@expo/vector-icons/Ionicons";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Linking,
	Pressable,
	ScrollView,
	Text,
	View,
} from "react-native";
import { Brand, type IconName } from "./Shell";
import { Action } from "./ui";
import { color } from "./palette";
import { admin } from "./adminStyles";
import AdminReviews from "./AdminReviews";
import AdminOperations from "./AdminOperations";

const tabs = [
	["Overview", "grid-outline"],
	["Students", "school-outline"],
	["Mentors", "people-outline"],
	["Operations", "settings-outline"],
] as const satisfies readonly (readonly [string, IconName])[];
type Tab = (typeof tabs)[number][0];

export default function AdminDashboard({
	db,
	name,
}: {
	db: SupabaseClient;
	name: string;
}) {
	const [tab, setTab] = useState<Tab>("Overview");
	const [counts, setCounts] = useState<number[] | null>(null);
	const [error, setError] = useState("");
	const [revision, refresh] = useState(0);
	useEffect(() => {
		if (tab !== "Overview") return;
		let active = true;
		setCounts(null);
		setError("");
		Promise.all([
			db
				.from("student_verifications")
				.select("id", { count: "exact", head: true })
				.eq("status", "submitted"),
			db
				.from("mentor_applications")
				.select("user_id", { count: "exact", head: true })
				.in("status", ["submitted", "under_review"]),
			db
				.from("reports")
				.select("id", { count: "exact", head: true })
				.eq("resolved", false),
		]).then(
			(results) => {
				if (!active) return;
				if (results.some((result) => result.error))
					setError("Could not load the workspace totals. Try again.");
				else setCounts(results.map((result) => result.count ?? 0));
			},
			() => {
				if (active) setError("Could not reach ScholarBridge. Try again.");
			},
		);
		return () => {
			active = false;
		};
	}, [db, revision, tab]);

	return (
		<View style={admin.shell}>
			<View style={admin.header}>
				<Brand />
				<Text style={admin.staff}>Administration</Text>
			</View>
			<ScrollView
				key={tab}
				contentContainerStyle={admin.page}
				keyboardShouldPersistTaps="handled"
			>
				{tab === "Overview" && (
					<>
						<View style={admin.hero}>
							<Ionicons
								name="shield-checkmark-outline"
								size={28}
								color={color.sand}
							/>
							<Text style={admin.title} accessibilityRole="header">
								Admin dashboard
							</Text>
							<Text style={admin.body}>Signed in as {name}</Text>
						</View>
						<View style={admin.hero}>
							<Text accessibilityRole="header" style={admin.heading}>
								Sentinel evidence review
							</Text>
							<Text style={admin.body}>
								Run document reading and registrar comparison from the secure
								web console. Review decisions can be recorded here or in the
								console.
							</Text>
							<Action
								label="Open Sentinel web console"
								tone="light"
								onPress={() =>
									void Linking.openURL(
										"https://sammemon.github.io/ScholarBridge/#sentinel-title",
									).catch(() =>
										setError("Couldn’t open the Sentinel web console."),
									)
								}
							/>
						</View>
						<Text style={admin.heading} accessibilityRole="header">
							Needs attention
						</Text>
						{!counts && !error && (
							<ActivityIndicator
								color={color.accent}
								accessibilityLabel="Loading workspace totals"
							/>
						)}
						{[
							"Student verifications",
							"Mentor applications",
							"Community reports",
						].map((label, index) => (
							<Pressable
								key={label}
								accessibilityRole="button"
								accessibilityLabel={
									counts ? `${label}, ${counts[index]} open` : label
								}
								onPress={() => setTab(tabs[index + 1][0])}
								style={({ pressed }) => [
									admin.metric,
									pressed && admin.pressed,
								]}
							>
								<View style={admin.icon}>
									<Ionicons
										name={tabs[index + 1][1]}
										size={22}
										color={color.accent}
									/>
								</View>
								<Text style={[admin.label, admin.fill]}>{label}</Text>
								<Text style={admin.number}>{counts?.[index] ?? "—"}</Text>
								<Ionicons
									name="chevron-forward"
									size={18}
									color={color.subtle}
								/>
							</Pressable>
						))}
						{!!error && (
							<Text style={admin.body} accessibilityLiveRegion="polite">
								{error}
							</Text>
						)}
						<Action
							label="Refresh overview"
							tone="light"
							onPress={() => refresh((value) => value + 1)}
						/>
						<Action
							label="Sign out"
							tone="light"
							onPress={async () => {
								const { error } = await db.auth.signOut();
								if (error) setError(error.message);
							}}
						/>
					</>
				)}
				{(tab === "Students" || tab === "Mentors") && (
					<AdminReviews db={db} kind={tab} />
				)}
				{tab === "Operations" && <AdminOperations db={db} />}
			</ScrollView>
			<View style={admin.nav} accessibilityRole="tablist">
				{tabs.map(([label, icon]) => (
					<Pressable
						key={label}
						accessibilityRole="tab"
						accessibilityLabel={label}
						accessibilityState={{ selected: tab === label }}
						onPress={() => setTab(label)}
						style={({ pressed }) => [admin.tab, pressed && admin.pressed]}
					>
						<View style={[admin.tabIcon, tab === label && admin.selected]}>
							<Ionicons
								name={icon}
								size={20}
								color={tab === label ? color.accent : color.subtle}
							/>
						</View>
						<Text
							style={[admin.tabLabel, tab === label && admin.selectedLabel]}
						>
							{label}
						</Text>
					</Pressable>
				))}
			</View>
		</View>
	);
}
