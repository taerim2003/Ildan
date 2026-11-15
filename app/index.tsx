import { Link } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Image,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";

// 임시 화면: 개발 환경 확인용
export default function Home() {
	const [showIntro, setShowIntro] = useState(true);
	const introOpacity = useRef(new Animated.Value(0)).current;
	const introScale = useRef(new Animated.Value(0.96)).current;

	useEffect(() => {
		const animation = Animated.sequence([
			Animated.parallel([
				Animated.timing(introOpacity, {
					toValue: 1,
					duration: 500,
					easing: Easing.out(Easing.quad),
					useNativeDriver: Platform.OS !== "web",
				}),
				Animated.timing(introScale, {
					toValue: 1,
					duration: 500,
					easing: Easing.out(Easing.quad),
					useNativeDriver: Platform.OS !== "web",
				}),
			]),
			Animated.delay(2200),
			Animated.timing(introOpacity, {
				toValue: 0,
				duration: 300,
				easing: Easing.out(Easing.quad),
				useNativeDriver: Platform.OS !== "web",
			}),
		]);

		animation.start(({ finished }) => {
			if (finished) setShowIntro(false);
		});
		return () => animation.stop();
	}, [introOpacity, introScale]);

	if (showIntro) {
		return (
			<View style={styles.introContainer}>
				<Animated.Image
					source={require("../assets/ssukssak-wordmark.png")}
					accessibilityLabel="쓱싹"
					style={[
						styles.introWordmark,
						{ opacity: introOpacity, transform: [{ scale: introScale }] },
					]}
					resizeMode="contain"
				/>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<Image
				source={require("../assets/ssukssak-symbol.png")}
				style={styles.logo}
				resizeMode="contain"
				accessibilityLabel="쓱싹 로고"
			/>
			<Text style={styles.greeting}>
				OO님 반가워요! 오늘은 한 곳만 쓱싹해볼까요?
			</Text>
			<Link href="/camera" asChild>
				<Pressable style={styles.button}>
					<Text style={styles.buttonText}>시작하기</Text>
				</Pressable>
			</Link>
		</View>
	);
}

const styles = StyleSheet.create({
	introContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F4FAF6",
	},
	introWordmark: { width: 250, height: 130 },
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F4FAF6",
		padding: 24,
	},
	logo: { width: "100%", maxWidth: 350, height: 270, marginBottom: 18 },
	greeting: {
		maxWidth: 330,
		fontSize: 18,
		lineHeight: 28,
		fontWeight: "700",
		color: "#1F7A45",
		textAlign: "center",
		marginTop: 8,
		marginBottom: 28,
	},
	button: {
		backgroundColor: "#2E9E5B",
		paddingVertical: 16,
		paddingHorizontal: 48,
		borderRadius: 14,
	},
	buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
});
