import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Action, Field } from "./ui";
import { Card, Heading, Shell, type Tab, t } from "./Shell";

export const demoEmail = "student@scholarbridge.demo";
export const demoPassword = "BridgeDemo2026";
const programmes = [
	{
		name: "Erasmus Mundus Joint Masters",
		detail:
			"Joint master’s degrees at partner universities. Check each consortium for funding and entry requirements.",
		url: "https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters",
	},
	{
		name: "DAAD Scholarship Database",
		detail:
			"Search funding opportunities for postgraduate study and research in Germany.",
		url: "https://www.daad.de/en/studying-in-germany/scholarships/daad-scholarship-database/",
	},
];
const mentors = [
	{
		name: "Sara Khan",
		field: "Data science · Germany",
		note: "Shortlisting programmes and preparing a technical CV.",
	},
	{
		name: "Omar Ali",
		field: "Public policy · Netherlands",
		note: "Application planning and motivation letter feedback.",
	},
];
type Browse = "Scholarships" | "Mentors" | "Community";
export default function Demo({ exit }: { exit: () => void }) {
	const [tab, setTab] = useState<Tab>("Home");
	const [browse, setBrowse] = useState<Browse>("Scholarships");
	const [saved, setSaved] = useState<string[]>([]);
	const [requested, setRequested] = useState<string[]>([]);
	const [tasks, setTasks] = useState([
		{ title: "Shortlist three programmes", done: true },
		{ title: "Draft a one-page CV", done: false },
		{ title: "Ask for two references", done: false },
	]);
	const [newTask, setNewTask] = useState("");
	const [navigator, setNavigator] = useState(false);
	const [focus, setFocus] = useState<
		"Application documents" | "Programme research" | "Interview preparation"
	>("Application documents");
	const [plan, setPlan] = useState("");
	const [notice, setNotice] = useState("");
	const count = tasks.filter((task) => task.done).length;
	function openExplore(section: Browse) {
		setBrowse(section);
		setTab("Explore");
	}
	function addTask(title: string) {
		const value = title.trim();
		if (!value) return;
		setTasks((items) =>
			items.some((task) => task.title === value)
				? items
				: [...items, { title: value, done: false }],
		);
		setNewTask("");
	}
	return (
		<Shell tab={tab} change={setTab} demo>
			{tab === "Home" && (
				<>
					<Heading
						label="STUDENT WORKSPACE"
						title="Hello, Amina."
						summary="Pick up where you left off with your scholarship preparation."
					/>
					<Card dark>
						<Text style={[t.cardTitle, t.light]}>Master’s in Europe</Text>
						<Text style={t.lightBody}>
							{count} of {tasks.length} preparation tasks complete
						</Text>
						<View
							accessibilityRole="progressbar"
							accessibilityValue={{ min: 0, max: tasks.length, now: count }}
							style={{ height: 7, backgroundColor: "#54736a", borderRadius: 8 }}
						>
							<View
								style={{
									width: `${(count / tasks.length) * 100}%`,
									height: 7,
									backgroundColor: "#dcf7c0",
									borderRadius: 8,
								}}
							/>
						</View>
						<Action
							label="Open my plan"
							onPress={() => setTab("Plan")}
							tone="light"
						/>
					</Card>
					<Card>
						<Text style={t.cardTitle}>Find a programme</Text>
						<Text style={t.body}>
							Compare funding options and save the ones you want to revisit.
						</Text>
						<Action
							label="Browse scholarships"
							onPress={() => openExplore("Scholarships")}
						/>
					</Card>
					<Card>
						<Text style={t.cardTitle}>Get peer guidance</Text>
						<Text style={t.body}>
							Find a mentor who has applied in your field.
						</Text>
						<Action
							label="Explore mentors"
							onPress={() => openExplore("Mentors")}
						/>
					</Card>
				</>
			)}
			{tab === "Explore" && (
				<>
					<Heading
						title="Explore"
						summary="Find programmes, peer mentors, and application resources."
					/>
					<View style={t.row}>
						{(["Scholarships", "Mentors", "Community"] as const).map((item) => (
							<Pressable
								key={item}
								accessibilityRole="button"
								accessibilityState={{ selected: browse === item }}
								onPress={() => setBrowse(item)}
								style={[t.chip, browse === item && t.selected]}
							>
								<Text style={t.tabLabel}>{item}</Text>
							</Pressable>
						))}
					</View>
					{browse === "Scholarships" &&
						programmes.map((item) => (
							<Card key={item.name}>
								<Text style={t.cardTitle}>{item.name}</Text>
								<Text style={t.body}>{item.detail}</Text>
								<Action
									label={
										saved.includes(item.name)
											? "Remove saved programme"
											: "Save programme"
									}
									onPress={() =>
										setSaved((items) =>
											items.includes(item.name)
												? items.filter((name) => name !== item.name)
												: [...items, item.name],
										)
									}
								/>
								<Text
									accessibilityRole="link"
									onPress={() => {
										Linking.openURL(item.url).catch(() =>
											setNotice("Could not open the programme website."),
										);
									}}
									style={t.link}
								>
									Official programme site ↗
								</Text>
							</Card>
						))}
					{browse === "Mentors" &&
						mentors.map((item) => (
							<Card key={item.name}>
								<Text style={t.eyebrow}>{item.field}</Text>
								<Text style={t.cardTitle}>{item.name}</Text>
								<Text style={t.body}>{item.note}</Text>
								<Action
									label={
										requested.includes(item.name)
											? "Cancel demo request"
											: "Request demo mentorship"
									}
									onPress={() =>
										setRequested((items) =>
											items.includes(item.name)
												? items.filter((name) => name !== item.name)
												: [...items, item.name],
										)
									}
								/>
							</Card>
						))}
					{browse === "Community" && (
						<>
							<Card>
								<Text style={t.cardTitle}>Build a one-page academic CV</Text>
								<Text style={t.body}>
									Lead with your education and research interests. Use concrete
									outcomes for projects and include only experience that
									supports the programme.
								</Text>
								<Action
									label="Add CV task"
									onPress={() => {
										addTask("Draft a one-page CV");
										setTab("Plan");
									}}
								/>
							</Card>
							<Card>
								<Text style={t.cardTitle}>Ask for references early</Text>
								<Text style={t.body}>
									Share your programme shortlist, deadlines, and a brief summary
									of the work you did with each referee.
								</Text>
								<Action
									label="Add reference task"
									onPress={() => {
										addTask("Ask for two references");
										setTab("Plan");
									}}
								/>
							</Card>
						</>
					)}
					{!!notice && (
						<Text accessibilityLiveRegion="polite" style={t.body}>
							{notice}
						</Text>
					)}
				</>
			)}
			{tab === "Plan" && (
				<>
					<Heading
						title="Application plan"
						summary={`${count} of ${tasks.length} tasks done. Tap a task to update your progress.`}
					/>
					<Card>
						{tasks.map((item) => (
							<Pressable
								key={item.title}
								accessibilityRole="checkbox"
								accessibilityState={{ checked: item.done }}
								onPress={() =>
									setTasks((items) =>
										items.map((task) =>
											task.title === item.title
												? { ...task, done: !task.done }
												: task,
										),
									)
								}
								style={t.chip}
							>
								<Text style={t.body}>
									{item.done ? "✓" : "○"} {item.title}
								</Text>
							</Pressable>
						))}
						<Field label="New task" value={newTask} change={setNewTask} />
						<Action
							label="Add task"
							disabled={!newTask.trim()}
							onPress={() => addTask(newTask)}
						/>
					</Card>
					<Card>
						<Text style={t.cardTitle}>Navigator demo</Text>
						<Text style={t.body}>
							Try an example recommendation for your next step.
						</Text>
						<Action
							label={navigator ? "Hide Navigator" : "Open Navigator"}
							onPress={() => setNavigator(!navigator)}
						/>
						{navigator && (
							<>
								<View style={t.row}>
									{(
										[
											"Application documents",
											"Programme research",
											"Interview preparation",
										] as const
									).map((item) => (
										<Pressable
											key={item}
											accessibilityRole="button"
											accessibilityState={{ selected: focus === item }}
											onPress={() => {
												setFocus(item);
												setPlan("");
											}}
											style={[t.chip, focus === item && t.selected]}
										>
											<Text style={t.tabLabel}>{item}</Text>
										</Pressable>
									))}
								</View>
								<Action
									label="Show sample recommendation"
									onPress={() =>
										setPlan(
											focus === "Application documents"
												? "Compare each programme’s document checklist"
												: focus === "Programme research"
													? "Compare funding, language requirements, and application dates"
													: "Write three examples of how you solved a problem",
										)
									}
								/>
								{!!plan && (
									<>
										<Text style={t.body}>{plan}</Text>
										<Action
											label="Add recommendation to my plan"
											onPress={() => {
												addTask(plan);
												setPlan("");
											}}
										/>
									</>
								)}
							</>
						)}
					</Card>
				</>
			)}
			{tab === "Profile" && (
				<>
					<Heading
						label="DEMO STUDENT"
						title="Amina Iqbal"
						summary="Computer science · Applying for a master’s degree"
					/>
					<Card>
						<Text style={t.cardTitle}>Saved programmes</Text>
						{saved.length ? (
							saved.map((title) => (
								<Text key={title} style={t.body}>
									{title}
								</Text>
							))
						) : (
							<Text style={t.body}>Programmes you save will appear here.</Text>
						)}
					</Card>
					<Card>
						<Text style={t.cardTitle}>Mentorship requests</Text>
						{requested.length ? (
							requested.map((name) => (
								<Text key={name} style={t.body}>
									{name} · Demo request pending
								</Text>
							))
						) : (
							<Text style={t.body}>You haven’t requested mentorship yet.</Text>
						)}
					</Card>
					<Text style={t.body}>
						Demo changes stay on this screen session and reset when you exit.
					</Text>
					<Action label="Exit demo" onPress={exit} />
				</>
			)}
		</Shell>
	);
}
