import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
import type { ControlState } from "./EntryDesign";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { color } from "./palette";

export const tabs = ["Home", "Explore", "Plan", "Profile"] as const;
export const memberTabs = [
	"Home",
	"Explore",
	"AI",
	"Mentors",
	"Profile",
] as const;
export type Tab = (typeof tabs)[number] | (typeof memberTabs)[number];
export type IconName = ComponentProps<typeof Ionicons>["name"];
const icons: Record<Tab, [IconName, IconName]> = {
	Home: ["home-outline", "home"],
	Explore: ["compass-outline", "compass"],
	Plan: ["list-outline", "list"],
	AI: ["sparkles-outline", "sparkles"],
	Mentors: ["people-outline", "people"],
	Profile: ["person-outline", "person"],
};
export function Mark({ size = 34 }: { size?: number }) {
	return (
		<View style={[t.mark, { width: size, height: size }]}>
			<Image
				source={require("../assets/brand-mark.png")}
				accessible={false}
				style={{ width: size, height: size }}
			/>
		</View>
	);
}
export function Brand() {
	return (
		<View style={t.brand}>
			<Mark />
			<Text style={t.wordmark}>ScholarBridge</Text>
		</View>
	);
}
export function Shell({
	tab,
	change,
	demo,
	wide,
	navigation = tabs,
	children,
}: {
	tab: Tab;
	change: (tab: Tab) => void;
	demo?: boolean;
	wide?: boolean;
	navigation?: readonly Tab[];
	children: ReactNode;
}) {
	return (
		<View style={t.shell}>
			<View style={t.header}>
				<Brand />
				{demo && <Text style={t.badge}>DEMO</Text>}
			</View>
			<ScrollView
				key={tab}
				contentContainerStyle={[t.content, wide && { maxWidth: 1080 }]}
				keyboardShouldPersistTaps="handled"
			>
				{children}
			</ScrollView>
			<View style={t.nav} accessibilityRole="tablist">
				{navigation.map((item) => {
					const selected =
						item === tab ||
						(item === "Home" && tab === "Plan" && !navigation.includes("Plan"));
					return (
						<Pressable
							key={item}
							accessibilityRole="tab"
							accessibilityLabel={item}
							accessibilityState={{ selected }}
							onPress={() => change(item)}
							style={({ pressed, hovered }: ControlState) => [
								t.tab,
								(pressed || hovered) && t.active,
							]}
						>
							<View style={[t.tabPill, selected && t.active]}>
								<Ionicons
									name={icons[item][selected ? 1 : 0]}
									size={21}
									color={selected ? color.accent : color.subtle}
								/>
							</View>
							<Text style={[t.tabLabel, selected && t.tabOn]}>{item}</Text>
						</Pressable>
					);
				})}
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
		<View style={{ gap: 6 }}>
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
export function IconTile({
	icon,
	tint = "soft",
}: {
	icon: IconName;
	tint?: "soft" | "sand";
}) {
	return (
		<View style={[t.tile, tint === "sand" && { backgroundColor: color.sand }]}>
			<Ionicons
				name={icon}
				size={20}
				color={tint === "sand" ? color.midnight : color.accent}
			/>
		</View>
	);
}
export function MenuRow({
	icon,
	title,
	detail,
	onPress,
}: {
	icon: IconName;
	title: string;
	detail: string;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={title}
			onPress={onPress}
			style={({ pressed, hovered, focused }: ControlState) => [
				t.menu,
				(pressed || hovered || focused) && t.active,
			]}
		>
			<IconTile icon={icon} />
			<View style={{ flex: 1, gap: 3 }}>
				<Text style={t.rowTitle}>{title}</Text>
				<Text style={t.body}>{detail}</Text>
			</View>
			<Ionicons name="chevron-forward" size={17} color={color.subtle} />
		</Pressable>
	);
}
export const t = StyleSheet.create({
	shell: { flex: 1, backgroundColor: color.canvas },
	header: {
		minHeight: 62,
		paddingHorizontal: 20,
		paddingVertical: 10,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		borderBottomWidth: 1,
		borderBottomColor: color.line,
		backgroundColor: color.panel,
	},
	brand: { flexDirection: "row", alignItems: "center", gap: 9 },
	mark: {
		backgroundColor: color.panel,
		borderColor: color.line,
		borderWidth: 1,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center",
	},
	wordmark: {
		fontSize: 21,
		fontWeight: "800",
		color: color.ink,
		letterSpacing: -0.8,
	},
	badge: {
		fontSize: 10,
		fontWeight: "800",
		letterSpacing: 1,
		color: color.accent,
		backgroundColor: color.soft,
		borderRadius: 20,
		paddingHorizontal: 10,
		paddingVertical: 6,
	},
	content: {
		padding: 20,
		gap: 15,
		paddingBottom: 30,
		width: "100%",
		maxWidth: 650,
		alignSelf: "center",
	},
	nav: {
		paddingHorizontal: 10,
		paddingTop: 7,
		paddingBottom: 5,
		borderTopWidth: 1,
		borderTopColor: color.line,
		backgroundColor: color.panel,
		flexDirection: "row",
		gap: 4,
	},
	tab: {
		flex: 1,
		minHeight: 52,
		alignItems: "center",
		justifyContent: "center",
		gap: 3,
	},
	tabPill: {
		width: 53,
		height: 29,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	active: { backgroundColor: color.soft },
	tabLabel: { color: color.subtle, fontSize: 12, fontWeight: "700" },
	tabOn: { color: color.accent },
	eyebrow: {
		color: color.accent,
		fontSize: 11,
		letterSpacing: 1.35,
		fontWeight: "800",
	},
	title: {
		color: color.ink,
		fontWeight: "800",
		fontSize: 34,
		letterSpacing: -1.3,
		lineHeight: 40,
	},
	body: { fontSize: 14, lineHeight: 21, color: color.subtle },
	card: {
		padding: 17,
		borderRadius: 22,
		backgroundColor: color.panel,
		borderWidth: 1,
		borderColor: color.line,
		gap: 10,
	},
	dark: { backgroundColor: color.midnight, borderColor: color.darkLine },
	cardTitle: {
		color: color.ink,
		fontSize: 19,
		fontWeight: "800",
		letterSpacing: -0.35,
	},
	light: { color: color.ink },
	lightBody: { color: color.onDarkMuted, fontSize: 14, lineHeight: 21 },
	link: {
		paddingVertical: 9,
		color: color.accent,
		fontWeight: "800",
		fontSize: 15,
	},
	row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
	chip: {
		minHeight: 44,
		justifyContent: "center",
		paddingHorizontal: 13,
		paddingVertical: 8,
		borderRadius: 15,
		borderWidth: 1,
		borderColor: color.line,
		backgroundColor: color.panel,
	},
	selected: { backgroundColor: color.soft, borderColor: color.soft },
	tile: {
		width: 40,
		height: 40,
		borderRadius: 13,
		backgroundColor: color.soft,
		alignItems: "center",
		justifyContent: "center",
	},
	menu: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 13,
		borderRadius: 19,
		borderWidth: 1,
		borderColor: color.line,
		backgroundColor: color.panel,
		minHeight: 65,
	},
	rowTitle: { fontSize: 15, fontWeight: "800", color: color.ink },
});
