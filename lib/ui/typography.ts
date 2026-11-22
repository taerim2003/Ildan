import { Platform } from "react-native";

export const TYPOGRAPHY = {
	fontFamily: Platform.select({
		ios: "System",
		android: "sans-serif",
		default:
			'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
	}),
	encouragementWeight: "700",
} as const;
