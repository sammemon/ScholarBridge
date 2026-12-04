import { useState } from "react";
import { Text } from "react-native";
import { db } from "./client";
import { Action, Field, s } from "./ui";
type Mode = "Sign in" | "Register" | "Forgot password" | "Verify recovery code";
export default function Auth() {
	const [mode, setMode] = useState<Mode>("Sign in"),
		[name, setName] = useState(""),
		[email, setEmail] = useState(""),
		[pass, setPass] = useState(""),
		[code, setCode] = useState(""),
		[mentor, setMentor] = useState(false),
		[message, setMessage] = useState(""),
		[busy, setBusy] = useState(false);
	async function submit() {
		if (!db || busy) return;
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
			<Text style={s.title}>{mode}</Text>
			{mode === "Register" && (
				<>
					<Field label="Full name" value={name} change={setName} />
					<Action
						label={mentor ? "Account type · Mentor" : "Account type · Student"}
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
			<Text accessibilityLiveRegion="polite">{message || (!db ? "Preview mode · Connect Supabase to enable account access." : "")}</Text>
			<Action
				label={busy ? "Please wait…" : mode}
				onPress={submit}
				disabled={busy || !db}
			/>
			{(["Sign in", "Register", "Forgot password"] as const)
				.filter((m) => m !== mode)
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

