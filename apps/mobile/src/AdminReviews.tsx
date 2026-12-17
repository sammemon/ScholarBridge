import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	BackHandler,
	Image,
	Linking,
	Modal,
	Text,
	View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { admin } from "./adminStyles";
import { color } from "./palette";
import { Action, Field } from "./ui";
import {
	packetFiles,
	type EvidencePacket,
} from "../../../packages/verification/evidence";

const batch = 25;
const studentDecisions = [
	["approved", "Verify student"],
	["changes_requested", "Request new evidence"],
	["rejected", "Reject"],
] as const;
const mentorDecisions = [
	["approved", "Approve mentor"],
	["additional_information", "Request more evidence"],
	["rejected", "Reject"],
	["suspended", "Suspend"],
] as const;
type Review = {
	key: string;
	name: string;
	title: string;
	description: string;
	details?: Record<string, string>;
	path: string;
	packet: EvidencePacket | null;
	status: string;
	reason: string | null;
};

export default function AdminReviews({
	db,
	kind,
}: {
	db: SupabaseClient;
	kind: "Students" | "Mentors";
}) {
	const student = kind === "Students";
	const table = student ? "student_verifications" : "mentor_applications";
	const keyColumn = student ? "id" : "user_id";
	const [rows, setRows] = useState<Review[]>([]);
	const [selected, select] = useState<Review | null>(null);
	const [reason, setReason] = useState("");
	const [decision, setDecision] = useState<readonly [string, string] | null>(
		null,
	);
	const [mode, setMode] = useState<"pending" | "history">("pending");
	const [revision, refresh] = useState(0);
	const [page, setPage] = useState(0);
	const [more, setMore] = useState(false);
	const [busy, setBusy] = useState(false);
	const [loading, setLoading] = useState(true);
	const [message, setMessage] = useState("");
	const [loadFailed, setLoadFailed] = useState(false);
	const [preview, setPreview] = useState("");

	useEffect(() => {
		let active = true;
		setLoading(true);
		setLoadFailed(false);
		const pending = mode === "pending";
		const first = page * batch;
		const limit = first + batch;
		async function load() {
			if (student) {
				const query = db
					.from("student_verifications")
					.select(
						"id,institution,academic_status,evidence_path,verification_packet,status,reason,profiles!student_verifications_user_id_fkey(full_name)",
					);
				const { data, error } = await (pending
					? query.eq("status", "submitted")
					: query.neq("status", "submitted")
				)
					.order(pending ? "created_at" : "reviewed_at", { ascending: pending })
					.order("id")
					.range(first, limit);
				if (error) throw error;
				return data.map((row) => ({
					key: row.id,
					name:
						(row.profiles as unknown as { full_name: string } | null)
							?.full_name || "Student applicant",
					title: row.institution,
					description: row.academic_status,
					path: row.evidence_path,
					packet: row.verification_packet,
					status: row.status,
					reason: row.reason,
				}));
			}
			const query = db
				.from("mentor_applications")
				.select(
					"user_id,scholarship,biography,onboarding_details,evidence_path,verification_packet,status,reason,profiles!mentor_applications_user_id_fkey(full_name)",
				);
			const statuses = ["submitted", "under_review"];
			const { data, error } = await (pending
				? query.in("status", statuses)
				: query.not("status", "in", "(submitted,under_review)")
			)
				.order("reviewed_at", { ascending: pending, nullsFirst: pending })
				.order("user_id")
				.range(first, limit);
			if (error) throw error;
			return data.map((row) => ({
				key: row.user_id,
				name:
					(row.profiles as unknown as { full_name: string } | null)
						?.full_name || "Mentor applicant",
				title: row.scholarship,
				description: row.biography,
				details: row.onboarding_details,
				path: row.evidence_path,
				packet: row.verification_packet,
				status: row.status,
				reason: row.reason,
			}));
		}
		void load().then(
			(items) => {
				if (!active) return;
				if (!items.length && page > 0) {
					setPage(page - 1);
					return;
				}
				setRows(items.slice(0, batch));
				setMore(items.length > batch);
				setLoading(false);
			},
			() => {
				if (!active) return;
				setLoadFailed(true);
				setLoading(false);
			},
		);
		return () => {
			active = false;
		};
	}, [db, student, mode, page, revision]);

	useEffect(() => {
		if (!selected) return;
		const subscription = BackHandler.addEventListener(
			"hardwareBackPress",
			() => {
				if (!busy) select(null);
				return true;
			},
		);
		return () => subscription.remove();
	}, [busy, selected]);

	async function evidence(path: string) {
		setBusy(true);
		setMessage("");
		try {
			const { data, error } = await db.storage
				.from(student ? "student-evidence" : "mentor-evidence")
				.createSignedUrl(path, 60);
			if (error) throw error;
			if (/\.(?:jpe?g|png)$/i.test(path)) setPreview(data.signedUrl);
			else await Linking.openURL(data.signedUrl);
		} catch {
			setMessage("Could not open the evidence. Try again for a fresh link.");
		} finally {
			setBusy(false);
		}
	}

	async function save(row: Review) {
		if (!decision || !reason.trim()) return;
		setBusy(true);
		setMessage("");
		try {
			const { data, error } = await db
				.from(table)
				.update({ status: decision[0], reason: reason.trim() })
				.eq(keyColumn, row.key)
				.eq("status", row.status)
				.select(keyColumn);
			if (error) throw error;
			if (!data.length)
				throw new Error(
					"This application changed. Return to the queue and refresh it.",
				);
			select(null);
			refresh((value) => value + 1);
			setMessage("Review decision saved.");
		} catch (error) {
			setMessage(
				error instanceof Error ? error.message : "Could not save the decision.",
			);
		} finally {
			setBusy(false);
		}
	}

	return (
		<>
			<Text style={admin.title} accessibilityRole="header">
				{selected
					? selected.name
					: student
						? "Student verification"
						: "Mentor applications"}
			</Text>
			{!!message && (
				<Text style={admin.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
			)}
			{selected ? (
				<>
					<Action
						label="Back to applications"
						tone="light"
						disabled={busy}
						onPress={() => {
							select(null);
							setMessage("");
						}}
					/>
					<View style={admin.card}>
						<Text style={admin.status}>
							{selected.status.replaceAll("_", " ")}
						</Text>
						<Text style={admin.heading}>{selected.title}</Text>
						<Text style={admin.body}>{selected.description}</Text>
						{Object.entries(selected.details ?? {})
							.filter(([label]) => label !== "Professional biography")
							.map(([label, value]) => (
								<View key={label}>
									<Text style={admin.label}>{label}</Text>
									<Text style={admin.body}>{value}</Text>
								</View>
							))}
						{!!selected.reason && (
							<View>
								<Text style={admin.label}>Previous decision reason</Text>
								<Text style={admin.body}>{selected.reason}</Text>
							</View>
						)}
						{selected.packet ? (
							<>
								<Text style={admin.label}>Verification packet</Text>
								<Text style={admin.body}>
									{selected.packet.institution} · {selected.packet.term}
									{"\n"}Student number {selected.packet.student_number}
								</Text>
								<Text style={admin.body}>
									{selected.packet.grade_status === "reported"
										? `Semester GPA ${selected.packet.sgpa} · Cumulative GPA ${selected.packet.cgpa} · Scale ${selected.packet.scale}`
										: selected.packet.grade_status === "pending"
											? "Grades pending"
											: "Record uses a different grading system"}
								</Text>
							</>
						) : (
							<Text style={admin.body}>
								Request a complete evidence packet before verifying this
								submission.
							</Text>
						)}
						{packetFiles(
							student ? "student" : "mentor",
							selected.path,
							selected.packet,
						).map((file) => (
							<Action
								key={file.path}
								label={
									selected.packet
										? `Open ${file.label.toLowerCase()}`
										: "Open private evidence"
								}
								tone="light"
								disabled={busy}
								onPress={() => void evidence(file.path)}
							/>
						))}
					</View>
					{(!student || selected.status === "submitted") && (
						<View style={admin.card}>
							<Text style={admin.heading}>Review decision</Text>
							<Field
								label="Decision reason"
								value={reason}
								change={setReason}
								multiline
								maxLength={3000}
							/>
							<View style={admin.row}>
								{(student ? studentDecisions : mentorDecisions)
									.filter(([value]) => value !== selected.status)
									.map((choice) => (
										<Action
											key={choice[0]}
											label={choice[1]}
											disabled={
												busy || (choice[0] === "approved" && !selected.packet)
											}
											tone={decision?.[0] === choice[0] ? "primary" : "light"}
											onPress={() => setDecision(choice)}
										/>
									))}
							</View>
							<Action
								label={
									busy
										? "Please wait…"
										: decision
											? `Record decision · ${decision[1]}`
											: "Record decision"
								}
								disabled={busy || !decision || !reason.trim()}
								onPress={() => void save(selected)}
							/>
						</View>
					)}
				</>
			) : (
				<>
					<View style={admin.row}>
						{(["pending", "history"] as const).map((option) => (
							<Action
								key={option}
								label={option === "pending" ? "Needs review" : "Past decisions"}
								tone={mode === option ? "primary" : "light"}
								onPress={() => {
									setMode(option);
									setPage(0);
									setMessage("");
								}}
							/>
						))}
					</View>
					{loading ? (
						<ActivityIndicator
							accessibilityLabel="Loading review queue"
							color={color.accent}
						/>
					) : loadFailed ? (
						<Text style={admin.body}>
							Could not load applications. Try refreshing.
						</Text>
					) : rows.length === 0 ? (
						<View style={admin.card}>
							<Ionicons
								name="file-tray-outline"
								size={26}
								color={color.accent}
							/>
							<Text style={admin.heading}>
								{mode === "pending" ? "You’re caught up" : "No past decisions"}
							</Text>
							<Text style={admin.body}>
								{mode === "pending"
									? "New applications will appear here when submitted."
									: "Reviewed applications will appear here."}
							</Text>
						</View>
					) : (
						rows.map((row) => (
							<View key={row.key} style={admin.card}>
								<Text style={admin.status}>
									{row.status.replaceAll("_", " ")}
								</Text>
								<Text style={admin.heading}>{row.name}</Text>
								<Text style={admin.body}>{row.title}</Text>
								<Action
									label="View application"
									tone="light"
									onPress={() => {
										select(row);
										setReason("");
										setDecision(null);
										setMessage("");
									}}
								/>
							</View>
						))
					)}
					<View style={admin.row}>
						{page > 0 && (
							<Action
								label="Previous page"
								tone="light"
								disabled={loading}
								onPress={() => setPage(page - 1)}
							/>
						)}
						{!loadFailed && more && (
							<Action
								label="Next page"
								tone="light"
								disabled={loading}
								onPress={() => setPage(page + 1)}
							/>
						)}
					</View>
					<Action
						label="Refresh applications"
						tone="light"
						disabled={loading}
						onPress={() => {
							setMessage("");
							refresh((value) => value + 1);
						}}
					/>
				</>
			)}
			{!!preview && (
				<Modal
					visible
					animationType="fade"
					onRequestClose={() => setPreview("")}
				>
					<View
						style={{
							flex: 1,
							backgroundColor: color.canvas,
							padding: 18,
							gap: 12,
						}}
					>
						<Action
							label="Close evidence"
							tone="light"
							onPress={() => setPreview("")}
						/>
						<Image
							source={{ uri: preview }}
							accessibilityLabel="Submitted evidence"
							resizeMode="contain"
							style={{ flex: 1, width: "100%" }}
							onError={() => {
								setPreview("");
								setMessage(
									"Could not display the image. Open the evidence again.",
								);
							}}
						/>
					</View>
				</Modal>
			)}
		</>
	);
}
