export function validDate(value: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
		return false;
	const date = new Date(`${value}T00:00:00Z`);
	return (
		!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
	);
}

export function shortDate(value: string) {
	return new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(`${value}T00:00:00Z`));
}

export function deadlineReminderTime(value: string | null, now = new Date()) {
	if (!value || !validDate(value)) return null;
	const [year, month, day] = value.split("-").map(Number);
	const morning = new Date(0);
	morning.setFullYear(year, month - 1, day);
	morning.setHours(9, 0, 0, 0);
	const previousMorning = new Date(morning);
	previousMorning.setDate(previousMorning.getDate() - 1);
	if (previousMorning > now) return previousMorning;
	return morning > now ? morning : null;
}
