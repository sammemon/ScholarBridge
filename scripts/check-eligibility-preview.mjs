import assert from "node:assert/strict";
import { chromium } from "playwright-core";

// Start Expo with the fixture URL and key before running this isolated test.
const fixtureHost = "https://mobile-admin-fixture.invalid";
const preview =
	process.env.SCHOLARBRIDGE_PREVIEW_URL || "http://localhost:8131";
const browser = await chromium.launch({
	channel: process.env.BROWSER_CHANNEL || "msedge",
});
const id = "00000000-0000-4000-8000-000000000001";
const award = "00000000-0000-4000-8000-000000000002";
const email = "student@example.invalid";
const encode = (value) =>
	Buffer.from(JSON.stringify(value)).toString("base64url");
const token = [
	encode({ alg: "HS256", typ: "JWT" }),
	encode({
		sub: id,
		role: "authenticated",
		exp: Math.floor(Date.now() / 1000) + 3600,
	}),
	"fixture",
].join(".");
const scholarship = {
	id: award,
	title: "Chinese Government Scholarship Type A",
	country: "China",
	degree: "Master",
	funding: "Full",
	deadline: "2027-01-05",
	requirements: "Check the official criteria.",
	checked_on: "2026-12-17",
	source:
		"https://www.hec.gov.pk/english/scholarshipsgrants/lao/CGSP/Pages/default.aspx",
};
const secondScholarship = {
	...scholarship,
	id: "00000000-0000-4000-8000-000000000003",
	title: "Fixture European fellowship",
	country: "Germany",
	deadline: null,
	funding: null,
	source: "https://example.invalid/fellowship",
};

try {
	const page = await browser.newPage({
		viewport: { width: 390, height: 844 },
		reducedMotion: "reduce",
	});
	await page.clock.setFixedTime(new Date("2026-12-17T06:00:00Z"));
	const headers = {
		"access-control-allow-origin": "*",
		"access-control-allow-methods": "GET,POST,PATCH,DELETE",
		"access-control-allow-headers": "*",
	};
	let tasks = [];
	let saved = false;
	await page.route(`${fixtureHost}/**`, async (route) => {
		const request = route.request();
		const path = new URL(request.url()).pathname;
		if (request.method() === "OPTIONS")
			return route.fulfill({ status: 204, headers });
		let json = [];
		switch (path) {
			case "/auth/v1/token":
				json = {
					access_token: token,
					refresh_token: "fixture",
					token_type: "bearer",
					expires_in: 3600,
					user: {
						id,
						email,
						aud: "authenticated",
						role: "authenticated",
						app_metadata: {},
						user_metadata: { guided_onboarding: true },
						created_at: new Date().toISOString(),
					},
				};
				break;
			case "/rest/v1/profiles":
				json = { role: "student", full_name: "Fixture Student" };
				break;
			case "/rest/v1/academic_profiles":
				json = {
					details: { "Communication language": "Urdu" },
					step: 0,
					complete: false,
				};
				break;
			case "/rest/v1/rpc/mentor_directory":
				json = [
					{
						id: "00000000-0000-4000-8000-000000000004",
						full_name: "Fixture Mentor",
						biography: "Fixture for preference testing",
						scholarship: "Fixture award",
						traits: { language: ["Urdu"] },
						capacity: 2,
						active: 1,
					},
				];
				break;
			case "/rest/v1/student_verifications":
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: "null",
					headers,
				});
			case "/rest/v1/scholarships":
				json = [scholarship, secondScholarship];
				break;
			case "/rest/v1/scholarship_applications":
				if (request.method() === "POST") saved = true;
				else if (saved)
					json = [
						{
							scholarship_id: award,
							status: "saved",
							target_date: null,
							preparation_checklist: [],
						},
					];
				break;
			case "/rest/v1/rpc/save_eligibility_preparation_actions": {
				const titles = request.postDataJSON().task_titles;
				assert.equal(titles.length, 2);
				assert.ok(titles.some((title) => title.includes("sitting")));
				tasks = titles.map((title, index) => ({
					title,
					id: String(index),
					done: false,
				}));
				json = tasks.length;
				break;
			}
			case "/rest/v1/preparation_tasks":
				json = tasks;
				break;
		}
		return route.fulfill({ json, headers });
	});
	const button = (name) => page.getByRole("button", { name, exact: true });
	await page.goto(preview, { timeout: 90_000 });
	await button("Get started").click({ timeout: 90_000 });
	await button("Sign in").click();
	await page.getByLabel("Email address", { exact: true }).fill(email);
	await page.getByLabel("Password", { exact: true }).fill("Fixture-password");
	await button("Sign in").click();
	await page.getByRole("tab", { name: "Profile", exact: true }).click();
	await page.getByText("Available now", { exact: true }).waitFor();
	await button("Start verification").waitFor();
	await page
		.getByText("0% of core profile details recorded", { exact: true })
		.waitFor();
	if (process.env.SCHOLARBRIDGE_PROFILE_SCREENSHOT)
		await page.screenshot({
			path: process.env.SCHOLARBRIDGE_PROFILE_SCREENSHOT,
		});
	await button("Explore scholarships").click();
	const comparisonButtons = page.getByRole("button", {
		name: "Add to comparison",
		exact: true,
	});
	await comparisonButtons.first().click();
	await comparisonButtons.first().click();
	await button("Compare selected programmes (2/3)").click();
	await page
		.getByRole("heading", { name: "Compare scholarships", exact: true })
		.waitFor();
	await page
		.getByText("Fixture European fellowship · Germany", { exact: true })
		.waitFor();
	await button("Close comparison").click();
	await button("Check my eligibility").click();
	await page.getByRole("radio", { name: "Master", exact: true }).click();
	await page
		.getByRole("radiogroup", { name: /Will you have completed/ })
		.getByRole("radio", { name: "No", exact: true })
		.click();
	await page
		.getByRole("radiogroup", { name: /at least 50/ })
		.getByRole("radio", { name: "Unsure", exact: true })
		.click();
	await page
		.getByRole("radiogroup", { name: /dual nationality/ })
		.getByRole("radio", { name: "Yes", exact: true })
		.click();
	const result = page.getByRole("heading", { name: /^Does not meet/ });
	await result.waitFor();
	await page
		.getByText("Met 1 · Gaps 1 · To confirm 3", { exact: true })
		.waitFor();
	await button("Show why requirements are met").click();
	await page.getByText(/HEC restricts this call/).waitFor();
	await button("Try a what-if scenario").click();
	await page
		.getByRole("radiogroup", { name: /Will you have completed/ })
		.getByRole("radio", { name: "Yes", exact: true })
		.click();
	await page
		.getByRole("heading", { name: "More information needed", exact: true })
		.waitFor();
	assert.equal(await button("Save next actions").count(), 0);
	await button("Return to original answers").click();
	await result.waitFor();
	await button("Save next actions").click();
	await page
		.getByText("Next actions saved to your Preparation list.", { exact: true })
		.waitFor();
	if (process.env.SCHOLARBRIDGE_ELIGIBILITY_SCREENSHOT) {
		await result.evaluate((element) =>
			element.scrollIntoView({ block: "start" }),
		);
		await page.screenshot({
			path: process.env.SCHOLARBRIDGE_ELIGIBILITY_SCREENSHOT,
		});
	}
	await button("Save and start an application plan").click();
	await page
		.getByRole("heading", { name: "Application checklist", exact: true })
		.waitFor();
	await page.getByText(tasks[0].title, { exact: true }).waitFor();
	await page.getByRole("tab", { name: "Mentors", exact: true }).click();
	await page.getByText("1 place available", { exact: true }).waitFor();
	await button("Why this mentor?").click();
	await page.getByText("Language · 5/5 · urdu", { exact: true }).waitFor();
	await page
		.getByText("Destination · More information needed", { exact: true })
		.waitFor();
	if (process.env.SCHOLARMIND_UI_FIXTURE === "1") {
		await page.route(
			"https://scholarmind-fixture.invalid/**",
			async (route) => {
				if (route.request().method() === "OPTIONS")
					return route.fulfill({ status: 204, headers });
				if (new URL(route.request().url()).pathname.endsWith("/options"))
					return route.fulfill({
						headers,
						json: {
							mode: "unavailable",
							message: "Live guidance unavailable in the fixture.",
						},
					});
				assert.deepEqual(route.request().postDataJSON(), {
					intent: "student-plan",
				});
				assert.equal(
					route.request().headers().authorization,
					`Bearer ${token}`,
				);
				return route.fulfill({
					headers,
					json: {
						id: "fixture",
						summary: "Fixture workspace summary",
						steps: [{ name: "catalogue", status: "completed" }],
						cards: [
							{
								title: scholarship.title,
								description: "Fixture criterion",
								programmeId: award,
								source: scholarship.source,
							},
						],
					},
				});
			},
		);
		await page.getByRole("tab", { name: "AI", exact: true }).click();
		await button("Build my scholarship brief").click();
		await page
			.getByText("Published scholarship sources · completed", { exact: true })
			.waitFor();
		await page.getByText("Fixture criterion", { exact: true }).waitFor();
		await button("Simulate my graduation CGPA").click();
		const grades = {
			"Maximum grade on your scale": "4",
			"Current CGPA": "3",
			"Completed graded credits": "90",
			"Remaining graded credits": "30",
			"Expected average GPA on remaining credits": "4",
			"Target CGPA": "3.2",
		};
		for (const [label, value] of Object.entries(grades))
			await page.getByLabel(label, { exact: true }).fill(value);
		await button("Calculate projection").click();
		await page.getByText("Projected CGPA · 3.25", { exact: true }).waitFor();
		await page.getByText(/remaining credits · 3.80/).waitFor();
		await button("Open in Explore").click();
		await page.getByText(scholarship.title, { exact: true }).first().waitFor();
	}
	console.log(
		"Student access, scholarship comparison, scenario isolation, saved actions and mentor explanations passed.",
	);
} finally {
	await browser.close();
}
