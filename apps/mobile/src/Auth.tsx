import { useState } from "react";
import { Text } from "react-native";
import { demoEmail, demoPassword } from "./Demo";
import { db } from "./client";
import { Card, Heading, t } from "./Shell";
import { Action, Field, s } from "./ui";
type Mode = "Sign in" | "Register" | "Forgot password" | "Verify recovery code";
export default function Auth({
	onDemo,
	back,
}: {
	onDemo?: () => void;
	back?: () => void;
}) {
	const [mode, setMode] = useState<Mode>("Sign in"),
		[name, setName] = useState(""),
		[email, setEmail] = useState(""),
		[pass, setPass] = useState(""),
		[code, setCode] = useState(""),
		[mentor, setMentor] = useState(false),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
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
				const { error } = await db.auth.signUp({
					email: email.trim(),
					password: pass,
					options: {
						data: {
							full_name: name.trim(),
							role: mentor ? "mentor" : "student",
						},
					},
				});
				if (error) throw error;
				setMessage("Check your email to confirm your account, then sign in.");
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
	return (
		<>
			{back && (
				<Text accessibilityRole="button" style={s.brand} onPress={back}>
					‹ Welcome
				</Text>
			)}
			<Heading
				title={mode}
				summary={
					mode === "Sign in" ? "Open your scholarship workspace." : undefined
				}
			/>
			<Card>
				{mode === "Register" && (
					<>
						<Field label="Full name" value={name} change={setName} />
						<Action
							label={
								mentor ? "Account type · Mentor" : "Account type · Student"
							}
							onPress={() => setMentor(!mentor)}
						/>
					</>
				)}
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
					label={busy ? "Please wait…" : mode}
					onPress={submit}
					disabled={busy}
				/>
			</Card>
			{(["Sign in", "Register", "Forgot password"] as const)
				.filter((m) => m !== mode && (db || m === "Sign in"))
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
