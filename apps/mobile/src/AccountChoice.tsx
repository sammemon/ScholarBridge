import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Heading, MenuRow, t } from "./Shell";
import { color } from "./palette";

export type AccountEntry = "Sign in" | "Register";

export default function AccountChoice({
	open,
	close,
	choose,
}: {
	open: boolean;
	close: () => void;
	choose: (entry: AccountEntry) => void;
}) {
	return (
		<Modal
			visible={open}
			transparent
			animationType="slide"
			onRequestClose={close}
		>
			<View style={layout.overlay}>
				<Pressable
					accessibilityLabel="Dismiss account options"
					style={StyleSheet.absoluteFill}
					onPress={close}
				/>
				<View accessibilityViewIsModal style={layout.sheet}>
					<Heading
						title="Get started"
						summary="Choose how you’d like to continue."
					/>
					<MenuRow
						icon="log-in-outline"
						title="Sign in"
						detail="I already have a ScholarBridge account."
						onPress={() => choose("Sign in")}
					/>
					<MenuRow
						icon="person-add-outline"
						title="Create an account"
						detail="Join as a student or mentor."
						onPress={() => choose("Register")}
					/>
					<Pressable
						accessibilityRole="button"
						onPress={close}
						style={layout.close}
					>
						<Text style={t.link}>Cancel</Text>
					</Pressable>
				</View>
			</View>
		</Modal>
	);
}

const layout = StyleSheet.create({
	overlay: {
		flex: 1,
		backgroundColor: "#110D35A0",
		justifyContent: "flex-end",
	},
	sheet: {
		alignSelf: "center",
		width: "100%",
		maxWidth: 540,
		backgroundColor: color.panel,
		borderTopLeftRadius: 28,
		borderTopRightRadius: 28,
		paddingHorizontal: 20,
		paddingTop: 23,
		paddingBottom: 18,
		gap: 13,
	},
	close: { alignItems: "center", minHeight: 44, justifyContent: "center" },
});
