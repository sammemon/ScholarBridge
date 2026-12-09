import Ionicons from "@expo/vector-icons/Ionicons";
import {
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
	useWindowDimensions,
} from "react-native";
import { Reveal, type ControlState } from "./EntryDesign";
import { Brand, type IconName } from "./Shell";
import { color } from "./palette";

const actions: { icon: IconName; title: string; description: string }[] = [
	{
		icon: "compass-outline",
		title: "Find funding",
		description:
			"Browse European scholarships and check the official requirements.",
	},
	{
		icon: "people-outline",
		title: "Meet a mentor",
		description: "Get guidance from someone who has earned a scholarship.",
	},
	{
		icon: "bookmark-outline",
		title: "Build your plan",
		description:
			"Save programmes, set target dates, and track each application.",
	},
];

export default function Welcome({
	signIn,
	demo,
}: {
	signIn: () => void;
	demo?: () => void;
}) {
	const { width } = useWindowDimensions();
	const wide = width >= 880;
	return (
		<ScrollView
			style={styles.viewport}
			contentContainerStyle={styles.content}
			keyboardShouldPersistTaps="handled"
		>
			<View style={styles.screen}>
				<Brand />
				<View style={[styles.center, wide && styles.wideCenter]}>
					<View style={[styles.composition, wide && styles.wide]}>
						<View style={styles.intro}>
							<Reveal>
								<View style={styles.line} />
								<Text
									accessibilityRole="header"
									style={[styles.title, wide && styles.wideTitle]}
								>
									Your path to{"\n"}studying in Europe.
								</Text>
								<Text style={styles.description}>
									Find funded degrees, connect with verified peer mentors, and
									prepare your scholarship applications.
								</Text>
							</Reveal>
						</View>
						<View style={styles.guide}>
							{actions.map((item, index) => (
								<View
									key={item.title}
									style={[styles.step, index > 0 && styles.divider]}
								>
									<View style={styles.icon}>
										<Ionicons
											aria-hidden
											name={item.icon}
											size={20}
											color={color.sand}
										/>
									</View>
									<View style={styles.stepCopy}>
										<Text style={styles.stepTitle}>{item.title}</Text>
										<Text style={styles.stepDescription}>
											{item.description}
										</Text>
									</View>
								</View>
							))}
						</View>
					</View>
					<View style={styles.actions}>
						<Pressable
							accessibilityRole="button"
							accessibilityLabel="Get started"
							style={({ pressed, hovered, focused }: ControlState) => [
								styles.primary,
								(hovered || focused) && styles.primaryHover,
								pressed && styles.pressed,
							]}
							onPress={signIn}
						>
							<Text style={styles.primaryText}>Get started</Text>
							<Ionicons
								aria-hidden
								name="arrow-forward"
								size={20}
								color={color.onAccent}
							/>
						</Pressable>
						{demo && (
							<Pressable
								accessibilityRole="button"
								onPress={demo}
								style={({ pressed, hovered, focused }: ControlState) => [
									styles.secondary,
									(hovered || focused) && styles.secondaryHover,
									pressed && styles.pressed,
								]}
							>
								<Text style={styles.secondaryText}>Try the student demo</Text>
							</Pressable>
						)}
					</View>
				</View>
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	viewport: { flex: 1, backgroundColor: color.canvas },
	content: { flexGrow: 1 },
	screen: {
		flexGrow: 1,
		width: "100%",
		maxWidth: 1152,
		alignSelf: "center",
		paddingHorizontal: 22,
		paddingVertical: 22,
	},
	center: {
		flexGrow: 1,
		justifyContent: "center",
		gap: 20,
		paddingVertical: 22,
		width: "100%",
		maxWidth: 520,
		alignSelf: "center",
	},
	composition: { gap: 18 },
	wideCenter: { maxWidth: 1152 },
	wide: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 50,
		maxWidth: 1152,
	},
	intro: { flexShrink: 1, minWidth: 0 },
	line: { width: 44, height: 3, backgroundColor: color.focus },
	title: {
		fontFamily: Platform.select({
			ios: "Georgia",
			android: "serif",
			default: "Georgia, serif",
		}),
		fontSize: 39,
		lineHeight: 43,
		letterSpacing: -0.6,
		color: color.ink,
	},
	wideTitle: { fontSize: 61, lineHeight: 66 },
	description: {
		color: color.subtle,
		maxWidth: 460,
		fontSize: 16,
		lineHeight: 25,
	},
	actions: { gap: 8, width: "100%", maxWidth: 455, marginTop: 1 },
	primary: {
		minHeight: 54,
		paddingHorizontal: 16,
		borderRadius: 10,
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		backgroundColor: color.accent,
	},
	primaryHover: { backgroundColor: color.accentHover },
	primaryText: { color: color.onAccent, fontSize: 16, fontWeight: "800" },
	secondary: {
		minHeight: 46,
		justifyContent: "center",
		alignItems: "center",
		borderWidth: 1,
		borderColor: color.line,
		borderRadius: 10,
	},
	secondaryHover: { borderColor: color.focus, backgroundColor: color.soft },
	secondaryText: { color: color.accent, fontSize: 14, fontWeight: "800" },
	pressed: { opacity: 0.78 },
	guide: {
		width: "100%",
		maxWidth: 455,
		flexShrink: 1,
		paddingHorizontal: 17,
		paddingVertical: 3,
		backgroundColor: color.midnight,
		borderColor: color.darkLine,
		borderWidth: 1,
		borderRadius: 16,
	},
	step: {
		flexDirection: "row",
		alignItems: "center",
		gap: 13,
		paddingVertical: 12,
	},
	divider: {
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: color.darkLine,
	},
	icon: {
		width: 40,
		height: 40,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: color.darkPanel,
		borderRadius: 10,
	},
	stepCopy: { flex: 1, gap: 3 },
	stepTitle: { color: color.ink, fontSize: 15, fontWeight: "800" },
	stepDescription: { color: color.onDarkMuted, fontSize: 13, lineHeight: 18 },
});
