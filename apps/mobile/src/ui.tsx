import { Pressable, Text, TextInput, StyleSheet, View } from "react-native";
export function Action({
	label,
	onPress,
	disabled = false,
	tone = "primary",
}: {
	label: string;
	onPress: () => void;
	disabled?: boolean;
	tone?: "primary" | "light";
}) {
	return (
		<Pressable
			accessibilityRole="button"
			disabled={disabled}
			onPress={onPress}
			style={({ pressed }) => [
				s.action,
				tone === "light" && { backgroundColor: "#dcf7c0" },
				{ opacity: disabled || pressed?.valueOf() ? 0.65 : 1 },
			]}
		>
			<Text style={[s.actionLabel, tone === "light" && { color: "#123c35" }]}>
				{label}
			</Text>
		</Pressable>
	);
}
export function Field({
	label,
	value,
	change,
	secret = false,
}: {
	label: string;
	value: string;
	change: (v: string) => void;
	secret?: boolean;
}) {
	return (
		<View>
			<Text style={s.label}>{label}</Text>
			<TextInput
				accessibilityLabel={label}
				value={value}
				autoCapitalize="none"
				onChangeText={change}
				secureTextEntry={secret}
				style={s.field}
			/>
		</View>
	);
}
export const s = StyleSheet.create({
	page: { flexGrow: 1, padding: 24, gap: 15, backgroundColor: "#f7f8ef" },
	brand: { color: "#176b60", fontWeight: "700", fontSize: 18 },
	title: { fontSize: 32, fontWeight: "700", color: "#102f3b" },
	body: { fontSize: 16, lineHeight: 24, color: "#39505c" },
	label: { fontWeight: "600", color: "#233f47", marginBottom: 5 },
	field: {
		padding: 12,
		borderWidth: 1,
		borderColor: "#98aaa9",
		borderRadius: 10,
		backgroundColor: "white",
		fontSize: 16,
		color: "#172d34",
	},
	action: {
		padding: 13,
		borderRadius: 12,
		backgroundColor: "#123c35",
		alignItems: "center",
	},
	actionLabel: { color: "white", fontWeight: "700", fontSize: 16 },
});
