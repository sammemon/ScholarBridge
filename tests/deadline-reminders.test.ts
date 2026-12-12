import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deadlineReminderTime } from "../apps/mobile/src/dateOnly";

const fixture = vi.hoisted(() => {
	type Scheduled = {
		identifier: string;
		content: { data: { targetDate: string } };
		trigger: { date: Date };
	};
	const scheduled = new Map<string, Scheduled>();
	return {
		scheduled,
		permission: vi.fn(),
		requestPermission: vi.fn(),
		getSession: vi.fn(),
		schedule: vi.fn(async (item: Scheduled) => {
			scheduled.set(item.identifier, item);
			return item.identifier;
		}),
		cancel: vi.fn(async (id: string) => {
			scheduled.delete(id);
		}),
	};
});

vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("../apps/mobile/src/client", () => ({
	db: { auth: { getSession: fixture.getSession } },
}));
vi.mock("expo-notifications", () => ({
	AndroidImportance: { DEFAULT: 3 },
	SchedulableTriggerInputTypes: { DATE: "date" },
	setNotificationChannelAsync: vi.fn(async () => {}),
	setNotificationHandler: vi.fn(),
	getPermissionsAsync: fixture.permission,
	requestPermissionsAsync: fixture.requestPermission,
	getAllScheduledNotificationsAsync: async () => [
		...fixture.scheduled.values(),
	],
	scheduleNotificationAsync: fixture.schedule,
	cancelScheduledNotificationAsync: fixture.cancel,
}));

import {
	clearDeadlineReminders,
	setDeadlineReminder,
	synchronizeDeadlineReminders,
} from "../apps/mobile/src/deadlineReminders";

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2027, 0, 14, 7));
	vi.clearAllMocks();
	fixture.scheduled.clear();
	fixture.permission.mockResolvedValue({ granted: true });
	fixture.getSession.mockResolvedValue({
		data: { session: { user: { id: "student-one" } } },
	});
});
afterEach(() => vi.useRealTimers());

describe("application deadline reminders", () => {
	it("uses the local morning, with a same-day option before 9 am, and rejects expired or invalid dates", () => {
		expect(deadlineReminderTime("2027-01-15")).toEqual(
			new Date(2027, 0, 14, 9),
		);
		expect(
			deadlineReminderTime("2027-01-15", new Date(2027, 0, 14, 10)),
		).toEqual(new Date(2027, 0, 15, 9));
		expect(
			deadlineReminderTime("2027-01-14", new Date(2027, 0, 14, 10)),
		).toBeNull();
		expect(deadlineReminderTime("2027-02-29")).toBeNull();
	});

	it("keeps one reminder per application and updates or cancels it when the plan changes", async () => {
		await setDeadlineReminder("student-one", "award", "2027-01-20");
		expect(
			await synchronizeDeadlineReminders("student-one", {
				award: "2027-01-22",
				another: "2027-01-23",
			}),
		).toEqual({ award: "2027-01-22" });
		expect(fixture.scheduled.size).toBe(1);
		expect([...fixture.scheduled.values()][0].trigger.date).toEqual(
			new Date(2027, 0, 21, 9),
		);
		expect(await synchronizeDeadlineReminders("student-one", {})).toEqual({});
		expect(fixture.scheduled.size).toBe(0);
	});

	it("clears only the signed-out account's scheduled items", async () => {
		await setDeadlineReminder("student-one", "award", "2027-01-20");
		fixture.getSession.mockResolvedValue({
			data: { session: { user: { id: "student-two" } } },
		});
		await setDeadlineReminder("student-two", "award", "2027-01-21");
		await clearDeadlineReminders("student-one");
		expect(
			await synchronizeDeadlineReminders("student-two", {
				award: "2027-01-21",
			}),
		).toEqual({ award: "2027-01-21" });
		expect(fixture.scheduled.size).toBe(1);
	});

	it("requires notification permission and the active student's session", async () => {
		fixture.permission.mockResolvedValue({ granted: false });
		fixture.requestPermission.mockResolvedValue({ granted: false });
		await expect(
			setDeadlineReminder("student-one", "award", "2027-01-20"),
		).rejects.toThrow("Allow ScholarBridge notifications");
		fixture.permission.mockResolvedValue({ granted: true });
		fixture.getSession.mockResolvedValue({ data: { session: null } });
		await expect(
			setDeadlineReminder("student-one", "award", "2027-01-20"),
		).rejects.toThrow("Sign in again");
		expect(fixture.schedule).not.toHaveBeenCalled();
	});
});
