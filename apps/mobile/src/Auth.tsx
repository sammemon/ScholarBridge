import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { AccountEntry } from "./AccountChoice";
import { demoEmail, demoPassword } from "./Demo";
import OnboardingForm, { type OnboardingRole } from "./OnboardingForm";
import { db } from "./client";
import { Card, Heading, t } from "./Shell";
import { Action, Field, s } from "./ui";
type Mode = "Sign in" | "Register" | "Forgot password" | "Verify recovery code";
export default function Auth({
	onDemo,
	back,
	initialMode = "Sign in",
}: {
	onDemo?: () => void;
	back?: () => void;
	initialMode?: AccountEntry;
}) {
	const [mode, setMode] = useState<Mode>(initialMode),
		[name, setName] = useState(""),
		[email, setEmail] = useState(""),
		[pass, setPass] = useState(""),
		[code, setCode] = useState(""),
		[role, setRole] = useState<OnboardingRole>("student"),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
	const [preview, setPreview] = useState(false);
	async function submit() {
		if (busy) return;
		if (
			mode === "Sign in" &&
			onDemo &&
			email.trim().toLowerCase() === demoEmail &&
			pass === demoPassword
		) {
			onDemo();
			return;
		}
		if (!db) {
			setMessage(
				mode === "Sign in"
					? "Check the demo email and password."
					: "Account registration and recovery need a connected backend.",
			);
			return;
		}
		setBusy(true);
		setMessage("");
		try {
			if (mode === "Register") {
				if (!name.trim()) throw new Error("Enter your full name.");
				if (pass.length < 8)
					throw new Error("Use at least 8 characters for your password.");
				const { error } = await db.auth.signUp({
					email: email.trim(),
					password: pass,
					options: {
						data: {
							full_name: name.trim(),
							role,
							guided_onboarding: true,
						},
					},
				});
				if (error) throw error;
				setMessage(
					"Confirm your email, then sign in to complete your profile and submit proof.",
				);
				setPass("");
				setMode("Sign in");
			} else if (mode === "Sign in") {
				const { error } = await db.auth.signInWithPassword({
					email: email.trim(),
					password: pass,
				});
				if (error) throw error;
			} else if (mode === "Forgot password") {
				const { error } = await db.auth.resetPasswordForEmail(email.trim());
				if (error) throw error;
				setMode("Verify recovery code");
			} else {
				const { error } = await db.auth.verifyOtp({
					type: "recovery",
					email: email.trim(),
					token: code.trim(),
				});
				if (error) throw error;
			}
		} catch (e) {
			setMessage(e instanceof Error ? e.message : "Unable to continue.");
		} finally {
			setBusy(false);
		}
	}
	if (preview)
		return (
			<>
				<Action
					label="Back to account options"
					tone="light"
					onPress={() => setPreview(false)}
				/>
				<OnboardingForm key={role} role={role} preview />
			</>
		);
	return (
		<>
			{back && (
				<Text accessibilityRole="button" style={s.brand} onPress={back}>
					‹ Welcome
				</Text>
			)}
			<Heading
				title={mode === "Register" ? "Create an account" : mode}
				summary={
					mode === "Sign in"
						? "Open your scholarship workspace."
						: mode === "Register"
							? "Choose a role, confirm your email, then complete your profile and verification."
							: undefined
				}
			/>
			<Card>
				{mode === "Register" && (
					<>
						<Text style={t.rowTitle}>Account type</Text>
						<View style={t.row}>
							{(["student", "mentor"] as const).map((option) => (
								<Pressable
									key={option}
									accessibilityRole="button"
									accessibilityState={{ selected: role === option }}
									onPress={() => setRole(option)}
									style={[t.chip, role === option && t.selected]}
								>
									<Text style={t.tabLabel}>
										{option === "student" ? "Student" : "Mentor"}
									</Text>
								</Pressable>
							))}
						</View>
						<Text style={t.body}>
							Use a university or personal email you can access. You’ll verify
							your academic or scholarship status separately.
						</Text>
						{!db && (
							<Action
								label="Preview the onboarding form"
								tone="light"
								onPress={() => setPreview(true)}
							/>
						)}
						{db && <Field label="Full name" value={name} change={setName} />}
					</>
				)}
				{(db || mode !== "Register") && (
					<>
						<Field label="Email address" value={email} change={setEmail} />
						{(mode === "Register" || mode === "Sign in") && (
							<Field label="Password" value={pass} change={setPass} secret />
						)}
						{mode === "Verify recovery code" && (
							<Field
								label="Code from your recovery email"
								value={code}
								change={setCode}
							/>
						)}
						<Text style={t.body} accessibilityLiveRegion="polite">
							{message ||
								(!db
									? "Demo build. Use the demo account or return to the welcome screen to enter directly."
									: "")}
						</Text>
						<Action
							label={
								busy
									? "Please wait…"
									: mode === "Register"
										? "Create account"
										: mode
							}
							onPress={submit}
							disabled={busy}
						/>
					</>
				)}
				{!db && mode === "Register" && (
					<Text style={t.body}>
						Live registration will be available when ScholarBridge’s backend is
						connected.
					</Text>
				)}
			</Card>
			{(["Sign in", "Register", "Forgot password"] as const)
				.filter((m) => m !== mode && (db || m !== "Forgot password"))
				.map((m) => (
					<Text
						accessibilityRole="button"
						key={m}
						style={s.brand}
						onPress={() => {
							setMode(m);
							setMessage("");
						}}
					>
						{m}
					</Text>
				))}
		</>
	);
}
