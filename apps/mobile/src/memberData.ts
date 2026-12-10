import { db } from "./client";

type Member = { full_name: string; role: string };
export type AcademicDraft = {
	details: Record<string, string>;
	step: number;
	complete: boolean;
};

function database() {
	if (!db) throw new Error("ScholarBridge is not connected.");
	return db;
}

export async function getMember(userId: string): Promise<Member> {
	const { data, error } = await database()
		.from("profiles")
		.select("full_name,role")
		.eq("id", userId)
		.single();
	if (error) throw new Error(error.message);
	return data;
}

export async function getAcademicDraft(
	userId: string,
): Promise<AcademicDraft | null> {
	const { data, error } = await database()
		.from("academic_profiles")
		.select("details,step,complete")
		.eq("user_id", userId)
		.maybeSingle();
	if (error) throw new Error(error.message);
	return data;
}

export async function saveAcademicDraft(
	userId: string,
	draft: AcademicDraft,
): Promise<void> {
	const { error } = await database()
		.from("academic_profiles")
		.upsert({ ...draft, user_id: userId });
	if (error) throw new Error(error.message);
}
