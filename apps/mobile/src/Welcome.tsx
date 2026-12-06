import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card, cream, forest, mint, t } from "./Shell";
export default function Welcome({
	signIn,
	demo,
}: {
	signIn: () => void;
	demo?: () => void;
}) {
	return (
		<View style={styles.screen}>
			<View style={styles.brand}>
				<View style={styles.mark}>
					<Text style={styles.markLabel}>↗</Text>
				</View>
				<Text style={t.wordmark}>ScholarBridge</Text>
			</View>
			<View style={styles.hero}>
				<View style={styles.orbitOuter} />
				<View style={styles.orbitInner} />
				<View style={styles.dot} />
				<Text style={styles.label}>EUROPEAN SCHOLARSHIPS</Text>
				<Text accessibilityRole="header" style={styles.title}>
					Your next degree starts here.
				</Text>
				<Text style={styles.summary}>
					Find scholarship opportunities, get guidance from peer mentors, and
					build a plan for your application.
				</Text>
			</View>
			<Card>
				<Text style={t.cardTitle}>Explore your options</Text>
				<Text style={t.body}>
					Browse funding programmes and see the steps you can take before you
					apply.
				</Text>
			</Card>
			<Pressable
				onPress={signIn}
				accessibilityRole="button"
				style={styles.primary}
			>
				<Text style={styles.primaryText}>Get started</Text>
				<Text style={styles.primaryText}>→</Text>
			</Pressable>
			{demo && (
				<Pressable
					onPress={demo}
					accessibilityRole="button"
					style={styles.secondary}
				>
					<Text style={t.link}>Try the student demo</Text>
				</Pressable>
			)}
		</View>
	);
}
const styles = StyleSheet.create({
	screen: { gap: 16 },
	brand: {
		flexDirection: "row",
		gap: 10,
		alignItems: "center",
		marginBottom: 3,
	},
	mark: {
		width: 39,
		height: 39,
		backgroundColor: forest,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	markLabel: { fontSize: 25, fontWeight: "800", color: mint },
	hero: {
		padding: 22,
		paddingTop: 44,
		paddingBottom: 28,
		backgroundColor: forest,
		borderRadius: 25,
		overflow: "hidden",
		gap: 15,
	},
	orbitOuter: {
		position: "absolute",
		width: 200,
		height: 200,
		right: -84,
		top: -91,
		borderRadius: 100,
		borderWidth: 1,
		borderColor: "#52766a",
	},
	orbitInner: {
		position: "absolute",
		width: 150,
		height: 150,
		right: -62,
		top: -65,
		borderRadius: 75,
		borderWidth: 1,
		borderColor: "#729687",
	},
	dot: {
		position: "absolute",
		width: 10,
		height: 10,
		borderRadius: 5,
		right: 72,
		top: 31,
		backgroundColor: mint,
	},
	label: { color: mint, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
	title: {
		color: cream,
		fontSize: 43,
		lineHeight: 47,
		letterSpacing: -1.8,
		fontWeight: "800",
	},
	summary: { fontSize: 16, lineHeight: 24, color: "#d7ead9", maxWidth: 380 },
	primary: {
		backgroundColor: mint,
		borderRadius: 16,
		paddingHorizontal: 18,
		minHeight: 56,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	primaryText: { color: forest, fontWeight: "800", fontSize: 17 },
	secondary: { alignItems: "center", minHeight: 44, justifyContent: "center" },
});
