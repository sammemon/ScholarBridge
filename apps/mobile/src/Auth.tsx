import { useState } from "react";
import { Text, View } from "react-native";
import type { AccountEntry } from "./AccountChoice";
import { demoEmail, demoPassword } from "./Demo";
import OnboardingForm, { type OnboardingRole } from "./OnboardingForm";
import { db } from "./client";
import {
	EntryBack,
	EntryFrame,
	EntryHeading,
	Reveal,
	RolePicker,
	entry,
} from "./EntryDesign";
import SupportContact from "./SupportContact";
import { t } from "./Shell";
import { Action, Field } from "./ui";
type Mode =
	| "Sign in"
	| "Register"
	| "Forgot password"
	| "Verify email"
	| "Verify recovery code";
export default function Auth({
	onDemo,
	back,
	initialMode = "Sign in",
	onStepChange,
}: {
	onDemo?: () => void;
	back?: () => void;
	initialMode?: AccountEntry;
	onStepChange?: () => void;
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
	const verifying = mode === "Verify email" || mode === "Verify recovery code";

	function changeMode(next: Mode) {
		setMode(next);
		setCode("");
		setMessage("");
		onStepChange?.();
	}

	async function resendConfirmation() {
		if (!db || busy) return;
		setBusy(true);
		setMessage("");
		try {
			const { error } = await db.auth.resend({
				type: "signup",
				email: email.trim(),
			});
			if (error) throw error;
			setMessage("Check your email for a new confirmation code.");
		} catch (e) {
			setMessage(e instanceof Error ? e.message : "Unable to resend the code.");
		} finally {
			setBusy(false);
		}
	}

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
				const { data, error } = await db.auth.signUp({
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
				setPass("");
				if (!data.session) changeMode("Verify email");
			} else if (mode === "Sign in") {
				const { error } = await db.auth.signInWithPassword({
					email: email.trim(),
					password: pass,
				});
				if (error) throw error;
			} else if (mode === "Forgot password") {
				const { error } = await db.auth.resetPasswordForEmail(email.trim());
				if (error) throw error;
				changeMode("Verify recovery code");
			} else {
				if (!code.trim()) throw new Error("Enter the code from your email.");
				const { error } = await db.auth.verifyOtp({
					type: mode === "Verify email" ? "email" : "recovery",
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
			<EntryFrame>
				<EntryBack
					label="Back to sign-up"
					onPress={() => {
						setPreview(false);
						onStepChange?.();
					}}
				/>
				<OnboardingForm
					key={role}
					role={role}
					preview
					onStepChange={onStepChange}
				/>
			</EntryFrame>
		);
	const register = mode === "Register";
	const showCredentials = db || !register;
	const title = register ? "Create an account" : mode;
	const summary = register
		? "Select a role to start your ScholarBridge application."
		: mode === "Sign in"
			? "Continue to your scholarship workspace."
			: mode === "Verify email"
				? "Enter the confirmation code we emailed you to finish signing up."
				: mode === "Verify recovery code"
					? "Enter the code from your password reset email."
					: "Enter your email address to request a password reset code.";
	return (
		<EntryFrame>
			{back && <EntryBack label="Welcome" onPress={back} />}
			<Reveal key={mode}>
				<EntryHeading
					icon={
						register
							? "person-add-outline"
							: mode === "Sign in"
								? "log-in-outline"
								: "lock-open-outline"
					}
					label={register ? "ACCOUNT SETUP" : "SCHOLARBRIDGE ACCOUNT"}
					title={title}
					summary={summary}
				/>
				<View style={entry.surface}>
					{register && (
						<>
							<View style={{ gap: 3 }}>
								<Text style={t.cardTitle}>How will you use ScholarBridge?</Text>
								<Text style={t.body}>
									Choose the role that fits how you want to use the app.
								</Text>
							</View>
							<RolePicker value={role} change={setRole} />
							{db && <Field label="Full name" value={name} change={setName} />}
							{!db && (
								<>
									<Text style={t.body}>
										Preview the questions for this role. Live account creation
										needs the connected backend.
									</Text>
									<Action
										label="Preview the onboarding form"
										onPress={() => {
											setPreview(true);
											onStepChange?.();
										}}
									/>
								</>
							)}
						</>
					)}
					{showCredentials && (
						<>
							{register && (
								<Text style={t.body}>
									Use a university or personal email you can access. You’ll
									review your profile and submit evidence after confirming it.
								</Text>
							)}
							<Field label="Email address" value={email} change={setEmail} />
							{(register || mode === "Sign in") && (
								<Field label="Password" value={pass} change={setPass} secret />
							)}
							{verifying && (
								<Field
									label={
										mode === "Verify email"
											? "Confirmation code"
											: "Recovery code"
									}
									value={code}
									change={setCode}
									oneTimeCode
								/>
							)}
							{(message || (!db && mode === "Sign in")) && (
								<Text style={t.body} accessibilityLiveRegion="polite">
									{message ||
										"Use the demo credentials to open the sample student workspace."}
								</Text>
							)}
							<Action
								label={
									busy ? "Please wait…" : register ? "Create account" : mode
								}
								onPress={submit}
								disabled={busy}
							/>
						</>
					)}
					{mode === "Verify email" && (
						<Action
							label="Resend confirmation code"
							onPress={resendConfirmation}
							tone="light"
							disabled={busy}
						/>
					)}
					<View style={t.row}>
						{(
							[
								"Sign in",
								"Register",
								"Forgot password",
								"Verify email",
							] as const
						)
							.filter(
								(option) =>
									option !== mode &&
									(option !== "Verify email" || (db && mode === "Sign in")) &&
									(option !== "Forgot password" || db),
							)
							.map((option) => (
								<Text
									key={option}
									accessibilityRole="button"
									style={t.link}
									disabled={busy}
									onPress={() => changeMode(option)}
								>
									{option === "Register"
										? "Create an account"
										: option === "Verify email"
											? "Enter confirmation code"
											: option}
								</Text>
							))}
					</View>
					<SupportContact />
				</View>
			</Reveal>
		</EntryFrame>
	);
}
