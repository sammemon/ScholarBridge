import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ControlState } from "./EntryDesign";
import { t } from "./Shell";
import { color } from "./palette";
import { Field, s } from "./ui";

export default function ChoiceField({
	label,
	value,
	change,
	choices,
	multiple = false,
}: {
	label: string;
	value: string;
	change: (value: string) => void;
	choices: readonly string[];
	multiple?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const [manual, setManual] = useState(false);
	const [query, setQuery] = useState("");
	const selected = multiple
		? value
				.split(",")
				.map((item) => item.trim())
				.filter(Boolean)
		: [value];
	const matches = choices.filter((choice) =>
		choice.toLowerCase().includes(query.trim().toLowerCase()),
	);

	function select(choice: string) {
		if (multiple) {
			change(
				(selected.includes(choice)
					? selected.filter((item) => item !== choice)
					: [...selected, choice]
				).join(", "),
			);
		} else {
			change(choice);
			setOpen(false);
		}
		setQuery("");
	}

	return (
		<View style={styles.root}>
			{manual ? (
				<>
					<Field label={label} value={value} change={change} maxLength={200} />
					<Text
						accessibilityRole="button"
						style={t.link}
						onPress={() => {
							setOpen(true);
							setManual(false);
						}}
					>
						Choose from list
					</Text>
				</>
			) : (
				<>
					<Text style={s.label}>{label}</Text>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={`${label}: ${value || "Choose"}`}
						accessibilityState={{ expanded: open }}
						onPress={() => {
							setQuery("");
							setOpen(!open);
						}}
						style={({ pressed, hovered, focused }: ControlState) => [
							styles.button,
							(open || pressed || hovered || focused) && styles.active,
						]}
					>
						<Text style={[styles.value, !value && styles.placeholder]}>
							{value || "Choose an option"}
						</Text>
						<Ionicons
							aria-hidden
							name={open ? "chevron-up" : "chevron-down"}
							size={19}
							color={color.accent}
						/>
					</Pressable>
					{open && (
						<View style={styles.results}>
							<Field
								label={`Search ${label.replace(" (optional)", "").toLowerCase()}`}
								value={query}
								change={setQuery}
							/>
							{matches.slice(0, 6).map((choice) => {
								const checked = selected.includes(choice);
								return (
									<Pressable
										key={choice}
										accessibilityRole={multiple ? "checkbox" : "radio"}
										accessibilityLabel={choice}
										accessibilityState={{ checked }}
										aria-checked={checked}
										onPress={() => select(choice)}
										style={({ pressed, hovered }: ControlState) => [
											styles.option,
											(checked || pressed || hovered) && styles.highlight,
										]}
									>
										<Text style={styles.value}>{choice}</Text>
										{checked && (
											<Ionicons
												aria-hidden
												name="checkmark"
												size={18}
												color={color.accent}
											/>
										)}
									</Pressable>
								);
							})}
							{matches.length === 0 && (
								<Text style={t.body}>No options match your search.</Text>
							)}
							{matches.length > 6 && (
								<Text style={t.body}>Search to see more options.</Text>
							)}
							<Text
								accessibilityRole="button"
								style={t.link}
								onPress={() => {
									setOpen(false);
									setManual(true);
									if (query.trim() && !value) change(query.trim());
								}}
							>
								Enter manually
							</Text>
						</View>
					)}
				</>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	root: { gap: 3 },
	button: {
		minHeight: 49,
		paddingHorizontal: 13,
		paddingVertical: 11,
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		backgroundColor: color.panel,
		borderWidth: 1,
		borderColor: color.controlLine,
		borderRadius: 9,
	},
	active: { borderColor: color.focus, backgroundColor: color.soft },
	value: { flex: 1, color: color.ink, fontSize: 15, lineHeight: 20 },
	placeholder: { color: color.subtle },
	results: {
		padding: 10,
		gap: 4,
		borderRadius: 9,
		borderWidth: 1,
		borderColor: color.line,
		backgroundColor: color.canvas,
	},
	option: {
		minHeight: 44,
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderRadius: 7,
		padding: 9,
	},
	highlight: { backgroundColor: color.soft },
});
