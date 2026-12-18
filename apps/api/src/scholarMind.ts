import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Router } from "express";
import { z } from "zod";
import { rank, readTraits } from "../../../packages/matching-engine/index";
import {
	assessErasmus,
	chinaTypeAChecks,
	eligibilityFor,
	knowledgeCorridorChecks,
	officialEligibility,
	planHecEligibility,
} from "../../../packages/matching-engine/eligibility";

const input = z.discriminatedUnion("intent", [
	z
		.object({
			intent: z.literal("student-plan"),
			programmeId: z.string().uuid().optional(),
			degreeStatus: z
				.enum([
					"Unknown",
					"Bachelor completed",
					"Final year",
					"Recognised equivalent",
					"Other",
				])
				.optional(),
			graduates: z.enum(["Yes", "No", "Unknown"]).optional(),
			level: z.enum(["Bachelor", "Master", "PhD"]).optional(),
			answers: z
				.record(z.enum(["Yes", "No", "Unsure"]))
				.refine((answers) => Object.keys(answers).length <= 8)
				.optional(),
		})
		.strict(),
	z.object({ intent: z.literal("mentor-workload") }).strict(),
	z.object({ intent: z.literal("verification-queue") }).strict(),
]);
export type ScholarMindInput = z.infer<typeof input>;
type StudentPlan = Extract<ScholarMindInput, { intent: "student-plan" }>;
type Role = "student" | "mentor" | "admin";
type Context = {
	db: SupabaseClient;
	userId: string;
	role: Role;
	signal: AbortSignal;
};
const source = z
	.string()
	.url()
	.refine((value) => {
		if (!URL.canParse(value)) return false;
		const url = new URL(value);
		return url.protocol === "https:" && !url.username && !url.password;
	});
const catalogueEntry = z.object({
	id: z.string().uuid(),
	title: z.string(),
	degree: z.string(),
	country: z.string().nullable(),
	source,
	requirements: z.string(),
	checked_on: z.string(),
	deadline: z.string().nullable(),
});
const mentorEntry = z.object({
	id: z.string().uuid(),
	full_name: z.string(),
	scholarship: z.string(),
	traits: z.unknown(),
	capacity: z.number().int().nonnegative(),
	active: z.number().int().nonnegative(),
});
const details = z.record(z.unknown());
const count = z.number().int().nonnegative();
const resultCard = z.object({
	title: z.string(),
	description: z.string(),
	source: source.optional(),
	programmeId: z.string().uuid().optional(),
	degreeCheck: z.boolean().optional(),
	nextAction: z.string().max(165).optional(),
});
type Card = z.infer<typeof resultCard>;
type Step = { name: string; status: "completed" | "unavailable" };
export type ScholarMindRun = {
	id: string;
	summary: string;
	cards: Card[];
	steps: Step[];
};

const tools = {
	academic: {
		role: "student",
		output: details,
		async read({ db, userId, signal }: Context) {
			const result = await db
				.from("academic_profiles")
				.select("details")
				.eq("user_id", userId)
				.abortSignal(signal)
				.maybeSingle();
			if (result.error) throw result.error;
			return result.data?.details ?? {};
		},
	},
	catalogue: {
		role: "student",
		output: z.array(catalogueEntry).max(12),
		async read({ db, signal }: Context, programmeId?: string) {
			let query = db
				.from("scholarships")
				.select(
					"id,title,degree,country,source,requirements,checked_on,deadline",
				)
				.eq("published", true);
			if (programmeId) query = query.eq("id", programmeId);
			const result = await query.order("title").limit(12).abortSignal(signal);
			if (result.error) throw result.error;
			return result.data;
		},
	},
	mentors: {
		role: "student",
		output: z.array(mentorEntry).max(60),
		async read({ db, signal }: Context) {
			const result = await db
				.rpc("mentor_directory")
				.order("id")
				.limit(60)
				.abortSignal(signal);
			if (result.error) throw result.error;
			return result.data;
		},
	},
	workload: {
		role: "mentor",
		output: z.object({ pending: count, active: count, approved: z.boolean() }),
		async read({ db, userId, signal }: Context) {
			const approval = await db
				.from("mentor_applications")
				.select("status")
				.eq("user_id", userId)
				.abortSignal(signal)
				.maybeSingle();
			if (approval.error) throw approval.error;
			if (approval.data?.status !== "approved")
				return { pending: 0, active: 0, approved: false };
			const query = (status: string) =>
				db
					.from("mentorships")
					.select("id", { count: "exact", head: true })
					.eq("mentor_id", userId)
					.eq("status", status);
			const [pending, active] = await Promise.all([
				query("pending").abortSignal(signal),
				query("active")
					.gt("end_at", new Date().toISOString())
					.abortSignal(signal),
			]);
			if (pending.error || active.error)
				throw new Error("Workload unavailable");
			return { pending: pending.count, active: active.count, approved: true };
		},
	},
	queue: {
		role: "admin",
		output: z.object({ students: count, mentors: count, reports: count }),
		async read({ db, signal }: Context) {
			const [students, mentors, reports] = await Promise.all([
				db
					.from("student_verifications")
					.select("id", { count: "exact", head: true })
					.eq("status", "submitted")
					.abortSignal(signal),
				db
					.from("mentor_applications")
					.select("user_id", { count: "exact", head: true })
					.eq("status", "submitted")
					.abortSignal(signal),
				db
					.from("reports")
					.select("id", { count: "exact", head: true })
					.eq("resolved", false)
					.abortSignal(signal),
			]);
			if (students.error || mentors.error || reports.error)
				throw new Error("Queue unavailable");
			return {
				students: students.count,
				mentors: mentors.count,
				reports: reports.count,
			};
		},
	},
} as const;
type Tool = keyof typeof tools;
const intentRoles = {
	"student-plan": "student",
	"mentor-workload": "mentor",
	"verification-queue": "admin",
} as const;

function words(value: unknown) {
	return typeof value === "string"
		? value
				.split(",")
				.map((part) => part.trim())
				.filter(Boolean)
		: [];
}

function programmeCards(
	rows: z.infer<typeof catalogueEntry>[],
	request: StudentPlan,
): Card[] {
	const today = new Date().toISOString().slice(0, 10);
	return rows.map((entry) => {
		const rule = eligibilityFor(entry.source, entry.deadline);
		const erasmus =
			rule === "erasmus"
				? assessErasmus(
						request.degreeStatus ?? "Unknown",
						request.graduates ?? "Unknown",
					)
				: null;
		const closed = !!entry.deadline && entry.deadline < today;
		const hecChecks =
			rule === "knowledge-corridor"
				? knowledgeCorridorChecks
				: rule === "china-type-a" && request.level
					? chinaTypeAChecks(request.level)
					: [];
		const hec =
			request.programmeId === entry.id &&
			request.answers &&
			hecChecks.length &&
			(rule === "china-type-a" || rule === "knowledge-corridor")
				? planHecEligibility(rule, hecChecks, request.answers, closed)
				: null;
		const finding = erasmus
			? `${erasmus.status}. ${erasmus.reason} ${erasmus.next}`
			: hec
				? [
						hec.status + ".",
						hec.next,
						...hec.findings
							.filter((item) => item.outcome === "Gap")
							.map((item) => `${item.requirement} ${item.next ?? ""}`),
					].join(" ")
				: rule
					? "Confirm the call-specific requirements using the eligibility check in Explore."
					: "Read the official requirements and confirm eligibility with the provider.";
		return {
			title: entry.title,
			description: `${entry.deadline && entry.deadline < today ? "The recorded deadline has passed. Check for a later call. " : ""}${finding}`,
			source: rule ? officialEligibility[rule].criteria : entry.source,
			programmeId: entry.id,
			degreeCheck: rule === "erasmus",
			nextAction: closed
				? "Look for a new official call before applying."
				: erasmus && request.degreeStatus && request.degreeStatus !== "Unknown"
					? erasmus.next
					: undefined,
		};
	});
}

export async function runScholarMind(
	request: ScholarMindInput,
	context: Context,
): Promise<ScholarMindRun> {
	if (intentRoles[request.intent] !== context.role)
		throw new Error("Intent unavailable");
	const steps: Step[] = [];
	const id = randomUUID();
	async function execute<K extends Tool>(
		name: K,
		programmeId?: string,
	): Promise<z.infer<(typeof tools)[K]["output"]> | undefined> {
		const tool = tools[name];
		if (tool.role !== context.role || steps.length >= 3)
			throw new Error("Tool unavailable");
		try {
			context.signal.throwIfAborted();
			const output = tool.output.parse(await tool.read(context, programmeId));
			steps.push({ name, status: "completed" });
			return output;
		} catch {
			steps.push({ name, status: "unavailable" });
			return undefined;
		}
	}
	let cards: Card[] = [];
	let summary: string;
	switch (request.intent) {
		case "student-plan": {
			const profile = await execute("academic");
			const entries = await execute("catalogue", request.programmeId);
			const availableMentors = await execute("mentors");
			const prefs = profile ?? {};
			const destinations = words(prefs["Destination countries"]).map((name) =>
				name.toLowerCase(),
			);
			const sorted = [...(entries ?? [])].sort(
				(a, b) =>
					Number(destinations.includes(b.country?.toLowerCase() ?? "")) -
					Number(destinations.includes(a.country?.toLowerCase() ?? "")),
			);
			cards = programmeCards(sorted.slice(0, 4), request);
			const mentors = availableMentors ?? [];
			const candidates = mentors.map((m) => ({
				...m,
				traits: readTraits(m.traits),
				status: "approved",
				accepting: true,
			}));
			const selected = request.programmeId ? entries?.[0] : undefined;
			const ranked = rank(
				{
					scholarship: selected
						? [selected.title]
						: words(prefs["Target scholarships"]),
					field: words(prefs["Academic field"]),
					country: selected?.country
						? [selected.country]
						: words(prefs["Destination countries"]),
					degree: words(prefs["Target degree"]),
					assistance: words(prefs["Guidance needed"]),
					availability: words(prefs.Availability),
					language: words(prefs["Communication language"]),
				},
				candidates,
			).slice(0, 3);
			for (const match of ranked) {
				const mentor = mentors.find(({ id }) => id === match.id);
				if (!mentor) continue;
				const overlap = match.breakdown
					.flatMap(({ matches }) => matches)
					.slice(0, 4);
				cards.push({
					title: mentor.full_name,
					description: `Verified mentor · ${mentor.scholarship}. ${overlap.length ? `Preference overlap: ${overlap.join(", ")}.` : "Add academic and mentorship preferences to improve matching."}`,
				});
			}
			summary = entries?.length
				? "Review the published requirements and save suitable options in your application plan."
				: entries
					? "No matching published programmes were found."
					: "The published catalogue is temporarily unavailable.";
			break;
		}
		case "mentor-workload": {
			const workload = await execute("workload");
			summary = !workload
				? "Mentor workload is temporarily unavailable."
				: !workload.approved
					? "Mentor approval is required to load workload."
					: "These counts cover mentorships assigned to you.";
			if (workload?.approved)
				cards = [
					{ title: "Pending requests", description: String(workload.pending) },
					{ title: "Active mentorships", description: String(workload.active) },
				];
			break;
		}
		case "verification-queue": {
			const queue = await execute("queue");
			summary = queue
				? "Open the appropriate queue to run local evidence checks and record a decision."
				: "The review queue is temporarily unavailable.";
			if (queue)
				cards = [
					{
						title: "Pending student reviews",
						description: String(queue.students),
					},
					{
						title: "Pending mentor reviews",
						description: String(queue.mentors),
					},
					{
						title: "Open community reports",
						description: String(queue.reports),
					},
				];
			break;
		}
	}
	return { id, summary, cards: z.array(resultCard).max(7).parse(cards), steps };
}

export function scholarMindRouter() {
	const router = Router();
	router.post("/", async (req, res) => {
		const parsed = input.safeParse(req.body);
		if (!parsed.success) {
			res
				.status(400)
				.json({ error: "Choose a supported ScholarMind workflow." });
			return;
		}
		const { profile, db, verifiedEmail } = res.locals;
		if (!verifiedEmail || intentRoles[parsed.data.intent] !== profile.role) {
			res
				.status(403)
				.json({ error: "This workflow is unavailable for your account." });
			return;
		}
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 10000);
		const cancel = () => {
			if (!res.writableEnded) controller.abort();
		};
		res.once("close", cancel);
		try {
			const run = await runScholarMind(parsed.data, {
				db,
				userId: profile.id,
				role: profile.role,
				signal: controller.signal,
			});
			console.info(
				JSON.stringify({
					event: "scholarmind_workspace",
					runId: run.id,
					intent: parsed.data.intent,
					steps: run.steps,
				}),
			);
			if (!res.destroyed) res.json(run);
		} finally {
			clearTimeout(timeout);
			res.off("close", cancel);
		}
	});
	return router;
}
