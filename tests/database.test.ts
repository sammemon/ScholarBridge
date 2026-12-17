import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite();
const student = "00000000-0000-4000-8000-000000000001",
	mentor = "00000000-0000-4000-8000-000000000002",
	other = "00000000-0000-4000-8000-000000000003",
	admin = "00000000-0000-4000-8000-000000000004";
async function login(id: string) {
	await db.exec("reset role;set role authenticated");
	await db.query("select set_config('app.uid',$1,false)", [id]);
}
beforeAll(async () => {
	await db.exec(`create schema auth;create schema storage;create role anon;create role authenticated;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
 grant usage on schema auth,storage to authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;grant select,insert on storage.objects to authenticated;
 create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
 create publication supabase_realtime;`);
	for (const file of readdirSync("supabase/migrations").sort())
		await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
	for (const [id, role] of [
		[student, "student"],
		[mentor, "mentor"],
		[other, "admin"],
		[admin, "student"],
	])
		await db.query("insert into auth.users values ($1,$2)", [
			id,
			JSON.stringify({ role }),
		]);
	await db.query("update public.profiles set role='admin' where id=$1", [
		admin,
	]);
}, 60000);
afterAll(async () => {
	await db.close();
});
it("keeps identity and academic drafts private", async () => {
	await login(student);
	await db.query("insert into academic_profiles(user_id) values($1)", [
		student,
	]);
	await login(other);
	expect((await db.query("select role from profiles")).rows).toEqual([
		{ role: "student" },
	]);
	expect((await db.query("select * from academic_profiles")).rows).toEqual([]);
	await expect(db.exec("update profiles set role='admin'")).rejects.toThrow();
});
it("saves eligibility preparation actions once per student without requiring evidence approval", async () => {
	const actions = ["Fixture call · Confirm transcript dates", "Fixture call · Confirm test validity"];
	const save = () => db.query("select save_eligibility_preparation_actions($1) added", [actions]);
	await login(student);
	expect((await save()).rows).toEqual([{ added: 2 }]);
	expect((await save()).rows).toEqual([{ added: 0 }]);
	await db.query("delete from preparation_tasks where title = any($1)", [actions]);
	await login(other);
	expect((await save()).rows).toEqual([{ added: 2 }]);
	await db.query("delete from preparation_tasks where title = any($1)", [actions]);
	await login(mentor);
	await expect(save()).rejects.toThrow(/Sign in as a student/);
});
it("requires human approval, limits capacity and isolates conversations", async () => {
	await login(mentor);
	await db.query("insert into storage.objects values('mentor-evidence',$1)", [
		mentor + "/award.pdf",
	]);
	await db.query(
		"insert into mentor_applications(user_id,biography,scholarship,evidence_path) values($1,'Biography','Award',$2)",
		[mentor, mentor + "/award.pdf"],
	);
	await db.query("insert into mentor_offers values($1,true,1,'{}')", [mentor]);
	await login(student);
	expect((await db.query("select * from storage.objects")).rows).toHaveLength(
		0,
	);
	expect(
		(await db.query("select * from mentor_directory()")).rows,
	).toHaveLength(0);
	await login(admin);
	await expect(db.exec("update mentor_applications set status='approved',reason='Reviewed'")).rejects.toThrow(/complete evidence packet/);
	await db.exec("update mentor_applications set status='additional_information',reason='Upload the full packet'");
	await login(mentor);
	const identity = mentor + "/student-id.jpg";
	const record = mentor + "/transcript.pdf";
	for (const path of [identity, record]) await db.query("insert into storage.objects values ('mentor-evidence',$1)", [path]);
	const packet = { institution: "Test University", student_number: "TEST-100", term: "Fall 2026", grade_status: "reported", scale: 4, sgpa: 3.5, cgpa: 3.4, identity_path: identity, record_path: record };
	const details = { "Professional biography": "Biography", "Scholarship received": "Award" };
	await expect(db.query("select resubmit_mentor_packet($1,$2,$3)", [mentor + "/award.pdf", { ...packet, identity_path: record }, details])).rejects.toThrow(/separate file/);
	await db.query("select resubmit_mentor_packet($1,$2,$3)", [mentor + "/award.pdf", packet, details]);
	await login(admin);
	await db.exec(
		"update mentor_applications set status='approved',reason='Reviewed'",
	);
	expect((await db.query("select * from review_history")).rows).toHaveLength(2);
	await login(student);
	const req = () =>
		db.query<{ id: string }>(
			"select request_mentorship($1,'Prepare documents',4::smallint) id",
			[mentor],
		);
	const id = (await req()).rows[0].id;
	await expect(req()).rejects.toThrow();
	await login(mentor);
	await db.query("select change_mentorship($1,'active')", [id]);
	await db.query(
		"insert into messages(mentorship_id,body) values($1,'Hello')",
		[id],
	);
	await login(student);
	expect((await db.query("select body from messages")).rows).toEqual([
		{ body: "Hello" },
	]);
	await login(other);
	expect((await db.query("select * from messages")).rows).toHaveLength(0);
	await expect(req()).rejects.toThrow();
});
it("requires the complete student packet and exposes the approval to its owner", async () => {
	await login(student);
	const identity = student + "/verification-id.jpg";
	const record = student + "/verification-transcript.pdf";
	for (const path of [identity, record]) {
		await db.query("insert into storage.objects values ('student-evidence',$1)", [path]);
	}
	const submit = (packet?: object) =>
		db.query<{ id: string }>(
			"insert into student_verifications(user_id,institution,academic_status,evidence_path,verification_packet) values($1,'Fixture University','Currently enrolled',$2,$3) returning id",
			[student, packet ? record : identity, packet ?? null],
		);
	const legacy = (await submit()).rows[0].id;
	await login(admin);
	const decide = (id: string, status: string, reason: string) =>
		db.query("update student_verifications set status=$2,reason=$3 where id=$1 and status='submitted' returning id", [id, status, reason]);
	await expect(decide(legacy, "approved", "Valid ID")).rejects.toThrow(/complete evidence packet/);
	await decide(legacy, "changes_requested", "Upload your ID and transcript separately.");
	await login(student);
	const packet = { institution: "Fixture University", student_number: "SB-101", term: "Fall 2026", grade_status: "reported", scale: 4, sgpa: 3.5, cgpa: 3.4, identity_path: identity, record_path: record };
	const submitted = (await submit(packet)).rows[0].id;
	await login(other);
	expect((await decide(submitted, "approved", "Reviewed")).rows).toEqual([]);
	await login(admin);
	expect((await decide(submitted, "approved", "Reviewed the identity and transcript")).rows).toEqual([{ id: submitted }]);
	await login(student);
	expect((await db.query("select status,reason from student_verifications where id=$1", [submitted])).rows)
		.toEqual([{ status: "approved", reason: "Reviewed the identity and transcript" }]);
});
it("keeps publications restricted and moderation private", async () => {
	await login(student);
	const publish = () =>
		db.query<{ id: string }>(
			"insert into posts(title,body,category) values('Test resource','Test body','Resource') returning id",
		);
	await expect(publish()).rejects.toThrow();
	await login(mentor);
	const post = (await publish()).rows[0].id;
	await login(student);
	await db.query(
		"insert into reports(post_id,reason) values($1,'Needs review')",
		[post],
	);
	await login(other);
	expect((await db.query("select * from reports")).rows).toHaveLength(0);
	await login(admin);
	await db.query("update posts set hidden=true where id=$1", [post]);
	await login(student);
	expect(
		(await db.query("select * from posts where id=$1", [post])).rows,
	).toHaveLength(0);
});
it("requires the owner to approve each proposed task and saves it once", async () => {
	await login(student);
	const run = await db.query<{ id: string }>(
		"insert into ai_sessions(owner_id,agent,question,response) values($1,'Navigator','Question',$2) returning id",
		[student, JSON.stringify({ tasks: ["Review CV"] })],
	);
	const approve = () => db.query("select approve_task($1,0)", [run.rows[0].id]);
	expect((await db.query("select * from preparation_tasks")).rows).toHaveLength(
		0,
	);
	await login(other);
	await expect(approve()).rejects.toThrow();
	await login(student);
	await approve();
	await approve();
	expect((await db.query("select title from preparation_tasks")).rows).toEqual([
		{ title: "Review CV" },
	]);
});
it('validates matching data and requires a recorded review reason', async () => {
 await login(mentor);
 await expect(db.query("update mentor_offers set traits=$1 where mentor_id=$2",[JSON.stringify({language:42}),mentor])).rejects.toThrow();
 await login(admin);
 await expect(db.exec("update mentor_applications set status='rejected',reason='  '")).rejects.toThrow();
});

it("keeps scholarship application plans private and accepts only published entries", async () => {
	await db.exec("reset role");
	const unpublished = (await db.query<{ id: string }>(
		"insert into scholarships(title,degree,requirements,source,checked_on) values('Unpublished test','Master','test','https://example.invalid',current_date) returning id",
	)).rows[0].id;
	await login(student);
	const catalogue = await db.query<{ id: string }>("select id from scholarships order by title");
	expect(catalogue.rows).toHaveLength(4);
	const id = catalogue.rows[0].id;
	await db.query("insert into scholarship_applications(scholarship_id) values($1) on conflict (user_id,scholarship_id) do nothing", [id]);
	await db.query("insert into scholarship_applications(scholarship_id) values($1) on conflict (user_id,scholarship_id) do nothing", [id]);
	await expect(db.query("insert into scholarship_applications(scholarship_id) values($1)", [unpublished])).rejects.toThrow();
	await expect(db.query("update scholarship_applications set status='unrecognized' where scholarship_id=$1", [id])).rejects.toThrow();
	await expect(db.query("update scholarship_applications set user_id=$1 where scholarship_id=$2", [other,id])).rejects.toThrow();
	await db.query("update scholarship_applications set status='preparing',target_date='2027-02-15' where scholarship_id=$1", [id]);
	await db.query("select set_application_checklist_item($1,'academic',true)", [id]);
	await db.query("select set_application_checklist_item($1,'statement',true)", [id]);
	await db.query("select set_application_checklist_item($1,'academic',true)", [id]);
	const checklist = (await db.query("select set_application_checklist_item($1,'statement',false) as items", [id])).rows;
	expect(checklist).toEqual([{ items: ["academic"] }]);
	expect((await db.query("select status,target_date::text from scholarship_applications")).rows).toEqual([{ status:"preparing",target_date:"2027-02-15" }]);
	await login(other);
	await expect(db.query("select set_application_checklist_item($1,'academic',false)", [id])).rejects.toThrow(/unavailable/);
	expect((await db.query("select * from scholarship_applications")).rows).toEqual([]);
	expect((await db.query("delete from scholarship_applications where scholarship_id=$1 returning scholarship_id", [id])).rows).toEqual([]);
	await login(mentor);
	await expect(db.query("insert into scholarship_applications(scholarship_id) values($1)", [id])).rejects.toThrow();
	await login(admin);
	expect((await db.query("select * from scholarship_applications")).rows).toEqual([]);
	await login(student);
	await db.query("delete from scholarship_applications where scholarship_id=$1", [id]);
	expect((await db.query("select * from scholarship_applications")).rows).toEqual([]);
});

it("only lets active approved mentors assign tasks and their students change completion", async () => {
	await db.exec("reset role");
	const taskMentor = "00000000-0000-4000-8000-000000000006";
	await db.query("insert into auth.users values ($1,$2)", [taskMentor, JSON.stringify({role:"mentor"})]);
	const evidence = taskMentor + "/award.pdf";
	await db.query("insert into storage.objects values ('mentor-evidence',$1)", [evidence]);
	await db.query("insert into mentor_applications(user_id,biography,scholarship,evidence_path,status,reason) values($1,'Mentor','Award',$2,'approved','Test evidence reviewed')", [taskMentor,evidence]);
	await db.query("insert into mentor_offers values($1,true,1,'{}')", [taskMentor]);
	const mentorCase = (await db.query<{ id: string }>(
		"insert into mentorships (student_id,mentor_id,goal,weeks,status,end_at) values ($1,$2,'Task assignment fixture',4,'pending',now()+interval '2 days') returning id",
		[other, taskMentor],
	)).rows[0].id;
	const assign = () => db.query<{ id: string }>(
		"insert into mentorship_tasks(mentorship_id,title,due) values($1,'Review statement of purpose',current_date+1) returning id", [mentorCase],
	);
	await login(other);
	await expect(assign()).rejects.toThrow();
	await login(taskMentor);
	await expect(assign()).rejects.toThrow();
	await db.query("select change_mentorship($1,'active')", [mentorCase]);
	const task = (await assign()).rows[0].id;
	expect((await db.query("update mentorship_tasks set done=true where id=$1 returning done",[task])).rows).toEqual([]);
	await login(student);
	expect((await db.query("select id from mentorship_tasks")).rows).toEqual([]);
	await login(admin);
	expect((await db.query("select id from mentorship_tasks")).rows).toEqual([]);
	await login(other);
	await expect(db.query("update mentorship_tasks set title='Cannot edit title' where id=$1",[task])).rejects.toThrow();
	expect((await db.query("update mentorship_tasks set done=true where id=$1 returning done",[task])).rows).toEqual([{ done:true }]);
	await login(taskMentor);
	expect((await db.query("select done from mentorship_tasks where id=$1",[task])).rows).toEqual([{ done:true }]);
	await db.exec("reset role");
	await db.query("update mentorships set end_at=now()-interval '1 minute' where id=$1",[mentorCase]);
	await login(taskMentor);
	await expect(assign()).rejects.toThrow();
	await db.exec("reset role");
	await db.query("update mentorships set end_at=now()+interval '1 day' where id=$1",[mentorCase]);
	await login(admin);
	await db.query("update mentor_applications set status='suspended',reason='Fixture suspension' where user_id=$1",[taskMentor]);
	await login(taskMentor);
	await expect(assign()).rejects.toThrow();
});

it("shares only uploaded drafts with the active verified mentor and keeps feedback with the student", async () => {
	await db.exec("reset role");
	const reviewer = "00000000-0000-4000-8000-000000000008";
	await db.query("insert into auth.users values ($1,$2)", [reviewer, JSON.stringify({ role: "mentor" })]);
	const proof = reviewer + "/award.pdf";
	await db.query("insert into storage.objects values ('mentor-evidence',$1)", [proof]);
	await db.query("insert into mentor_applications(user_id,biography,scholarship,evidence_path,status,reason) values($1,'Mentor','Award',$2,'approved','Reviewed')", [reviewer, proof]);
	await db.query("insert into mentor_offers values($1,true,1,'{}')", [reviewer]);
	const mentorship = (await db.query<{ id: string }>(
		"insert into mentorships(student_id,mentor_id,goal,weeks,status,end_at) values($1,$2,'Review application',4,'active',now()+interval '1 day') returning id",
		[student, reviewer],
	)).rows[0].id;
	const start = () => db.query<{ id: string; file_path: string }>(
		"insert into document_reviews(mentorship_id,title) values($1,'CV') returning id,file_path",
		[mentorship],
	);
	await login(other);
	await expect(start()).rejects.toThrow();
	await login(student);
	const { id, file_path: path } = (await start()).rows[0];
	const share = () => db.query("update document_reviews set shared=true where id=$1 returning id", [id]);
	const upload = () => db.query("insert into storage.objects values('mentorship-documents',$1)", [path]);
	const documents = () => db.query("select id from document_reviews where id=$1", [id]);
	const file = () => db.query("select name from storage.objects where bucket_id='mentorship-documents' and name=$1", [path]);
	const feedback = () => db.query("insert into document_review_feedback(review_id,body) values($1,'Add evidence of your impact.')", [id]);
	await expect(share()).rejects.toThrow();
	await expect(feedback()).rejects.toThrow();
	await login(reviewer);
	await expect(upload()).rejects.toThrow();
	await login(student);
	await upload();
	await login(reviewer);
	expect((await documents()).rows).toEqual([]);
	expect((await file()).rows).toEqual([]);
	await expect(feedback()).rejects.toThrow();
	await login(student);
	expect((await share()).rows).toEqual([{ id }]);
	await login(other);
	expect((await documents()).rows).toEqual([]);
	expect((await file()).rows).toEqual([]);
	await login(admin);
	expect((await file()).rows).toEqual([]);
	await login(reviewer);
	expect((await documents()).rows).toEqual([{ id }]);
	expect((await file()).rows).toEqual([{ name: path }]);
	await feedback();
	await expect(feedback()).rejects.toThrow();
	await db.exec("reset role");
	await db.query("update mentorships set end_at=now()-interval '1 day' where id=$1", [mentorship]);
	await login(reviewer);
	expect((await file()).rows).toEqual([]);
	expect((await db.query("select body from document_review_feedback where review_id=$1", [id])).rows).toEqual([]);
	await login(student);
	expect((await db.query("select body from document_review_feedback where review_id=$1", [id])).rows).toEqual([{ body: "Add evidence of your impact." }]);
});
