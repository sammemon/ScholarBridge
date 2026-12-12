import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useRef, useState, type FormEvent } from "react";

type Step =
	| "sign-in"
	| "activate"
	| "send-recovery"
	| "verify-recovery"
	| "password";

export default function AdminAuth({
	db,
	url,
	publicKey,
}: {
	db: SupabaseClient;
	url: string;
	publicKey: string;
}) {
	const [step, setStep] = useState<Step>(() =>
		new URLSearchParams(window.location.search).get("setup") === "activation"
			? "activate"
			: "sign-in",
	);
	const [email, setEmail] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const setupClient = useRef<SupabaseClient>(null);
	const signingIn = step === "sign-in";
	const activating = step === "activate";
	const verifying = activating || step === "verify-recovery";
	const settingPassword = step === "password";

	function switchTo(next: Step) {
		setStep(next);
		setMessage("");
	}

	async function attempt(job: () => Promise<void>) {
		setBusy(true);
		setMessage("");
		try {
			await job();
		} catch (error) {
			setMessage(
				error instanceof Error
					? error.message
					: "Unable to continue. Try again.",
			);
		} finally {
			setBusy(false);
		}
	}

	async function sendRecovery() {
		const { error } = await db.auth.resetPasswordForEmail(email.trim());
		if (error) throw error;
		setStep("verify-recovery");
		setMessage("If the account exists, a recovery code was sent.");
	}

	async function verify(token: string) {
		// Keep setup sessions out of the dashboard's persistent sign-in client.
		const client = createClient(url, publicKey, {
			auth: {
				persistSession: false,
				autoRefreshToken: false,
				detectSessionInUrl: false,
				storageKey: "scholarbridge-admin-credential-setup",
			},
		});
		const { data, error } = await client.auth.verifyOtp({
			email: email.trim(),
			token: token.trim(),
			type: activating ? "email" : "recovery",
		});
		if (error) throw error;
		if (!data.session)
			throw new Error("The code did not start a setup session.");
		setupClient.current = client;
		setStep("password");
	}

	async function closeSetup() {
		const client = setupClient.current;
		setupClient.current = null;
		await client?.auth.signOut({ scope: "local" });
		const location = new URL(window.location.href);
		if (location.searchParams.get("setup") === "activation") {
			location.searchParams.delete("setup");
			window.history.replaceState(window.history.state, "", location);
		}
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const values = new FormData(event.currentTarget);
		void attempt(async () => {
			if (signingIn) {
				const { error } = await db.auth.signInWithPassword({
					email: email.trim(),
					password: String(values.get("password")),
				});
				if (error) throw error;
			} else if (step === "send-recovery") {
				await sendRecovery();
			} else if (verifying) {
				await verify(String(values.get("code")));
			} else {
				const password = String(values.get("password"));
				if (password !== values.get("confirmation"))
					throw new Error("The passwords do not match.");
				const client = setupClient.current;
				if (!client) throw new Error("Verify a new code to set your password.");
				const { error } = await client.auth.updateUser({ password });
				if (error) throw error;
				await closeSetup();
				setStep("sign-in");
				setMessage("Password set. Sign in to continue.");
			}
		});
	}

	const title = signingIn
		? "Administrator sign in"
		: activating
			? "Activate account"
			: settingPassword
				? "Set your password"
				: "Reset your password";
	const submitLabel = signingIn
		? "Sign in"
		: activating
			? "Verify confirmation code"
			: step === "send-recovery"
				? "Send recovery code"
				: verifying
					? "Verify recovery code"
					: "Set password";

	return (
		<form key={step} onSubmit={submit}>
			<h1>{title}</h1>
			{signingIn && <p>Sign in with your assigned administrator account.</p>}
			{activating && (
				<p>
					Enter the code sent to your assigned account. A project owner grants
					reviewer access separately.
				</p>
			)}
			{!settingPassword && (
				<label>
					Email address
					<input
						type="email"
						name="email"
						required
						autoComplete="username"
						value={email}
						onChange={(event) => setEmail(event.target.value)}
					/>
				</label>
			)}
			{verifying && (
				<label>
					{activating ? "Confirmation code" : "Recovery code"}
					<input
						name="code"
						required
						autoComplete="one-time-code"
						inputMode="numeric"
					/>
				</label>
			)}
			{(signingIn || settingPassword) && (
				<label>
					{signingIn ? "Password" : "New password"}
					<input
						type="password"
						name="password"
						required
						minLength={settingPassword ? 8 : undefined}
						autoComplete={signingIn ? "current-password" : "new-password"}
					/>
				</label>
			)}
			{settingPassword && (
				<label>
					Confirm new password
					<input
						type="password"
						name="confirmation"
						required
						minLength={8}
						autoComplete="new-password"
					/>
				</label>
			)}
			<button type="submit" disabled={busy}>
				{submitLabel}
			</button>
			{signingIn ? (
				<>
					<button
						type="button"
						disabled={busy}
						onClick={() => switchTo("send-recovery")}
					>
						Forgot password
					</button>
				</>
			) : (
				<>
					{activating && (
						<button
							type="button"
							disabled={busy || !email.trim()}
							onClick={() =>
								void attempt(async () => {
									const { error } = await db.auth.resend({
										type: "signup",
										email: email.trim(),
									});
									if (error) throw error;
									setMessage(
										"If confirmation is still required, a new code was sent.",
									);
								})
							}
						>
							Resend confirmation code
						</button>
					)}
					<button
						type="button"
						disabled={busy}
						onClick={() =>
							void attempt(async () => {
								await closeSetup();
								switchTo("sign-in");
							})
						}
					>
						Back to sign in
					</button>
				</>
			)}
			<p role="status">{message}</p>
		</form>
	);
}
