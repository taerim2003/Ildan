import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { getNickname, saveNickname } from "../lib/db/nickname";
import { HOME_COPY } from "../lib/plan/homeCopy";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

const SYMBOL_REVEAL_FRAMES = [
	require("../assets/ssukssak-intro-reveal-01.png"),
	require("../assets/ssukssak-intro-reveal-02.png"),
	require("../assets/ssukssak-intro-reveal-03.png"),
	require("../assets/ssukssak-intro-reveal-04.png"),
	require("../assets/ssukssak-intro-reveal-05.png"),
	require("../assets/ssukssak-intro-reveal-06.png"),
	require("../assets/ssukssak-intro-reveal-07.png"),
	require("../assets/ssukssak-intro-reveal-08.png"),
	require("../assets/ssukssak-intro-reveal-09.png"),
	require("../assets/ssukssak-intro-reveal-10.png"),
	require("../assets/ssukssak-intro-reveal-11.png"),
	require("../assets/ssukssak-intro-reveal-12.png"),
] as const;

const getSymbolRevealFrame = (progress: number) => {
	if (progress <= 0) return 0;
	return Math.min(
		SYMBOL_REVEAL_FRAMES.length,
		Math.ceil(progress * SYMBOL_REVEAL_FRAMES.length),
	);
};

// 임시 화면: 개발 환경 확인용
export default function Home() {
	const params = useLocalSearchParams<{ skipIntro?: string | string[] }>();
	const skipIntro = param(params.skipIntro) === "1";
	const [introStage, setIntroStage] = useState<
		"wordmark" | "logo" | "nickname" | "home"
	>(skipIntro ? "home" : "wordmark");
	const [nickname, setNickname] = useState("");
	const [nicknameDraft, setNicknameDraft] = useState("");
	const [nicknameError, setNicknameError] = useState("");
	const [glyphFrame, setGlyphFrame] = useState(0);
	const introOpacity = useRef(new Animated.Value(0)).current;
	const introScale = useRef(new Animated.Value(0.96)).current;
	const logoOpacity = useRef(new Animated.Value(0)).current;
	const logoEntrance = useRef(new Animated.Value(0)).current;
	const broomSweep = useRef(new Animated.Value(0)).current;
	const broomTilt = useRef(new Animated.Value(-1)).current;
	const revealProgress = useRef(new Animated.Value(0)).current;
	const lowerWordmarkOpacity = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		getNickname()
			.then((savedNickname) => {
				const value = savedNickname ?? "";
				setNickname(value);
				setNicknameDraft(value);
			})
			.catch((error: unknown) => {
				console.error(error);
				setNicknameError(HOME_COPY.loadFailed);
			});
	}, []);

	useEffect(() => {
		if (skipIntro) {
			setIntroStage("home");
			return;
		}

		const useNativeDriver = Platform.OS !== "web";

		if (introStage === "wordmark") {
			introOpacity.setValue(0);
			introScale.setValue(0.96);
			const animation = Animated.sequence([
				Animated.parallel([
					Animated.timing(introOpacity, {
						toValue: 1,
						duration: 500,
						easing: Easing.out(Easing.quad),
						useNativeDriver,
					}),
					Animated.timing(introScale, {
						toValue: 1,
						duration: 500,
						easing: Easing.out(Easing.quad),
						useNativeDriver,
					}),
				]),
				Animated.delay(2200),
				Animated.timing(introOpacity, {
					toValue: 0,
					duration: 300,
					easing: Easing.out(Easing.quad),
					useNativeDriver,
				}),
			]);

			animation.start(({ finished }) => {
				if (finished) setIntroStage("logo");
			});
			return () => animation.stop();
		}

		if (introStage !== "logo") return;

		logoOpacity.setValue(0);
		logoEntrance.setValue(0);
		broomSweep.setValue(0);
		broomTilt.setValue(-1);
		revealProgress.setValue(0);
		setGlyphFrame(0);
		lowerWordmarkOpacity.setValue(0);
		const revealListener = revealProgress.addListener(({ value }) => {
			setGlyphFrame(getSymbolRevealFrame(value));
		});
		const animation = Animated.sequence([
			Animated.parallel([
				Animated.timing(logoOpacity, {
					toValue: 1,
					duration: 450,
					easing: Easing.out(Easing.quad),
					useNativeDriver,
				}),
				Animated.timing(logoEntrance, {
					toValue: 1,
					duration: 1300,
					easing: Easing.out(Easing.back(1.2)),
					useNativeDriver,
				}),
			]),
			Animated.parallel([
				Animated.timing(revealProgress, {
					toValue: 1,
					duration: 900,
					easing: Easing.linear,
					useNativeDriver: false,
				}),
				Animated.timing(broomSweep, {
					toValue: 1,
					duration: 900,
					easing: Easing.linear,
					useNativeDriver,
				}),
				Animated.sequence([
					Animated.timing(broomTilt, {
						toValue: 1,
						duration: 375,
						easing: Easing.inOut(Easing.quad),
						useNativeDriver,
					}),
					Animated.timing(broomTilt, {
						toValue: -1,
						duration: 525,
						easing: Easing.inOut(Easing.quad),
						useNativeDriver,
					}),
				]),
			]),
			Animated.timing(lowerWordmarkOpacity, {
				toValue: 1,
				duration: 500,
				easing: Easing.out(Easing.quad),
				useNativeDriver,
			}),
			Animated.delay(1400),
		]);

		animation.start(({ finished }) => {
			if (finished) {
				setGlyphFrame(SYMBOL_REVEAL_FRAMES.length);
				setIntroStage("nickname");
			}
		});
		return () => {
			animation.stop();
			revealProgress.removeListener(revealListener);
		};
	}, [
		broomSweep,
		broomTilt,
		introOpacity,
		introScale,
		introStage,
		logoEntrance,
		logoOpacity,
		lowerWordmarkOpacity,
		revealProgress,
		skipIntro,
	]);

	const handleSaveNickname = async () => {
		const nextNickname = nicknameDraft.trim();
		if (!nextNickname) {
			setNicknameError(HOME_COPY.inputNickname);
			return;
		}

		try {
			await saveNickname(nextNickname);
			setNickname(nextNickname);
			setNicknameError("");
			setIntroStage("home");
		} catch (error) {
			console.error(error);
			setNicknameError(HOME_COPY.saveFailed);
		}
	};

	if (introStage === "wordmark") {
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

	if (introStage === "logo") {
		const mascotTranslateX = Animated.add(
			logoEntrance.interpolate({
				inputRange: [0, 1],
				outputRange: [-280, -170],
			}),
			Animated.add(
				broomSweep.interpolate({
					inputRange: [0, 1],
					outputRange: [0, 170],
				}),
				broomTilt.interpolate({
					inputRange: [-1, 1],
					outputRange: [-18, 18],
				}),
			),
		);
		const mascotRotation = broomTilt.interpolate({
			inputRange: [-1, 1],
			outputRange: ["-6deg", "6deg"],
		});
		return (
			<View style={styles.logoIntroContainer}>
				<View style={styles.logoMark}>
					{SYMBOL_REVEAL_FRAMES.map((frame, index) => (
						<Animated.Image
							key={index}
							source={frame}
							accessible={false}
							style={[
								styles.logoLayer,
								{ opacity: glyphFrame > index ? logoOpacity : 0 },
							]}
							resizeMode="contain"
						/>
					))}
					<Animated.Image
						source={require("../assets/ssukssak-intro-mascot.png")}
						accessibilityLabel="빗자루를 쓸고 심볼 위에 안착하는 캐릭터"
						style={[
							styles.logoLayer,
							{
								opacity: logoOpacity,
								transform: [
									{
										translateX: mascotTranslateX,
									},
									{
										translateY: logoEntrance.interpolate({
											inputRange: [0, 1],
											outputRange: [-30, 0],
										}),
									},
									{
										rotate: logoEntrance.interpolate({
											inputRange: [0, 1],
											outputRange: ["-7deg", "0deg"],
										}),
									},
									{ rotate: mascotRotation },
									{
										scale: logoEntrance.interpolate({
											inputRange: [0, 1],
											outputRange: [0.9, 1],
										}),
									},
								],
							},
						]}
						resizeMode="contain"
					/>
				</View>
				<Animated.Image
					source={require("../assets/ssukssak-intro-wordmark.png")}
					accessibilityLabel="쓱싹"
					style={[styles.lowerWordmark, { opacity: lowerWordmarkOpacity }]}
					resizeMode="contain"
				/>
			</View>
		);
	}

	if (introStage === "nickname") {
		return (
			<View style={styles.nicknameSetupContainer}>
				<Text style={styles.nicknameSetupTitle}>{HOME_COPY.nicknameTitle}</Text>
				<Text style={styles.nicknameSetupDescription}>
					{HOME_COPY.nicknameDescription}
				</Text>
				<TextInput
					value={nicknameDraft}
					onChangeText={(value) => {
						setNicknameDraft(value);
						setNicknameError("");
					}}
					style={styles.nicknameInput}
					placeholder={HOME_COPY.nicknamePlaceholder}
					placeholderTextColor="#829087"
					maxLength={20}
					autoFocus
					returnKeyType="done"
					onSubmitEditing={handleSaveNickname}
					accessibilityLabel={HOME_COPY.nicknamePlaceholder}
				/>
				{nicknameError ? (
					<Text style={styles.nicknameError}>{nicknameError}</Text>
				) : null}
				<Pressable
					style={[styles.button, styles.nicknameButton]}
					onPress={handleSaveNickname}
				>
					<Text style={styles.buttonText}>{HOME_COPY.saveAndContinue}</Text>
				</Pressable>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<Text style={styles.greeting}>
				{HOME_COPY.greetingWithName(nickname)}
			</Text>
			<Link href="/camera" asChild>
				<Pressable style={styles.button}>
					<Text style={styles.buttonText}>시작하기</Text>
				</Pressable>
			</Link>
			<Link href="/records" asChild>
				<Pressable style={styles.recordsButton}>
					<Text style={styles.recordsButtonText}>{FLOW_COPY.openRecords}</Text>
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
	logoIntroContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F4FAF6",
		paddingHorizontal: 16,
	},
	introWordmark: { width: 250, height: 130 },
	logoMark: {
		width: "100%",
		maxWidth: 390,
		aspectRatio: 828 / 630,
	},
	logoLayer: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		width: "100%",
		height: "100%",
	},
	lowerWordmark: { width: 350, height: 165, marginTop: -8 },
	nicknameSetupContainer: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
		backgroundColor: "#F4FAF6",
	},
	nicknameSetupTitle: {
		color: "#1F7A45",
		fontSize: 24,
		fontWeight: "700",
		textAlign: "center",
	},
	nicknameSetupDescription: {
		color: "#4A5A50",
		fontSize: 15,
		textAlign: "center",
		marginTop: 10,
		marginBottom: 24,
	},
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F4FAF6",
		padding: 24,
	},
	greeting: {
		maxWidth: 330,
		fontSize: 18,
		lineHeight: 28,
		fontWeight: "700",
		color: "#1F7A45",
		textAlign: "center",
		marginTop: 8,
		marginBottom: 12,
	},
	button: {
		backgroundColor: "#2E9E5B",
		paddingVertical: 16,
		paddingHorizontal: 48,
		borderRadius: 14,
	},
	recordsButton: { paddingVertical: 14, paddingHorizontal: 24, marginTop: 10 },
	recordsButtonText: { color: "#117354", fontSize: 14, fontWeight: "600" },
	buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
	nicknameInput: {
		borderWidth: 1,
		borderColor: "#C8D8CC",
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 13,
		fontSize: 16,
		color: "#1E2A22",
	},
	nicknameButton: { marginTop: 24 },
	nicknameError: {
		color: "#B54738",
		fontSize: 13,
		marginTop: 8,
	},
});
