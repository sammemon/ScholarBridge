import { expect, it } from "vitest";
import {
	compareUniversityRecord,
	readUniversityExport,
	summarizeEvidenceText,
} from "../packages/verification/compare";
import {
	evidenceDetails,
	type EvidencePacket,
} from "../packages/verification/evidence";

const input = {
	institution: "Fixture University",
	student_number: "SB-001",
	term: "Fall 2026",
	grade_status: "reported",
	sgpa: "3.2",
	cgpa: "3.6",
	scale: "4",
};
const packet: EvidencePacket = {
	...evidenceDetails(input),
	identity_path: "fixture/id.jpg",
	record_path: "fixture/record.pdf",
};

it("validates GPA values and accepts a university record without GPA results", () => {
	expect(evidenceDetails(input)).toMatchObject({
		sgpa: 3.2,
		cgpa: 3.6,
		scale: 4,
	});
	expect(() => evidenceDetails({ ...input, cgpa: "4.01" })).toThrow(
		/grading scale/,
	);
	expect(
		evidenceDetails({ ...input, grade_status: "pending" }),
	).not.toHaveProperty("cgpa");
});

it("compares an exact registrar record and reports missing or conflicting values", () => {
	const data = readUniversityExport(
		JSON.stringify({
			institution: "Fixture University",
			source_reference: "Registrar test export",
			records: [
				{
					student_number: "SB 001",
					full_name: "Sample Student",
					term: "Fall 2026",
					sgpa: 3.2,
					cgpa: 3.7,
				},
			],
		}),
	);
	expect(
		compareUniversityRecord(data, packet, "Sample Student", "student").fields,
	).toEqual([
		{ label: "Applicant name", result: "Matches" },
		{ label: "Academic term", result: "Matches" },
		{ label: "Previous semester GPA", result: "Matches" },
		{ label: "Cumulative GPA", result: "Differs" },
		{ label: "GPA scale", result: "Missing" },
	]);
	expect(
		compareUniversityRecord(
			{ ...data, records: [...data.records, ...data.records] },
			packet,
			"Sample Student",
			"student",
		).fields,
	).toEqual([]);
	expect(
		compareUniversityRecord(
			{ ...data, institution: "Different University" },
			packet,
			"Sample Student",
			"student",
		).fields,
	).toEqual([]);
});

it("flags payment receipt language and distinguishes semester and cumulative grades", () => {
	const findings = summarizeEvidenceText(
		"Fixture University\nSample Student\nSB-001\nFee receipt\nSGPA 3.20\nCGPA 3.70",
		packet,
		"Sample Student",
	);
	expect(findings).toContain(
		"The text mentions a fee or payment receipt. Confirm the file is the required document type.",
	);
	expect(findings).toContain("Semester GPA: matches the declared value.");
	expect(findings).toContain(
		"Cumulative GPA: differs from the declared value.",
	);
});
