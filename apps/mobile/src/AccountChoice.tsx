import Ionicons from "@expo/vector-icons/Ionicons";
import {
	Animated,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { useEntrance } from "./EntryDesign";
import { MenuRow, t } from "./Shell";
import { color } from "./palette";

export type AccountEntry = "Sign in" | "Register" | "Administrator";

export default function AccountChoice({
	open,
	close,
	choose,
	administrator = false,
}: {
	open: boolean;
	close: () => void;
	choose: (entry: AccountEntry) => void;
	administrator?: boolean;
}) {
	const progress = useEntrance(open);
	const scale = progress.interpolate({
		inputRange: [0, 1],
		outputRange: [0.965, 1],
	});
	const translateY = progress.interpolate({
		inputRange: [0, 1],
		outputRange: [9, 0],
	});
	return (
		<Modal
			visible={open}
			transparent
			animationType="none"
			onRequestClose={close}
		>
			<View style={layout.overlay}>
				<Animated.View
					style={[
						StyleSheet.absoluteFill,
						layout.backdrop,
						{ opacity: progress },
					]}
				>
					<Pressable
						accessible={false}
						style={StyleSheet.absoluteFill}
						onPress={close}
					/>
				</Animated.View>
				<Animated.View
					testID="account-choice-dialog"
					accessibilityViewIsModal
					style={[
						layout.dialog,
						{ opacity: progress, transform: [{ translateY }, { scale }] },
					]}
				>
					<ScrollView
						bounces={false}
						contentContainerStyle={layout.content}
						keyboardShouldPersistTaps="handled"
					>
						<View style={layout.top}>
							<View style={layout.symbol}>
								<Ionicons
									name="school-outline"
									size={24}
									color={color.accent}
								/>
							</View>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel="Close account options"
								onPress={close}
								style={({ pressed }) => [
									layout.close,
									pressed && layout.closePressed,
								]}
							>
								<Ionicons name="close" size={22} color={color.subtle} />
							</Pressable>
						</View>
						<View style={{ gap: 5 }}>
							<Text accessibilityRole="header" style={layout.title}>
								Get started
							</Text>
							<Text style={t.body}>Choose how you’d like to continue.</Text>
						</View>
						<View style={layout.choices}>
							<MenuRow
								icon="log-in-outline"
								title="Sign in"
								detail="Continue with an existing account."
								onPress={() => choose("Sign in")}
							/>
							<MenuRow
								icon="person-add-outline"
								title="Create an account"
								detail="Join as a student or mentor."
								onPress={() => choose("Register")}
							/>
							{administrator && (
								<MenuRow
									icon="shield-checkmark-outline"
									title="Administrator sign in"
									detail="Open the staff workspace."
									onPress={() => choose("Administrator")}
								/>
							)}
						</View>
					</ScrollView>
				</Animated.View>
			</View>
		</Modal>
	);
}

const layout = StyleSheet.create({
	overlay: {
		flex: 1,
		padding: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	backdrop: { backgroundColor: color.scrim },
	dialog: {
		width: "100%",
		maxWidth: 456,
		maxHeight: "96%",
		borderRadius: 27,
		backgroundColor: color.panel,
		borderColor: color.line,
		borderWidth: 1,
		elevation: 16,
		shadowColor: color.midnight,
		shadowOpacity: 0.24,
		shadowRadius: 24,
		shadowOffset: { width: 0, height: 14 },
	},
	content: { padding: 20, gap: 14 },
	top: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	symbol: {
		width: 50,
		height: 50,
		borderRadius: 17,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: color.soft,
	},
	close: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: color.canvas,
	},
	closePressed: { backgroundColor: color.soft },
	title: {
		color: color.ink,
		fontSize: 30,
		lineHeight: 36,
		fontWeight: "800",
		letterSpacing: -0.85,
	},
	choices: { gap: 9 },
});
