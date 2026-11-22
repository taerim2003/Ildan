import "../global.css";
import { Stack } from "expo-router";
import { AppViewport } from "../components/AppViewport";

export default function RootLayout() {
	return (
		<AppViewport>
			<Stack screenOptions={{ headerShown: false }} />
		</AppViewport>
	);
}
