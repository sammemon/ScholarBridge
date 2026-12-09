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
import type { PressableStateCallbackType } from "react-native";
import type { OnboardingRole } from "./OnboardingForm";
import { color } from "./palette";
import { type IconName } from "./Shell";

export type ControlState = PressableStateCallbackType & {
	hovered?: boolean;
	focused?: boolean;
};

export function EntrySteps({ step }: { step: number }) {
	const labels = ["Account type", "Account details", "Confirm email"];
	return (
		<View
			style={entry.steps}
			accessibilityLabel={`Step ${step + 1} of ${labels.length}. ${labels[step]}`}
		>
			{labels.map((label, index) => (
				<View key={label} style={{ flex: 1, gap: 6 }}>
					<View style={[entry.stepBar, index <= step && entry.stepBarActive]} />
					<Text style={[entry.stepLabel, index === step && entry.stepCurrent]}>
						{label}
					</Text>
				</View>
			))}
		</View>
	);
}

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
			style={({ pressed, hovered }: ControlState) => [
				entry.back,
				(pressed || hovered) && entry.hover,
			]}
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
	label?: string;
	title: string;
	summary: string;
}) {
	return (
		<View style={entry.hero}>
			<View style={entry.heroIcon}>
				<Ionicons name={icon} size={22} color={color.midnight} />
			</View>
			{label && <Text style={entry.kicker}>{label}</Text>}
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
		summary:
			"Explore funded degrees, build an application plan, and request guidance from verified peers.",
	},
	mentor: {
		name: "Mentor",
		icon: "people-outline",
		summary:
			"Share your scholarship experience, verify your award, and guide students through applications.",
	},
} as const;
export function RolePicker({
	value,
	change,
}: {
	value?: OnboardingRole;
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
						style={({ pressed, hovered }: ControlState) => [
							entry.role,
							selected && entry.roleSelected,
							(pressed || hovered) && entry.hover,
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
	hero: { paddingVertical: 4, paddingHorizontal: 2, gap: 9 },
	steps: { flexDirection: "row", gap: 12, paddingHorizontal: 2 },
	stepBar: { height: 3, backgroundColor: color.line, borderRadius: 3 },
	stepBarActive: { backgroundColor: color.accent },
	stepLabel: { color: color.subtle, fontSize: 11 },
	stepCurrent: { color: color.accent, fontWeight: "800" },
	selectionSummary: {
		gap: 5,
		backgroundColor: color.soft,
		borderRadius: 10,
		padding: 13,
	},
	heroIcon: {
		width: 40,
		height: 40,
		borderRadius: 13,
		backgroundColor: color.sand,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 3,
	},
	kicker: {
		fontSize: 10,
		fontWeight: "800",
		letterSpacing: 1.6,
		color: color.accent,
	},
	heroTitle: {
		fontFamily: Platform.select({
			ios: "Georgia",
			android: "serif",
			default: "Georgia, serif",
		}),
		fontSize: 32,
		lineHeight: 37,
		color: color.ink,
		letterSpacing: -0.5,
	},
	heroBody: {
		color: color.subtle,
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
		borderRadius: 12,
		backgroundColor: color.panel,
		minHeight: 78,
	},
	roleSelected: { borderColor: color.focus, backgroundColor: color.soft },
	hover: { backgroundColor: color.soft },
	roleIcon: {
		width: 38,
		height: 38,
		borderRadius: 12,
		backgroundColor: color.soft,
		alignItems: "center",
		justifyContent: "center",
	},
	roleTitle: { fontSize: 15, fontWeight: "800", color: color.ink },
	roleBody: { fontSize: 13, lineHeight: 18, color: color.subtle },
	surface: {
		padding: 18,
		borderWidth: 1,
		borderColor: color.line,
		borderRadius: 15,
		backgroundColor: color.panel,
		gap: 15,
	},
});
