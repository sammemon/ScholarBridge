import { api, apiBaseUrl, db } from "./client";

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

export async function getMember(
	userId: string,
	token: string,
): Promise<Member> {
	if (apiBaseUrl) return api("me", token);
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
	token: string,
): Promise<AcademicDraft | null> {
	if (apiBaseUrl) return api("academic", token);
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
	token: string,
	draft: AcademicDraft,
): Promise<void> {
	if (apiBaseUrl) {
		await api("academic", token, draft);
		return;
	}
	const { error } = await database()
		.from("academic_profiles")
		.upsert({ ...draft, user_id: userId });
	if (error) throw new Error(error.message);
}
