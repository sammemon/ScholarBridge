import type { DocumentPickerAsset } from "expo-document-picker";
import { Pressable, Text, View } from "react-native";
import {
	evidenceDocuments,
	requiredEvidence,
	type EvidenceKind,
	type EvidenceRole,
} from "../../../packages/verification/evidence";
import { t } from "./Shell";
import { Action, Field } from "./ui";

export type PacketFiles = Partial<Record<EvidenceKind, DocumentPickerAsset>>;
const gradeChoices = [
	["reported", "GPA reported"],
	["pending", "Results pending"],
	["non_gpa", "Uses another grading system"],
] as const;

export default function VerificationPacketFields({
	role,
	details,
	change,
	files,
	pick,
	busy,
}: {
	role: EvidenceRole;
	details: Record<string, string>;
	change: (key: string, value: string) => void;
	files: PacketFiles;
	pick: (kind: EvidenceKind) => void;
	busy: boolean;
}) {
	return (
		<>
			<Field
				label="University student or registration number"
				value={details.student_number ?? ""}
				change={(value) => change("student_number", value)}
				maxLength={80}
			/>
			<Field
				label="Previous semester or latest academic term"
				value={details.term ?? ""}
				change={(value) => change("term", value)}
				maxLength={80}
			/>
			<Text style={t.rowTitle}>
				How does your academic record report grades?
			</Text>
			<View
				accessibilityRole="radiogroup"
				accessibilityLabel="Grade status"
				style={t.row}
			>
				{gradeChoices.map(([value, label]) => (
					<Pressable
						key={value}
						accessibilityRole="radio"
						accessibilityState={{
							checked: details.grade_status === value,
							disabled: busy,
						}}
						aria-checked={details.grade_status === value}
						disabled={busy}
						style={[t.chip, details.grade_status === value && t.selected]}
						onPress={() => change("grade_status", value)}
					>
						<Text style={t.body}>{label}</Text>
					</Pressable>
				))}
			</View>
			{details.grade_status === "reported" && (
				<>
					<Field
						label="Previous semester GPA"
						value={details.sgpa ?? ""}
						change={(value) => change("sgpa", value)}
						maxLength={6}
					/>
					<Field
						label="Cumulative GPA"
						value={details.cgpa ?? ""}
						change={(value) => change("cgpa", value)}
						maxLength={6}
					/>
					<Field
						label="GPA scale (for example 4.0)"
						value={details.scale ?? ""}
						change={(value) => change("scale", value)}
						maxLength={6}
					/>
				</>
			)}
			{requiredEvidence[role].map((kind) => (
				<View key={kind} style={{ gap: 5 }}>
					<Text style={t.rowTitle}>{evidenceDocuments[kind].label}</Text>
					<Text style={t.body}>{evidenceDocuments[kind].help}</Text>
					{!!files[kind] && <Text style={t.body}>{files[kind]?.name}</Text>}
					<Action
						label={`${files[kind] ? "Replace" : "Upload"} ${evidenceDocuments[kind].label.toLowerCase()}`}
						tone="light"
						disabled={busy}
						onPress={() => pick(kind)}
					/>
				</View>
			))}
		</>
	);
}
