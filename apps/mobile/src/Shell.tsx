import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
export const ink = "#142e2a";
export const forest = "#123c35";
export const mint = "#dcf7c0";
export const cream = "#f7f8ef";
export const muted = "#4f625a";
export const tabs = ["Home", "Explore", "Plan", "Profile"] as const;
export type Tab = (typeof tabs)[number];
const symbols = { Home: "⌂", Explore: "◇", Plan: "□", Profile: "◎" };
export function Shell({
	tab,
	change,
	demo,
	children,
}: {
	tab: Tab;
	change: (tab: Tab) => void;
	demo?: boolean;
	children: ReactNode;
}) {
	return (
		<View style={t.shell}>
			<View style={t.header}>
				<Text style={t.wordmark}>ScholarBridge</Text>
				{demo && <Text style={t.badge}>Demo mode</Text>}
			</View>
			<ScrollView
				key={tab}
				contentContainerStyle={t.content}
				keyboardShouldPersistTaps="handled"
			>
				{children}
			</ScrollView>
			<View style={t.nav} accessibilityRole="tablist">
				{tabs.map((item) => (
					<Pressable
						key={item}
						accessibilityRole="tab"
						accessibilityState={{ selected: item === tab }}
						onPress={() => change(item)}
						style={[t.tab, item === tab && t.active]}
					>
						<Text accessible={false} style={t.tabIcon}>
							{symbols[item]}
						</Text>
						<Text style={t.tabLabel}>{item}</Text>
					</Pressable>
				))}
			</View>
		</View>
	);
}
export function Heading({
	label,
	title,
	summary,
}: {
	label?: string;
	title: string;
	summary?: string;
}) {
	return (
		<View style={{ gap: 7 }}>
			{label && <Text style={t.eyebrow}>{label}</Text>}
			<Text accessibilityRole="header" style={t.title}>
				{title}
			</Text>
			{summary && <Text style={t.body}>{summary}</Text>}
		</View>
	);
}
export function Card({
	children,
	dark = false,
}: {
	children: ReactNode;
	dark?: boolean;
}) {
	return <View style={[t.card, dark && t.dark]}>{children}</View>;
}
export const t = StyleSheet.create({
	shell: { flex: 1, backgroundColor: cream },
	header: {
		paddingHorizontal: 22,
		paddingVertical: 13,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		borderBottomWidth: 1,
		borderBottomColor: "#e2e8da",
	},
	wordmark: {
		fontSize: 20,
		fontWeight: "800",
		color: forest,
		letterSpacing: -0.65,
	},
	badge: {
		fontSize: 12,
		fontWeight: "700",
		color: forest,
		backgroundColor: mint,
		borderRadius: 20,
		paddingHorizontal: 10,
		paddingVertical: 5,
	},
	content: { padding: 20, gap: 15, paddingBottom: 30 },
	nav: {
		paddingHorizontal: 8,
		paddingVertical: 6,
		borderTopWidth: 1,
		borderTopColor: "#e0e7db",
		backgroundColor: "#fff",
		flexDirection: "row",
		gap: 3,
	},
	tab: {
		flex: 1,
		minHeight: 54,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 14,
	},
	active: { backgroundColor: mint },
	tabIcon: { fontSize: 23, lineHeight: 25, color: forest, fontWeight: "700" },
	tabLabel: { color: forest, fontSize: 12, fontWeight: "700" },
	eyebrow: {
		color: "#34665a",
		fontSize: 12,
		letterSpacing: 1,
		fontWeight: "800",
	},
	title: {
		color: ink,
		fontWeight: "800",
		fontSize: 33,
		letterSpacing: -1.15,
		lineHeight: 38,
	},
	body: { fontSize: 15, lineHeight: 22, color: muted },
	card: {
		padding: 17,
		borderRadius: 20,
		backgroundColor: "#fff",
		borderWidth: 1,
		borderColor: "#e0e7d9",
		gap: 10,
	},
	dark: { backgroundColor: forest, borderColor: forest },
	cardTitle: { color: ink, fontSize: 19, fontWeight: "800" },
	light: { color: "#f9ffef" },
	lightBody: { color: "#d4e8d8", fontSize: 15, lineHeight: 22 },
	link: { paddingVertical: 8, color: forest, fontWeight: "800", fontSize: 15 },
	row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
	chip: {
		minHeight: 42,
		justifyContent: "center",
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 22,
		borderWidth: 1,
		borderColor: "#c4d3c7",
	},
	selected: { backgroundColor: mint, borderColor: mint },
});
