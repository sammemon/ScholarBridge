import { Stack } from "expo-router";
import { color } from "../src/palette";
export default function Layout() {
	return (
		<Stack
			screenOptions={{
				headerShown: false,
				contentStyle: { backgroundColor: color.canvas },
			}}
		/>
	);
}
