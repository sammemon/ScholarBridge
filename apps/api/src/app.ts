import { assistant, assistantConfigured } from "./assistant";
import { scholarMindRouter } from "./scholarMind";
import { randomUUID } from "node:crypto";
import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const academic = z
	.object({
		details: z
			.record(z.string().max(1000))
			.refine((v) => Object.keys(v).length <= 50),
		step: z.number().int().min(0).max(4),
		complete: z.boolean(),
	})
	.strict();
export function createApp(env: NodeJS.ProcessEnv = process.env) {
	const app = express();
	app.use((_req, res, next) => {
		res.setHeader("X-Request-ID", randomUUID());
		next();
	});
	app.use(
		helmet(),
		cors({
			exposedHeaders: ["X-Request-ID"],
			origin: (env.CORS_ORIGINS || "")
				.split(",")
				.map((x) => x.trim())
				.filter(Boolean),
		}),
		rateLimit({ windowMs: 60000, limit: 120 }),
		express.json({ limit: "40kb" }),
	);
	app.get("/health", (_req, res) => {
		res.json({ status: "ok" });
	});
	app.get("/ready", (_req, res) => {
		const auth = Boolean(
			env.SUPABASE_URL?.trim() && env.SUPABASE_ANON_KEY?.trim(),
		);
		const ai = assistantConfigured(env);
		res.status(auth && ai ? 200 : 503).json({ auth, ai });
	});
	app.use("/v1", async (req, res, next) => {
		const token = req.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
		if (!token) {
			res.sendStatus(401);
			return;
		}
		if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
			res.status(503).json({ error: "Authentication is not configured." });
			return;
		}
		const db = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
			global: { headers: { Authorization: "Bearer " + token } },
			auth: { persistSession: false, autoRefreshToken: false },
		});
		const { data, error } = await db.auth.getUser(token);
		if (error || !data.user) {
			res.sendStatus(401);
			return;
		}
		const profile = await db
			.from("profiles")
			.select("id,role,full_name")
			.eq("id", data.user.id)
			.single();
		if (profile.error) {
			res.status(503).json({ error: "Profile unavailable" });
			return;
		}
		res.locals = {
			db,
			profile: profile.data,
			verifiedEmail: data.user.email_confirmed_at ? data.user.email : undefined,
		};
		next();
	});
	app.use("/v1/assistant/workspace", scholarMindRouter());
	app.use("/v1/assistant", assistant(env));
	app.get("/v1/me", (_req, res) => {
		res.json(res.locals.profile);
	});
	app.get("/v1/academic", async (_req, res) => {
		const { data, error } = await res.locals.db
			.from("academic_profiles")
			.select("*")
			.eq("user_id", res.locals.profile.id)
			.maybeSingle();
		res
			.status(error ? 502 : 200)
			.json(error ? { error: "Cannot load academic profile" } : data);
	});
	app.put("/v1/academic", async (req, res) => {
		if (res.locals.profile.role !== "student") {
			res.sendStatus(403);
			return;
		}
		const input = academic.safeParse(req.body);
		if (!input.success) {
			res.status(400).json({ error: "Invalid academic profile" });
			return;
		}
		const { error } = await res.locals.db
			.from("academic_profiles")
			.upsert({ ...input.data, user_id: res.locals.profile.id });
		res
			.status(error ? 422 : 200)
			.json(error ? { error: "Profile could not be saved" } : { saved: true });
	});
	const respondToError: ErrorRequestHandler = (failure, _req, res, next) => {
		if (res.headersSent) {
			next(failure);
			return;
		}
		if (failure?.type === "entity.parse.failed") {
			res.status(400).json({ error: "Request body is not valid JSON." });
			return;
		}
		if (failure?.type === "entity.too.large") {
			res.status(413).json({ error: "Request body exceeds the allowed size." });
			return;
		}
		console.error(
			JSON.stringify({
				event: "request_failed",
				requestId: res.getHeader("X-Request-ID"),
				status: 500,
			}),
		);
		res.status(500).json({ error: "The request could not be completed." });
	};
	app.use(respondToError);
	return app;
}
