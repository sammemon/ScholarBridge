import assert from "node:assert/strict";
import { chromium } from "playwright-core";

// Start Expo web with EXPO_PUBLIC_SUPABASE_URL=https://mobile-admin-fixture.invalid
// and EXPO_PUBLIC_SUPABASE_ANON_KEY=public-fixture-key before running this check.
const preview =
	process.env.SCHOLARBRIDGE_PREVIEW_URL || "http://localhost:8124";
const browser = await chromium.launch({
	channel: process.env.SCHOLARBRIDGE_BROWSER || "msedge",
});
const email = "reviewer@example.invalid";
const id = "00000000-0000-4000-8000-000000000001";
const caseId = "00000000-0000-4000-8000-000000000002";
const expires = Math.floor(Date.now() / 1000) + 3600;
const encode = (value) =>
	Buffer.from(JSON.stringify(value)).toString("base64url");
const user = {
	id,
	aud: "authenticated",
	role: "authenticated",
	email,
	app_metadata: {},
	user_metadata: {},
	created_at: new Date().toISOString(),
};
const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, role: "authenticated", exp: expires })}.fixture`;

try {
	for (const role of ["student", "admin"]) {
		const page = await browser.newPage({
			viewport: { width: 360, height: 800 },
			reducedMotion: "reduce",
		});
		const errors = [];
		const reviewerRequests = [];
		let approved = false;
		page.on("pageerror", (error) => errors.push(error.message));
		await page.route(
			"https://mobile-admin-fixture.invalid/**",
			async (route) => {
				const request = route.request();
				const path = new URL(request.url()).pathname;
				const method = request.method();
				if (method === "OPTIONS")
					return route.fulfill({
						status: 204,
						headers: {
							"access-control-allow-origin": "*",
							"access-control-allow-headers": "*",
							"access-control-allow-methods": "GET,HEAD,POST,PATCH,OPTIONS",
						},
					});
				if (path === "/auth/v1/token") {
					assert.equal(request.postDataJSON().email, email);
					return route.fulfill({
						json: {
							access_token: token,
							refresh_token: "fixture-refresh",
							token_type: "bearer",
							expires_in: 3600,
							user,
						},
					});
				}
				if (path === "/auth/v1/logout") return route.fulfill({ status: 204 });
				if (path === "/rest/v1/profiles")
					return route.fulfill({
						json: { full_name: "Fixture Reviewer", role },
					});
				reviewerRequests.push(path);
				assert.equal(request.headers().authorization, `Bearer ${token}`);
				if (method === "HEAD")
					return route.fulfill({
						status: 200,
						headers: {
							"content-range": "0-0/1",
							"access-control-expose-headers": "content-range",
						},
					});
				if (path === "/rest/v1/student_verifications") {
					if (method === "PATCH") {
						assert.equal(
							new URL(request.url()).searchParams.get("status"),
							"eq.submitted",
						);
						assert.deepEqual(request.postDataJSON(), {
							status: "approved",
							reason: "Confirmed the fixture enrollment record.",
						});
						approved = true;
						return route.fulfill({ json: [{ id: caseId }] });
					}
					return route.fulfill({
						json: approved
							? []
							: [
									{
										id: caseId,
										institution: "Fixture University",
										academic_status: "Currently enrolled",
										evidence_path: `${id}/enrollment.pdf`,
										verification_packet: { institution: "Fixture University", student_number: "SB-001", term: "Fall 2026", grade_status: "reported", sgpa: 3.2, cgpa: 3.6, scale: 4, identity_path: `${id}/identity.jpg`, record_path: `${id}/enrollment.pdf` },
										status: "submitted",
										reason: null,
										profiles: { full_name: "Fixture Student" },
									},
								],
					});
				}
				return route.fulfill({ json: [] });
			},
		);
		await page.goto(preview, { timeout: 120000 });
		await page
			.getByRole("button", { name: "Get started", exact: true })
			.click({ timeout: 120000 });
		await page
			.getByRole("button", { name: "Administrator sign in", exact: true })
			.click();
		await page
			.getByRole("heading", { name: "Administrator sign in", exact: true })
			.waitFor();
		assert.equal(
			await page
				.getByRole("button", { name: "Create an account", exact: true })
				.count(),
			0,
		);
		await page.getByLabel("Email address", { exact: true }).fill(email);
		await page
			.getByLabel("Password", { exact: true })
			.fill("Fixture-password-only");
		await page.getByRole("button", { name: "Sign in", exact: true }).click();
		if (role === "student") {
			await page
				.getByRole("heading", { name: "Administrator access required" })
				.waitFor();
			assert.deepEqual(reviewerRequests, []);
		} else {
			await page.getByRole("heading", { name: "Admin dashboard" }).waitFor();
			await page
				.getByRole("button", {
					name: "Student verifications, 1 open",
					exact: true,
				})
				.waitFor();
			assert.ok(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
			);
			if (process.env.SCHOLARBRIDGE_ADMIN_SCREENSHOT) {
				await page.screenshot({
					path: process.env.SCHOLARBRIDGE_ADMIN_SCREENSHOT,
				});
			}
			await page.getByRole("tab", { name: "Students", exact: true }).click();
			await page
				.getByRole("button", { name: "View application", exact: true })
				.click();
			await page
				.getByRole("heading", { name: "Fixture Student", exact: true })
				.waitFor();
			await page
				.getByLabel("Decision reason", { exact: true })
				.fill("Confirmed the fixture enrollment record.");
			await page
				.getByRole("button", { name: "Verify student", exact: true })
				.click();
			await page
				.getByRole("button", { name: /Record decision.*Verify student/ })
				.click();
			await page.getByText("Review decision saved.", { exact: true }).waitFor();
			assert.equal(approved, true);
			await page.getByRole("tab", { name: "Mentors", exact: true }).click();
			await page.getByText("You’re caught up", { exact: true }).waitFor();
			await page.getByRole("tab", { name: "Operations", exact: true }).click();
			await page
				.getByText("No open community reports.", { exact: true })
				.waitFor();
		}
		assert.deepEqual(errors, []);
		await page.close();
	}
	console.log(
		"Mobile admin sign-in, student denial, dashboard navigation, and saving a student review passed.",
	);
} finally {
	await browser.close();
}
