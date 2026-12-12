import { Platform } from "react-native";
import { db } from "./client";
import { deadlineReminderTime } from "./dateOnly";

const channelId = "application-deadlines";
type NotificationAPI = typeof import("expo-notifications");
type Dates = Record<string, string>;
export const supportsDeadlineReminders = Platform.OS === "android";

let notifications: Promise<NotificationAPI> | undefined;
let pending: Promise<unknown> = Promise.resolve();
function prefix(userId: string) {
	return `${channelId}:${userId}:`;
}

function run<T>(job: (api: NotificationAPI) => Promise<T>) {
	const operation = pending.then(async () => {
		notifications ??= import("expo-notifications").then((api) => {
			api.setNotificationHandler({
				handleNotification: async () => ({
					shouldShowBanner: true,
					shouldShowList: true,
					shouldPlaySound: false,
					shouldSetBadge: false,
				}),
			});
			return api;
		});
		return job(await notifications);
	});
	pending = operation.catch(() => {});
	return operation;
}

export function initializeDeadlineReminders() {
	if (supportsDeadlineReminders) return run(async () => {});
}

async function schedule(
	api: NotificationAPI,
	identifier: string,
	targetDate: string,
	when: Date,
) {
	await api.scheduleNotificationAsync({
		identifier,
		content: {
			title: "ScholarBridge application reminder",
			body: "Open your plan to check an upcoming application date.",
			data: { targetDate },
		},
		trigger: {
			type: api.SchedulableTriggerInputTypes.DATE,
			date: when,
			channelId,
		},
	});
}

export function synchronizeDeadlineReminders(userId: string, dates: Dates) {
	return run(async (api) => {
		const owner = prefix(userId);
		const scheduled = await api.getAllScheduledNotificationsAsync();
		const result: Dates = {};
		for (const item of scheduled) {
			if (!item.identifier.startsWith(owner)) continue;
			const id = item.identifier.slice(owner.length);
			const target = dates[id];
			const when = deadlineReminderTime(target);
			if (!when || !target) {
				await api.cancelScheduledNotificationAsync(item.identifier);
				continue;
			}
			if (item.content.data?.targetDate !== target) {
				await schedule(api, item.identifier, target, when);
			}
			result[id] = target;
		}
		return result;
	});
}

export function setDeadlineReminder(
	userId: string,
	id: string,
	date: string | null,
) {
	return run(async (api) => {
		const identifier = prefix(userId) + id;
		if (!date) {
			await api.cancelScheduledNotificationAsync(identifier);
			return;
		}
		await api.setNotificationChannelAsync(channelId, {
			name: "Application deadlines",
			importance: api.AndroidImportance.DEFAULT,
		});
		const current = await api.getPermissionsAsync();
		const permission = current.granted
			? current
			: await api.requestPermissionsAsync();
		if (!permission.granted)
			throw new Error(
				"Allow ScholarBridge notifications in Android settings to set a reminder.",
			);
		const session = await db?.auth.getSession();
		if (session?.data.session?.user.id !== userId)
			throw new Error("Sign in again before setting a reminder.");
		const when = deadlineReminderTime(date);
		if (!when)
			throw new Error("Choose a future application date to set a reminder.");
		await schedule(api, identifier, date, when);
	});
}

export function clearDeadlineReminders(userId: string) {
	if (supportsDeadlineReminders)
		return synchronizeDeadlineReminders(userId, {});
}
