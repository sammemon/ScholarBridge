import { Linking, Text, View } from "react-native";
import { useState } from "react";
import { Card, t } from "./Shell";
import { shortDate } from "./dateOnly";
import { Action } from "./ui";

type Programme = {
	id: string;
	title: string;
	country: string | null;
	degree: string;
	field: string | null;
	funding: string | null;
	deadline: string | null;
	requirements: string;
	source: string;
	checked_on: string;
};

export default function ScholarshipComparison({
	items,
	close,
	remove,
}: {
	items: Programme[];
	close: () => void;
	remove: (id: string) => void;
}) {
	const [error, setError] = useState("");
	const fields: { title: string; read: (programme: Programme) => string }[] = [
		{ title: "Country", read: (p) => p.country || "Not recorded" },
		{ title: "Degree level", read: (p) => p.degree },
		{
			title: "Academic field",
			read: (p) => p.field || "Check the official source",
		},
		{ title: "Funding", read: (p) => p.funding || "Check the official source" },
		{
			title: "Published deadline",
			read: (p) =>
				p.deadline ? shortDate(p.deadline) : "Check the official source",
		},
		{ title: "Recorded requirements", read: (p) => p.requirements },
		{ title: "Source last checked", read: (p) => shortDate(p.checked_on) },
	];
	return (
		<Card>
			<Text accessibilityRole="header" style={t.cardTitle}>
				Compare scholarships
			</Text>
			<Text style={t.body}>
				Use the linked official instructions to confirm language tests,
				documents and programme-specific rules.
			</Text>
			{items.length < 2 && (
				<Text style={t.body}>Add a second programme to compare.</Text>
			)}
			{fields.map((field) => (
				<View key={field.title} style={{ gap: 5 }}>
					<Text accessibilityRole="header" style={t.rowTitle}>
						{field.title}
					</Text>
					{items.map((programme) => (
						<Text key={programme.id} style={t.body}>
							{programme.title} · {field.read(programme)}
						</Text>
					))}
				</View>
			))}
			{items.map((programme) => (
				<View key={programme.id} style={{ gap: 6 }}>
					<Action
						label={`Official source · ${programme.title}`}
						tone="light"
						onPress={() => {
							setError("");
							void Linking.openURL(programme.source).catch(() =>
								setError("Couldn’t open the official source."),
							);
						}}
					/>
					<Action
						label={`Remove ${programme.title} from comparison`}
						tone="light"
						onPress={() => remove(programme.id)}
					/>
				</View>
			))}
			{!!error && (
				<Text accessibilityLiveRegion="polite" style={t.body}>
					{error}
				</Text>
			)}
			<Action label="Close comparison" tone="light" onPress={close} />
		</Card>
	);
}
