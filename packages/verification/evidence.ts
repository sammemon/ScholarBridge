export type EvidenceRole = "student" | "mentor";
export type EvidenceKind = "identity" | "record" | "award";

export const evidenceDocuments = {
	identity: {
		label: "University student ID",
		help: "Upload your university ID or an official registrar identity letter. Keep your name, institution and student number visible.",
	},
	record: {
		label: "Official academic record",
		help: "Upload the latest transcript or semester result. If results are pending, use current enrollment evidence issued by the university.",
	},
	award: {
		label: "Scholarship award letter",
		help: "Upload the issuer’s letter that names you and the scholarship you received.",
	},
} as const;

export const requiredEvidence: Record<EvidenceRole, readonly EvidenceKind[]> = {
	student: ["identity", "record"],
	mentor: ["identity", "record", "award"],
};

export type GradeStatus = "reported" | "pending" | "non_gpa";
export type EvidenceDetails = {
	institution: string;
	student_number: string;
	term: string;
	grade_status: GradeStatus;
	scale?: number;
	sgpa?: number;
	cgpa?: number;
};
export type EvidencePacket = EvidenceDetails & {
	identity_path: string;
	record_path: string;
};

export const maxEvidenceBytes = 5 * 1024 * 1024;
export const evidenceFormats = [
	{ mime: "application/pdf", extension: "pdf", header: [37, 80, 68, 70, 45] },
	{ mime: "image/jpeg", extension: "jpg", header: [255, 216, 255] },
	{
		mime: "image/png",
		extension: "png",
		header: [137, 80, 78, 71, 13, 10, 26, 10],
	},
] as const;

export function evidenceFormat(bytes: Uint8Array) {
	return evidenceFormats.find(({ header }) =>
		header.every((byte, index) => bytes[index] === byte),
	);
}

export function parseGrade(input: string) {
	return /^\d+(?:[.,]\d{1,2})?$/.test(input.trim())
		? Number(input.trim().replace(",", "."))
		: NaN;
}

export function evidenceDetails(
	input: Record<string, string>,
): EvidenceDetails {
	const institution = input.institution?.trim() ?? "";
	const student_number = input.student_number?.trim() ?? "";
	const term = input.term?.trim() ?? "";
	if (
		!institution ||
		institution.length > 200 ||
		!student_number ||
		student_number.length > 80 ||
		!term ||
		term.length > 80
	) {
		throw new Error(
			"Enter the institution, student number and academic term from your documents.",
		);
	}
	const grade_status = input.grade_status;
	if (grade_status === "pending" || grade_status === "non_gpa")
		return { institution, student_number, term, grade_status };
	const scale = parseGrade(input.scale ?? "");
	const sgpa = parseGrade(input.sgpa ?? "");
	const cgpa = parseGrade(input.cgpa ?? "");
	if (
		grade_status !== "reported" ||
		!(
			scale > 0 &&
			scale <= 100 &&
			sgpa >= 0 &&
			sgpa <= scale &&
			cgpa >= 0 &&
			cgpa <= scale
		)
	) {
		throw new Error(
			"Enter the previous semester GPA and cumulative GPA within the reported grading scale, or choose the status shown on your record.",
		);
	}
	return { institution, student_number, term, grade_status, scale, sgpa, cgpa };
}

export function packetFiles(
	role: EvidenceRole,
	primary: string,
	packet: EvidencePacket | null | undefined,
) {
	if (!packet) return [{ label: "Original submission", path: primary }];
	return requiredEvidence[role].map((kind) => ({
		label: evidenceDocuments[kind].label,
		path:
			kind === "identity"
				? packet.identity_path
				: kind === "record"
					? packet.record_path
					: primary,
	}));
}
