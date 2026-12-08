import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, type ReactNode } from "react";
import {
	AccessibilityInfo,
	Animated,
	Easing,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import type { OnboardingRole } from "./OnboardingForm";
import { color } from "./palette";
import { type IconName } from "./Shell";

export function useEntrance(visible = true) {
	const progress = useRef(new Animated.Value(0)).current;
	useEffect(() => {
		let active = true;
		let animation: Animated.CompositeAnimation | undefined;
		progress.stopAnimation();
		progress.setValue(0);
		if (!visible) return;
		function setMotion(reduced: boolean) {
			if (!active) return;
			animation?.stop();
			if (reduced) {
				progress.setValue(1);
				return;
			}
			animation = Animated.timing(progress, {
				toValue: 1,
				duration: 230,
				easing: Easing.out(Easing.cubic),
				useNativeDriver: Platform.OS !== "web",
			});
			animation.start();
		}
		AccessibilityInfo.isReduceMotionEnabled().then(setMotion, () =>
			setMotion(true),
		);
		const listener = AccessibilityInfo.addEventListener(
			"reduceMotionChanged",
			setMotion,
		);
		return () => {
			active = false;
			listener.remove();
			animation?.stop();
		};
	}, [progress, visible]);
	return progress;
}

export function Reveal({ children }: { children: ReactNode }) {
	const progress = useEntrance();
	const translateY = progress.interpolate({
		inputRange: [0, 1],
		outputRange: [10, 0],
	});
	return (
		<Animated.View
			style={{ opacity: progress, transform: [{ translateY }], gap: 16 }}
		>
			{children}
		</Animated.View>
	);
}

export function EntryFrame({ children }: { children: ReactNode }) {
	return <View style={entry.frame}>{children}</View>;
}

export function EntryBack({
	label,
	onPress,
}: {
	label: string;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={label}
			onPress={onPress}
			style={({ pressed }) => [entry.back, pressed && entry.hover]}
		>
			<Ionicons name="arrow-back" size={18} color={color.accent} />
			<Text style={entry.backText}>{label}</Text>
		</Pressable>
	);
}

export function EntryHeading({
	icon,
	label,
	title,
	summary,
}: {
	icon: IconName;
	label: string;
	title: string;
	summary: string;
}) {
	return (
		<View style={entry.hero}>
			<View accessible={false} style={entry.heroRing} />
			<View style={entry.heroIcon}>
				<Ionicons name={icon} size={22} color={color.navy} />
			</View>
			<Text style={entry.kicker}>{label}</Text>
			<Text accessibilityRole="header" style={entry.heroTitle}>
				{title}
			</Text>
			<Text style={entry.heroBody}>{summary}</Text>
		</View>
	);
}

const roleInfo = {
	student: {
		name: "Student",
		icon: "school-outline",
		summary: "Find scholarships and prepare applications.",
	},
	mentor: {
		name: "Mentor",
		icon: "people-outline",
		summary: "Guide students using your scholarship experience.",
	},
} as const;
export function RolePicker({
	value,
	change,
}: {
	value: OnboardingRole;
	change: (role: OnboardingRole) => void;
}) {
	return (
		<View style={entry.roleStack}>
			{(["student", "mentor"] as const).map((role) => {
				const data = roleInfo[role],
					selected = role === value;
				return (
					<Pressable
						key={role}
						accessibilityRole="radio"
						accessibilityState={{ checked: selected }}
						aria-checked={selected}
						accessibilityLabel={data.name}
						onPress={() => change(role)}
						style={({ pressed }) => [
							entry.role,
							selected && entry.roleSelected,
							pressed && entry.hover,
						]}
					>
						<View style={entry.roleIcon}>
							<Ionicons name={data.icon} size={20} color={color.accent} />
						</View>
						<View style={{ flex: 1, gap: 3 }}>
							<Text style={entry.roleTitle}>{data.name}</Text>
							<Text style={entry.roleBody}>{data.summary}</Text>
						</View>
						<Ionicons
							name={selected ? "checkmark-circle" : "ellipse-outline"}
							size={21}
							color={selected ? color.accent : color.subtle}
						/>
					</Pressable>
				);
			})}
		</View>
	);
}

export const entry = StyleSheet.create({
	frame: { width: "100%", maxWidth: 650, alignSelf: "center", gap: 14 },
	back: {
		alignSelf: "flex-start",
		minHeight: 44,
		flexDirection: "row",
		gap: 8,
		alignItems: "center",
		paddingHorizontal: 8,
		borderRadius: 12,
	},
	backText: { fontSize: 14, fontWeight: "700", color: color.accent },
	hero: {
		position: "relative",
		overflow: "hidden",
		padding: 21,
		borderRadius: 23,
		backgroundColor: color.navy,
		gap: 8,
	},
	heroRing: {
		position: "absolute",
		right: -80,
		top: -96,
		width: 245,
		height: 245,
		borderRadius: 123,
		borderWidth: 1,
		borderColor: "#504579",
	},
	heroIcon: {
		width: 40,
		height: 40,
		borderRadius: 13,
		backgroundColor: color.lime,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 3,
	},
	kicker: {
		fontSize: 10,
		fontWeight: "800",
		letterSpacing: 1.6,
		color: color.lime,
	},
	heroTitle: {
		fontSize: 31,
		lineHeight: 36,
		fontWeight: "800",
		color: color.panel,
		letterSpacing: -0.95,
	},
	heroBody: {
		color: color.violetText,
		fontSize: 14,
		lineHeight: 21,
		maxWidth: 495,
	},
	roleStack: { gap: 9 },
	role: {
		flexDirection: "row",
		alignItems: "center",
		gap: 11,
		padding: 12,
		borderWidth: 1,
		borderColor: color.line,
		borderRadius: 16,
		backgroundColor: color.panel,
		minHeight: 65,
	},
	roleSelected: { borderColor: "#8878E2", backgroundColor: "#F5F2FF" },
	hover: { backgroundColor: color.lavender },
	roleIcon: {
		width: 38,
		height: 38,
		borderRadius: 12,
		backgroundColor: color.lavender,
		alignItems: "center",
		justifyContent: "center",
	},
	roleTitle: { fontSize: 15, fontWeight: "800", color: color.ink },
	roleBody: { fontSize: 13, lineHeight: 18, color: color.subtle },
	surface: {
		padding: 18,
		borderWidth: 1,
		borderColor: color.line,
		borderRadius: 23,
		backgroundColor: color.panel,
		gap: 15,
	},
});
