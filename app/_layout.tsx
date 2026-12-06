import "../global.css";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { AppViewport } from "../components/AppViewport";
import { preloadMascots } from "../lib/ui/mascot";

export default function RootLayout() {
	useEffect(() => {
		void preloadMascots();
	}, []);

	return (
		<AppViewport>
			<Stack screenOptions={{ headerShown: false }} />
		</AppViewport>
	);
}
