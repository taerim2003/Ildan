import { Stack } from "expo-router";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";

export default function RootLayout() {
	const { width, height } = useWindowDimensions();
	const stack = <Stack screenOptions={{ headerShown: false }} />;

	// PC 브라우저에서는 휴대폰 크기의 화면을 가운데에 보여준다
	if (Platform.OS !== "web") return stack;
	const isDesktop = width > 600;

	return (
		<View style={[styles.webBackground, { minHeight: height }]}>
			<View
				style={[
					styles.webPhone,
					{ width: Math.min(width, 390), height: Math.min(height, 844) },
					isDesktop && styles.desktopPhone,
				]}
			>
				{stack}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	webBackground: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
				backgroundColor: "#E6EFD9",
	},
	webPhone: {
		overflow: "hidden",
		backgroundColor: "#FFF9F0",
	},
	desktopPhone: {
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#D1D8D3",
		shadowColor: "#17231B",
		shadowOffset: { width: 0, height: 12 },
		shadowOpacity: 0.16,
		shadowRadius: 24,
		elevation: 8,
	},
});
