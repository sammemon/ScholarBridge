import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Mark, type IconName } from "./Shell";
import { color } from "./palette";
const stops: { icon: IconName; label: string }[] = [
	{ icon: "compass-outline", label: "Discover" },
	{ icon: "people-outline", label: "Connect" },
	{ icon: "flag-outline", label: "Prepare" },
];
export default function Welcome({
	signIn,
	demo,
}: {
	signIn: () => void;
	demo?: () => void;
}) {
	return (
		<ScrollView
			style={w.viewport}
			contentContainerStyle={w.content}
			keyboardShouldPersistTaps="handled"
		>
			<View style={w.screen}>
				<View style={w.brand}>
					<Mark />
					<Text style={w.wordmark}>ScholarBridge</Text>
				</View>
				<View style={w.hero}>
					<View accessible={false} style={w.ringLarge} />
					<View accessible={false} style={w.ringSmall} />
					<View style={w.route}>
						{stops.map((stop, index) => (
							<View key={stop.label} style={w.stop}>
								<View style={[w.stopIcon, index === 2 && w.arrival]}>
									<Ionicons
										name={stop.icon}
										size={21}
										color={index === 2 ? color.navy : color.panel}
									/>
								</View>
								<Text style={w.stopLabel}>{stop.label}</Text>
							</View>
						))}
					</View>
					<Text style={w.category}>EUROPEAN SCHOLARSHIPS</Text>
					<Text accessibilityRole="header" style={w.heroTitle}>
						Study in Europe.{"\n"}Make a plan.
					</Text>
					<Text style={w.description}>
						Find funded programmes, meet peer mentors, and prepare your next
						application in one place.
					</Text>
				</View>
				<View style={w.actions}>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel="Get started"
						style={({ pressed }) => [w.primary, pressed && w.pressed]}
						onPress={signIn}
					>
						<Text style={w.primaryText}>Get started</Text>
						<Ionicons name="arrow-forward" size={20} color={color.navy} />
					</Pressable>
					{demo && (
						<Pressable
							accessibilityRole="button"
							onPress={demo}
							style={({ pressed }) => [w.secondary, pressed && w.pressed]}
						>
							<Ionicons
								name="play-circle-outline"
								size={21}
								color={color.violetText}
							/>
							<Text style={w.secondaryText}>Try the student demo</Text>
						</Pressable>
					)}
				</View>
			</View>
		</ScrollView>
	);
}
const w = StyleSheet.create({
	viewport: { flex: 1, backgroundColor: color.navy },
	content: { flexGrow: 1 },
	screen: {
		flexGrow: 1,
		width: "100%",
		maxWidth: 530,
		alignSelf: "center",
		paddingHorizontal: 23,
		paddingTop: 18,
		paddingBottom: 18,
	},
	brand: { flexDirection: "row", alignItems: "center", gap: 10 },
	wordmark: {
		color: color.panel,
		fontSize: 21,
		fontWeight: "800",
		letterSpacing: -0.6,
	},
	hero: {
		flexGrow: 1,
		flexShrink: 0,
		justifyContent: "center",
		paddingVertical: 26,
		overflow: "hidden",
		gap: 13,
	},
	ringLarge: {
		position: "absolute",
		right: -120,
		top: -110,
		width: 335,
		height: 335,
		borderRadius: 168,
		borderWidth: 1,
		borderColor: "#4C447E",
	},
	ringSmall: {
		position: "absolute",
		right: -75,
		top: -65,
		width: 246,
		height: 246,
		borderRadius: 123,
		borderWidth: 1,
		borderColor: "#4C447E",
	},
	route: {
		flexDirection: "row",
		justifyContent: "space-between",
		paddingVertical: 9,
		marginBottom: 2,
	},
	stop: { alignItems: "center", gap: 6, flex: 1 },
	stopIcon: {
		backgroundColor: "#453B7A",
		borderRadius: 15,
		width: 45,
		height: 45,
		alignItems: "center",
		justifyContent: "center",
	},
	arrival: { backgroundColor: color.lime },
	stopLabel: { fontSize: 12, fontWeight: "700", color: color.violetText },
	category: {
		color: color.lime,
		fontSize: 11,
		letterSpacing: 1.4,
		fontWeight: "800",
	},
	heroTitle: {
		color: color.panel,
		fontSize: 40,
		lineHeight: 44,
		fontWeight: "800",
		letterSpacing: -1.65,
	},
	description: {
		color: color.violetText,
		fontSize: 16,
		lineHeight: 24,
		maxWidth: 390,
	},
	actions: { gap: 10, paddingTop: 12 },
	primary: {
		backgroundColor: color.lime,
		borderRadius: 17,
		minHeight: 54,
		paddingHorizontal: 18,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	primaryText: { fontSize: 16, fontWeight: "800", color: color.navy },
	pressed: { opacity: 0.8 },
	secondary: {
		borderWidth: 1,
		borderColor: "#61598D",
		backgroundColor: "#302859",
		borderRadius: 17,
		minHeight: 50,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
	},
	secondaryText: { fontSize: 15, fontWeight: "800", color: color.panel },
});
