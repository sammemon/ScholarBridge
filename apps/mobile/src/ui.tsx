import Ionicons from "@expo/vector-icons/Ionicons";
import type { ControlState } from "./EntryDesign";
import { useState } from "react";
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
			accessibilityState={{ disabled }}
			style={({ pressed, hovered, focused }: ControlState) => [
				s.action,
				tone === "light" && s.secondary,
				!disabled &&
					(hovered || focused) &&
					(tone === "light" ? s.secondaryHover : s.actionHover),
				disabled && s.disabled,
				pressed && !disabled && s.pressed,
			]}
		>
			<Text style={[s.actionLabel, tone === "light" && s.secondaryLabel]}>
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
	allowReveal = false,
	multiline = false,
	oneTimeCode = false,
	maxLength,
}: {
	label: string;
	value: string;
	change: (v: string) => void;
	secret?: boolean;
	allowReveal?: boolean;
	multiline?: boolean;
	oneTimeCode?: boolean;
	maxLength?: number;
}) {
	const [focused, setFocused] = useState(false);
	const [revealed, setRevealed] = useState(false);
	const hasToggle = secret && allowReveal;
	return (
		<View>
			<Text style={s.label}>{label}</Text>
			<View style={[s.fieldBox, focused && s.focused]}>
				<TextInput
					accessibilityLabel={label}
					value={value}
					autoCapitalize="none"
					autoComplete={oneTimeCode ? "one-time-code" : undefined}
					keyboardType={
						oneTimeCode
							? "number-pad"
							: label === "Email address"
								? "email-address"
								: "default"
					}
					onChangeText={change}
					onFocus={() => setFocused(true)}
					onBlur={() => setFocused(false)}
					keyboardAppearance="dark"
					selectionColor={color.focus}
					secureTextEntry={secret && !revealed}
					multiline={multiline}
					maxLength={maxLength}
					style={[s.field, multiline && s.multiline]}
				/>
				{hasToggle && (
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={revealed ? "Hide password" : "Show password"}
						onPress={() => setRevealed((value) => !value)}
						style={({ hovered, pressed }: ControlState) => [
							s.reveal,
							(hovered || pressed) && s.secondaryHover,
						]}
					>
						<Ionicons
							name={revealed ? "eye-off-outline" : "eye-outline"}
							size={20}
							color={color.accent}
						/>
					</Pressable>
				)}
			</View>
		</View>
	);
}
export const s = StyleSheet.create({
	page: { flexGrow: 1, padding: 24, gap: 15, backgroundColor: color.canvas },
	brand: { color: color.accent, fontWeight: "700", fontSize: 18 },
	title: { fontSize: 32, fontWeight: "700", color: color.ink },
	body: { fontSize: 16, lineHeight: 24, color: color.subtle },
	label: { fontWeight: "600", color: color.ink, marginBottom: 5 },
	fieldBox: {
		flexDirection: "row",
		alignItems: "center",
		borderWidth: 1,
		borderColor: color.controlLine,
		borderRadius: 9,
		backgroundColor: color.panel,
	},
	field: {
		flex: 1,
		minHeight: 49,
		paddingHorizontal: 13,
		paddingVertical: 11,
		fontSize: 16,
		color: color.ink,
	},
	reveal: {
		width: 46,
		minHeight: 46,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 8,
	},
	focused: { borderColor: color.focus, backgroundColor: color.soft },
	multiline: { minHeight: 96, textAlignVertical: "top" },
	action: {
		padding: 13,
		minHeight: 46,
		justifyContent: "center",
		borderRadius: 10,
		backgroundColor: color.accent,
		alignItems: "center",
	},
	secondary: { backgroundColor: color.soft },
	secondaryHover: { backgroundColor: color.softHover },
	actionHover: { backgroundColor: color.accentHover },
	disabled: { opacity: 0.48 },
	pressed: { opacity: 0.78 },
	secondaryLabel: { color: color.ink },
	actionLabel: { color: color.onAccent, fontWeight: "700", fontSize: 16 },
});
