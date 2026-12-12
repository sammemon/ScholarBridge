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
	EntrySteps,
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
	const administrator = initialMode === "Administrator";
	const [mode, setMode] = useState<Mode>(
			initialMode === "Register" ? "Register" : "Sign in",
		),
		[name, setName] = useState(""),
		[email, setEmail] = useState(""),
		[pass, setPass] = useState(""),
		[code, setCode] = useState(""),
		[role, setRole] = useState<OnboardingRole>(),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
	const [preview, setPreview] = useState(false);
	const [accountDetails, setAccountDetails] = useState(false);
	const verifying = mode === "Verify email" || mode === "Verify recovery code";

	function changeMode(next: Mode) {
		setMode(next);
		if (next === "Register") setAccountDetails(false);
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
				if (!role) throw new Error("Choose an account type first.");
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
	if (preview && role)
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
	const choosing = register && !accountDetails;
	const title = choosing
		? "Choose your account type"
		: register
			? "Set up your account"
			: administrator && mode === "Sign in"
				? "Administrator sign in"
				: mode;
	const summary = choosing
		? "Choose the workspace that fits what you’re here to do."
		: register
			? "Use a university or personal email you can access."
			: mode === "Sign in"
				? administrator
					? "Use the email and password for your assigned administrator account."
					: "Sign in to your ScholarBridge workspace."
				: mode === "Verify email"
					? "Enter the confirmation code sent to your email."
					: mode === "Verify recovery code"
						? "Enter the code from your password reset email."
						: "We’ll email you a code to reset your password.";

	function showDetails() {
		if (!role) return;
		setMessage("");
		if (db) setAccountDetails(true);
		else setPreview(true);
		onStepChange?.();
	}
	return (
		<EntryFrame>
			{register && accountDetails ? (
				<EntryBack
					label="Account type"
					onPress={() => {
						if (busy) return;
						setAccountDetails(false);
						setMessage("");
						onStepChange?.();
					}}
				/>
			) : (
				back && <EntryBack label="Welcome" onPress={back} />
			)}
			<Reveal
				key={register ? (choosing ? "Account type" : "Account details") : mode}
			>
				{(register || mode === "Verify email") && (
					<EntrySteps step={choosing ? 0 : register ? 1 : 2} />
				)}
				<EntryHeading
					icon={
						register
							? "person-add-outline"
							: mode === "Sign in"
								? administrator
									? "shield-checkmark-outline"
									: "log-in-outline"
								: "mail-outline"
					}
					title={title}
					summary={summary}
				/>
				<View style={entry.surface}>
					{choosing && (
						<>
							<RolePicker value={role} change={setRole} />
							<Action
								label={db ? "Continue" : "Preview the onboarding form"}
								disabled={!role}
								onPress={showDetails}
							/>
						</>
					)}
					{!choosing && (
						<>
							{register && (
								<>
									<View style={entry.selectionSummary}>
										<Text style={t.eyebrow}>
											{role === "mentor" ? "Mentor account" : "Student account"}
										</Text>
										<Text style={t.body}>
											{role === "mentor"
												? "After confirming your email, you’ll add your scholarship experience and submit award evidence for review."
												: "After confirming your email, you’ll add your education, scholarship goals, and student verification details."}
										</Text>
									</View>
									<Field
										label="Full name"
										value={name}
										change={setName}
										maxLength={160}
									/>
								</>
							)}
							<Field label="Email address" value={email} change={setEmail} />
							{(register || mode === "Sign in") && (
								<Field
									label="Password"
									value={pass}
									change={setPass}
									secret
									allowReveal
								/>
							)}
							{register && (
								<Text style={t.body}>Use at least eight characters.</Text>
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
									(!administrator ||
										option === "Sign in" ||
										option === "Forgot password") &&
									(option !== "Verify email" || (db && mode === "Sign in")) &&
									(option !== "Forgot password" || (db && mode === "Sign in")),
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
