import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Brand, type IconName, t } from "./Shell";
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
		<View style={w.screen}>
			<Brand />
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
			</View>
			<Text style={w.description}>
				Find funded programmes, meet peer mentors, and prepare your next
				application in one place.
			</Text>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel="Get started"
				style={({ pressed }) => [w.primary, pressed && w.pressed]}
				onPress={signIn}
			>
				<Text style={w.primaryText}>Get started</Text>
				<Ionicons name="arrow-forward" size={20} color={color.panel} />
			</Pressable>
			{demo && (
				<Pressable
					accessibilityRole="button"
					onPress={demo}
					style={({ pressed }) => [w.secondary, pressed && t.active]}
				>
					<Ionicons name="play-circle-outline" size={21} color={color.accent} />
					<Text style={w.secondaryText}>Try the student demo</Text>
				</Pressable>
			)}
		</View>
	);
}
const w = StyleSheet.create({
	screen: {
		width: "100%",
		maxWidth: 530,
		alignSelf: "center",
		gap: 16,
		paddingTop: 6,
	},
	hero: {
		padding: 21,
		borderRadius: 26,
		backgroundColor: color.navy,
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
	description: { color: color.subtle, fontSize: 16, lineHeight: 24 },
	primary: {
		backgroundColor: color.accent,
		borderRadius: 17,
		minHeight: 54,
		paddingHorizontal: 18,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	primaryText: { fontSize: 16, fontWeight: "800", color: color.panel },
	pressed: { opacity: 0.8 },
	secondary: {
		borderWidth: 1,
		borderColor: color.line,
		backgroundColor: color.panel,
		borderRadius: 17,
		minHeight: 50,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
	},
	secondaryText: { fontSize: 15, fontWeight: "800", color: color.accent },
});
