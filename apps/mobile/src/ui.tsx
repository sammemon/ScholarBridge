import { Pressable, Text, TextInput, StyleSheet, View } from "react-native";
import { color } from "./palette";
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
				tone === "light" && { backgroundColor: color.lime },
				{ opacity: disabled || pressed?.valueOf() ? 0.65 : 1 },
			]}
		>
			<Text style={[s.actionLabel, tone === "light" && { color: color.navy }]}>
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
				keyboardType={label === "Email address" ? "email-address" : "default"}
				onChangeText={change}
				secureTextEntry={secret}
				style={s.field}
			/>
		</View>
	);
}
export const s = StyleSheet.create({
	page: { flexGrow: 1, padding: 24, gap: 15, backgroundColor: color.canvas },
	brand: { color: color.accent, fontWeight: "700", fontSize: 18 },
	title: { fontSize: 32, fontWeight: "700", color: color.ink },
	body: { fontSize: 16, lineHeight: 24, color: color.subtle },
	label: { fontWeight: "600", color: color.ink, marginBottom: 5 },
	field: {
		padding: 12,
		borderWidth: 1,
		borderColor: color.line,
		borderRadius: 14,
		backgroundColor: "white",
		fontSize: 16,
		color: color.ink,
	},
	action: {
		padding: 13,
		minHeight: 46,
		justifyContent: "center",
		borderRadius: 16,
		backgroundColor: color.accent,
		alignItems: "center",
	},
	actionLabel: { color: "white", fontWeight: "700", fontSize: 16 },
});
