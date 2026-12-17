import { type EvidencePacket, type EvidenceRole, parseGrade } from "./evidence";

type RecordValue = string | number | null;
type UniversityRecord = Record<string, RecordValue>;
export type UniversityExport = {
	institution: string;
	source_reference: string;
	records: UniversityRecord[];
};
export type Comparison = {
	label: string;
	result: "Matches" | "Differs" | "Missing";
};

function normalized(value: string | number) {
	return String(value)
		.normalize("NFKC")
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();
}

function registration(value: RecordValue | undefined) {
	return value == null ? "" : normalized(value).replaceAll(" ", "");
}

export function readUniversityExport(raw: string): UniversityExport {
	const file = JSON.parse(raw);
	if (
		!file ||
		typeof file.institution !== "string" ||
		!file.institution.trim() ||
		typeof file.source_reference !== "string" ||
		!file.source_reference.trim() ||
		!Array.isArray(file.records) ||
		!file.records.length ||
		file.records.some(
			(row: unknown) =>
				!row ||
				typeof row !== "object" ||
				Array.isArray(row) ||
				typeof (row as UniversityRecord).student_number !== "string" ||
				!registration((row as UniversityRecord).student_number) ||
				Object.values(row).some(
					(value) =>
						value !== null &&
						typeof value !== "string" &&
						typeof value !== "number",
				),
		)
	) {
		throw new Error(
			"Use an authorized JSON export with an institution, a source reference and records containing a student_number.",
		);
	}
	return file;
}

export function compareUniversityRecord(
	dataset: UniversityExport,
	packet: EvidencePacket,
	fullName: string | undefined,
	role: EvidenceRole,
	award?: { scholarship: string; year?: string },
	academicStatus?: string,
) {
	if (normalized(dataset.institution) !== normalized(packet.institution))
		return {
			message:
				"The export names a different institution. Use the correct registrar record.",
			fields: [],
		};
	const matched = dataset.records.filter(
		(row) =>
			registration(row.student_number) === registration(packet.student_number),
	);
	if (matched.length !== 1)
		return {
			message: matched.length
				? "Multiple records share this student number. Ask the registrar to clarify."
				: "The student number was not found in the supplied export. Ask the registrar to check the identifier and coverage dates.",
			fields: [],
		};
	const record = matched[0];
	const fields: Comparison[] = [];
	function compare(
		key: string,
		label: string,
		claim?: string | number,
		numeric = false,
	) {
		if (claim == null || claim === "") return;
		const actual = record[key];
		const result =
			actual == null || actual === ""
				? "Missing"
				: (
							numeric
								? parseGrade(String(actual)) === claim
								: normalized(actual) === normalized(claim)
						)
					? "Matches"
					: "Differs";
		fields.push({ label, result });
	}
	compare("full_name", "Applicant name", fullName);
	compare("term", "Academic term", packet.term);
	compare("academic_status", "Enrollment status", academicStatus);
	compare("sgpa", "Previous semester GPA", packet.sgpa, true);
	compare("cgpa", "Cumulative GPA", packet.cgpa, true);
	compare("scale", "GPA scale", packet.scale, true);
	if (role === "mentor" && award) {
		compare("scholarship", "Scholarship name", award.scholarship);
		compare("award_year", "Award year", award.year);
	}
	return {
		message:
			"Found one student number in the supplied export. Check the source and any differences before deciding.",
		fields,
	};
}

export function summarizeEvidenceText(
	raw: string,
	packet: EvidencePacket,
	fullName?: string,
	scholarship?: string,
) {
	return analyzeEvidenceText(raw, packet, fullName, scholarship).notes;
}

export function analyzeEvidenceText(
	raw: string,
	packet: EvidencePacket,
	fullName?: string,
	scholarship?: string,
) {
	if (!raw.trim())
		return {
			notes: ["No readable text was extracted. Inspect the document manually."],
			needsReview: true,
		};
	const text = normalized(raw);
	const compact = text.replaceAll(" ", "");
	const checks = [
		fullName && ["Applicant name", text.includes(normalized(fullName))],
		["University name", text.includes(normalized(packet.institution))],
		["Student number", compact.includes(registration(packet.student_number))],
		scholarship && ["Scholarship name", text.includes(normalized(scholarship))],
	].filter((item): item is [string, boolean] => Array.isArray(item));
	const findings = checks.map(
		([label, found]) =>
			`${label}: ${found ? "located in extracted text" : "not located in extracted text"}.`,
	);
	let needsReview =
		/\b(?:fee receipt|payment receipt|tuition receipt|bank challan|fee challan)\b/.test(
			text,
		);
	if (needsReview)
		findings.push(
			"The text mentions a fee or payment receipt. Confirm the file is the required document type.",
		);
	for (const [label, pattern, claim] of [
		[
			"Semester GPA",
			/\b(?:sgpa|semester\s+gpa)\s*[:=]?\s*(\d+(?:[.,]\d{1,2})?)/i,
			packet.sgpa,
		],
		[
			"Cumulative GPA",
			/\b(?:cgpa|cumulative\s+gpa)\s*[:=]?\s*(\d+(?:[.,]\d{1,2})?)/i,
			packet.cgpa,
		],
	] as const) {
		const score = raw.match(pattern)?.[1];
		if (claim != null && score) {
			const matches = parseGrade(score) === claim;
			needsReview ||= !matches;
			findings.push(
				`${label}: ${matches ? "matches the declared value" : "differs from the declared value"}.`,
			);
		}
	}
	return { notes: findings, needsReview };
}
