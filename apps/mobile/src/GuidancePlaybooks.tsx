import { useState } from "react";
import { Text } from "react-native";
import { Card, MenuRow, t, type IconName } from "./Shell";
import { Action } from "./ui";

type Guide = {
	title: string;
	detail: string;
	icon: IconName;
	steps: string[];
};
const studentGuides: Guide[] = [
	{
		title: "Build a shortlist",
		detail: "Compare programmes before committing to an application.",
		icon: "compass-outline",
		steps: [
			"Write down your target degree, subject, preferred intake and funding needs.",
			"For each programme, record the official deadline, prerequisite degree and language requirements.",
			"Save promising options and give each one a target date. Put deadlines that depend on references or test results first.",
		],
	},
	{
		title: "Outline a motivation letter",
		detail: "Turn your experience into a clear application story.",
		icon: "create-outline",
		steps: [
			"Open with the problem you want to study and why it matters to you.",
			"Choose one example with a clear result. Explain your contribution and what it prepared you to do next.",
			"Connect your goal to a specific course, project or research area. Check the programme’s word limit before asking for feedback.",
		],
	},
	{
		title: "Prepare for a mentor review",
		detail: "Get focused feedback on the next application decision.",
		icon: "people-outline",
		steps: [
			"Share the public programme link and its deadline.",
			"Pick one question to review, such as whether a draft answers the scholarship prompt.",
			"Remove your identification numbers, contact details and private grades before sharing a draft.",
		],
	},
];
const mentorGuides: Guide[] = [
	{
		title: "Structure a first session",
		detail: "Agree on a realistic outcome and a follow-up.",
		icon: "chatbubble-outline",
		steps: [
			"Ask the student which application decision they need to make first.",
			"Review the public programme criteria together and agree on the next action.",
			"Record one task, its owner and its target date in the mentoring workspace.",
		],
	},
	{
		title: "Review an application draft",
		detail: "Give feedback the student can act on.",
		icon: "document-text-outline",
		steps: [
			"Start with the programme prompt and identify which part the draft addresses well.",
			"Point out one claim that needs a stronger example or a clearer outcome.",
			"Suggest a revision goal and invite the student to return with an updated draft.",
		],
	},
];
export default function GuidancePlaybooks({
	student,
	openNext,
}: {
	student: boolean;
	openNext: () => void;
}) {
	const [expanded, expand] = useState("");
	const guides = student ? studentGuides : mentorGuides;
	return (
		<>
			<Text accessibilityRole="header" style={t.cardTitle}>
				Guided playbooks
			</Text>
			{guides.map((guide) => (
				<Card key={guide.title}>
					<MenuRow
						icon={guide.icon}
						title={guide.title}
						detail={guide.detail}
						onPress={() => expand(expanded === guide.title ? "" : guide.title)}
					/>
					{expanded === guide.title &&
						guide.steps.map((step, index) => (
							<Text key={step} style={t.body}>
								{index + 1}. {step}
							</Text>
						))}
				</Card>
			))}
			<Action
				label={
					student ? "Open application tracker" : "Open mentoring workspace"
				}
				tone="light"
				onPress={openNext}
			/>
		</>
	);
}
