import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Card, Heading, IconTile, type IconName, t } from "./Shell";
import { Action, Field } from "./ui";

const resources: {
	title: string;
	category: string;
	icon: IconName;
	steps: string[];
	source: string;
	publisher: string;
}[] = [
	{
		title: "Build an academic CV",
		category: "Documents",
		icon: "document-text-outline",
		steps: [
			"Lead with the qualifications and projects relevant to the programme.",
			"For each project, say what you did and what changed as a result.",
			"Check the required CV format and length before you submit.",
		],
		source: "https://europass.europa.eu/en/create-europass-cv",
		publisher: "Europass CV builder",
	},
	{
		title: "Draft a motivation letter",
		category: "Documents",
		icon: "create-outline",
		steps: [
			"Connect your study goal to a specific part of the programme.",
			"Use one concrete example to show your preparation.",
			"Check the programme prompt and word limit. Ask a peer mentor for a review of your PDF.",
		],
		source: "https://europass.europa.eu/en/create-europass-cover-letter",
		publisher: "Europass writing guide",
	},
	{
		title: "Check language requirements",
		category: "Eligibility",
		icon: "language-outline",
		steps: [
			"Record which tests, scores, or exemptions each programme accepts.",
			"If a requirement uses CEFR, use its descriptors to understand the level.",
			"Confirm the minimum score and submission deadline on the programme website.",
		],
		source:
			"https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions",
		publisher: "Council of Europe CEFR levels",
	},
	{
		title: "Shortlist Erasmus Mundus programmes",
		category: "Planning",
		icon: "school-outline",
		steps: [
			"Find programmes that match your previous studies and interests.",
			"Check each consortium’s admissions and funding instructions.",
			"Save the programme and record the relevant deadline in your application plan.",
		],
		source:
			"https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters",
		publisher: "European Commission application guide",
	},
];

export default function Resources() {
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState("");
	const [message, setMessage] = useState("");
	const visible = resources.filter((item) =>
		`${item.title} ${item.category}`
			.toLowerCase()
			.includes(query.trim().toLowerCase()),
	);
	return (
		<>
			<Heading
				title="Application resources"
				summary="Practical checklists and official tools for each stage of your application."
			/>
			<Field label="Search resources" value={query} change={setQuery} />
			{visible.length === 0 && (
				<Text style={t.body}>No resources match your search.</Text>
			)}
			{visible.map((item) => (
				<Card key={item.title}>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
						<IconTile icon={item.icon} />
						<View style={{ flex: 1, gap: 3 }}>
							<Text style={t.eyebrow}>{item.category}</Text>
							<Text style={t.cardTitle}>{item.title}</Text>
						</View>
					</View>
					<Action
						label={
							open === item.title ? "Close guide" : `Read guide · ${item.title}`
						}
						tone="light"
						onPress={() => {
							setOpen(open === item.title ? "" : item.title);
							setMessage("");
						}}
					/>
					{open === item.title && (
						<>
							{item.steps.map((step) => (
								<Text key={step} style={t.body}>
									• {step}
								</Text>
							))}
							<Action
								label={item.publisher}
								tone="light"
								onPress={() =>
									void Linking.openURL(item.source).catch(() =>
										setMessage("Could not open the official source."),
									)
								}
							/>
							{!!message && (
								<Text accessibilityLiveRegion="polite" style={t.body}>
									{message}
								</Text>
							)}
						</>
					)}
				</Card>
			))}
		</>
	);
}
