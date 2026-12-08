import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { t } from "./Shell";

const address = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();

export default function SupportContact() {
	const [message, setMessage] = useState("");
	if (!address) return null;

	return (
		<View>
			<Text
				accessibilityRole="link"
				style={t.link}
				onPress={() => {
					setMessage("");
					Linking.openURL(`mailto:${address}`).catch(() =>
						setMessage(`Email us at ${address}.`),
					);
				}}
			>
				Contact support
			</Text>
			{!!message && (
				<Text selectable style={t.body} accessibilityLiveRegion="polite">
					{message}
				</Text>
			)}
		</View>
	);
}
