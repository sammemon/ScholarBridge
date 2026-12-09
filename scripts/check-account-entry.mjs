import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const previewUrl = process.env.SCHOLARBRIDGE_PREVIEW_URL ?? "http://localhost:8111";
const dir = process.env.SCHOLARBRIDGE_SCREENSHOTS;
if (dir) await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.SCHOLARBRIDGE_BROWSER ?? "msedge" });
const education = {
	GPA: "3.5",
};
try {
	for (const [width, height] of [[1366, 768], [360, 800], [320, 520]]) {
		const page = await browser.newPage({ viewport: { width, height }, reducedMotion: width === 320 ? "reduce" : "no-preference" });
		const errors = [];
		page.on("pageerror", (error) => errors.push(error.message));
		async function screenshot(name) {
			if (dir) await page.screenshot({ path: path.join(dir, name + "-" + width + ".png") });
		}
		await page.goto(previewUrl, { timeout: 120000 });
		const start = page.getByRole("button", { name: "Get started", exact: true });
		await start.click({ timeout: 120000 });
		const dialog = page.getByTestId("account-choice-dialog");
		await dialog.waitFor();
		await page.waitForFunction(() => {
			const modal = document.querySelector('[data-testid="account-choice-dialog"]');
			return modal && getComputedStyle(modal).opacity === "1";
		});
		const bounds = await dialog.boundingBox();
		assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= height, "The dialog fits.");
		assert.ok(Math.abs(bounds.x + bounds.width / 2 - width / 2) < 2 && Math.abs(bounds.y + bounds.height / 2 - height / 2) < 2, "The dialog is centered.");
		await screenshot("centered-account");
		await page.getByRole("button", { name: "Close account options" }).click();
		await dialog.waitFor({ state: "hidden" });
		await start.click();
		await dialog.getByRole("button", { name: "Sign in", exact: true }).click();
		await page.getByLabel("Email address", { exact: true }).waitFor();
		await page.getByRole("button", { name: "Welcome", exact: true }).click();
		await start.click();
		await dialog.getByRole("button", { name: "Create an account", exact: true }).click();
		const role = width === 360 ? "Mentor" : "Student";
		const option = page.getByRole("radio", { name: role, exact: true });
		await option.click();
		assert.equal(await option.getAttribute("aria-checked"), "true", role + " is selected.");
		await screenshot("registration-role");
		await page.getByRole("button", { name: "Preview the onboarding form" }).click();
		await page.getByRole("heading", { name: "Education background", exact: true }).waitFor();
		await page.waitForTimeout(250);
		await screenshot("registration-form");
		const continueStep = page.getByRole("button", { name: "Continue", exact: true });
		await continueStep.click();
		await page.getByText("Complete graduation status to continue.", { exact: true }).waitFor();
		await page.getByRole("radio", { name: "Currently enrolled" }).click();
		await page.getByRole("radio", { name: "Undergraduate" }).click();
		for (const [label, query, option] of [
			["University", "MUET", "Mehran University of Engineering and Technology (MUET)"],
			["Highest qualification", "secondary", "Higher Secondary / A Levels"],
			["Degree program", "BSc", "BSc"],
			["Academic field", "software engineering", "Software Engineering"],
			["GPA scale", "4.0", "4.0"],
		]) {
			await page.getByRole("button", { name: label + ": Choose", exact: true }).click();
			await page.getByLabel("Search " + label.toLowerCase(), { exact: true }).fill(query);
			await page.getByRole("radio", { name: option, exact: true }).click();
		}

		for (const [label, value] of Object.entries(education)) await page.getByLabel(label, { exact: true }).fill(value);
		await continueStep.click();
		const next = page.getByRole("heading", { name: role === "Mentor" ? "Scholarship award" : "Scholarship goals", exact: true });
		await next.waitFor();
		await page.waitForTimeout(250);
		const top = await next.boundingBox();
		assert.ok(top && top.y >= 0 && top.y < height, "The next step opens at the top.");
		await screenshot("registration-next-step");
		assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "No horizontal overflow.");
		assert.deepEqual(errors, []);
		console.log(width + "×" + height + ": dialog, sign-in, " + role.toLowerCase() + " registration, required fields, and next-step scrolling passed.");
		await page.close();
	}
} finally {
	await browser.close();
}
