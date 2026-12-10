import "react-native-url-polyfill/auto";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(
	/\/+$/,
	"",
);
export const db =
	url && key
		? createClient(url, key, {
				auth: {
					storage:
						Platform.OS === "web"
							? undefined
							: {
									getItem: SecureStore.getItemAsync,
									setItem: SecureStore.setItemAsync,
									removeItem: SecureStore.deleteItemAsync,
								},
					persistSession: true,
					autoRefreshToken: true,
					detectSessionInUrl: false,
				},
			})
		: null;
