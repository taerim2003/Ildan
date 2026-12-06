import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Image,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import {
	AppText as Text,
	AppTextInput as TextInput,
} from "../components/Typography";
import {
	type MotivationAnswers,
	saveCleaningMotivation,
} from "../lib/db/cleaningMotivation";
import { getNickname, saveNickname } from "../lib/db/nickname";
import { enableDailyReminder } from "../lib/notifications/dailyReminder";
import { HOME_COPY } from "../lib/plan/homeCopy";
import {
	MOTIVATION_ONBOARDING_COPY,
	MOTIVATION_QUESTIONS,
} from "../lib/plan/motivationCopy";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

const MOTIVATION_OPTION_COLORS = [
	{ background: "#DCE7F6", text: "#425F87", badge: "#F3F7FC" },
	{ background: "#FFE5B8", text: "#805D2D", badge: "#FFF6E7" },
	{ background: "#CDE9D2", text: "#276743", badge: "#EEF7F0" },
] as const;

const PRIVACY_MASCOT_SOURCE = require("../assets/ssukssak-v2-cheer.png");

const SYMBOL_REVEAL_FRAMES = [
	{
		key: "reveal-01",
		source: require("../assets/ssukssak-intro-reveal-01.png"),
	},
	{
		key: "reveal-02",
		source: require("../assets/ssukssak-intro-reveal-02.png"),
	},
	{
		key: "reveal-03",
		source: require("../assets/ssukssak-intro-reveal-03.png"),
	},
	{
		key: "reveal-04",
		source: require("../assets/ssukssak-intro-reveal-04.png"),
	},
	{
		key: "reveal-05",
		source: require("../assets/ssukssak-intro-reveal-05.png"),
	},
	{
		key: "reveal-06",
		source: require("../assets/ssukssak-intro-reveal-06.png"),
	},
	{
		key: "reveal-07",
		source: require("../assets/ssukssak-intro-reveal-07.png"),
	},
	{
		key: "reveal-08",
		source: require("../assets/ssukssak-intro-reveal-08.png"),
	},
	{
		key: "reveal-09",
		source: require("../assets/ssukssak-intro-reveal-09.png"),
	},
	{
		key: "reveal-10",
		source: require("../assets/ssukssak-intro-reveal-10.png"),
	},
	{
		key: "reveal-11",
		source: require("../assets/ssukssak-intro-reveal-11.png"),
	},
	{
		key: "reveal-12",
		source: require("../assets/ssukssak-intro-reveal-12.png"),
	},
] as const;

// 임시 화면: 개발 환경 확인용
export default function Home() {
	const params = useLocalSearchParams<{
		skipIntro?: string | string[];
		previewOnboarding?: string | string[];
	}>();
	const previewOnboarding = param(params.previewOnboarding) === "1";
	const skipIntro = param(params.skipIntro) === "1" && !previewOnboarding;
	const [introStage, setIntroStage] = useState<
		"wordmark" | "logo" | "nickname" | "motivation" | "privacy" | "home"
	>(skipIntro ? "home" : "wordmark");
	const [nickname, setNickname] = useState("");
	const [nicknameDraft, setNicknameDraft] = useState("");
	const [nicknameError, setNicknameError] = useState("");
	const [motivationAnswers, setMotivationAnswers] = useState<MotivationAnswers>(
		[0, 0, 0],
	);
	const [motivationQuestionIndex, setMotivationQuestionIndex] = useState(0);
	const [motivationError, setMotivationError] = useState("");
	const [privacyMascotState, setPrivacyMascotState] = useState<
		"loading" | "loaded" | "error"
	>("loading");
	const introOpacity = useRef(new Animated.Value(0)).current;
	const introScale = useRef(new Animated.Value(0.96)).current;
	const logoOpacity = useRef(new Animated.Value(0)).current;
	const logoEntrance = useRef(new Animated.Value(0)).current;
	const broomSweep = useRef(new Animated.Value(0)).current;
	const broomTilt = useRef(new Animated.Value(-1)).current;
	const revealProgress = useRef(new Animated.Value(0)).current;
	const lowerWordmarkOpacity = useRef(new Animated.Value(0)).current;
	const privacyMascotMotion = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		const source =
			Platform.OS === "web"
				? PRIVACY_MASCOT_SOURCE
				: Image.resolveAssetSource(PRIVACY_MASCOT_SOURCE);
		const uri = typeof source === "string" ? source : source?.uri;
		if (uri) {
			Image.prefetch(uri).catch((error: unknown) => console.error(error));
		}
	}, []);

	useEffect(() => {
		if (introStage !== "privacy" || privacyMascotState !== "loaded") return;
		const useNativeDriver = Platform.OS !== "web";
		const animation = Animated.loop(
			Animated.sequence([
				Animated.timing(privacyMascotMotion, {
					toValue: 1,
					duration: 220,
					easing: Easing.out(Easing.quad),
					useNativeDriver,
				}),
				Animated.timing(privacyMascotMotion, {
					toValue: 0,
					duration: 260,
					easing: Easing.in(Easing.quad),
					useNativeDriver,
				}),
				Animated.delay(850),
			]),
		);
		animation.start();
		return () => {
			animation.stop();
			privacyMascotMotion.setValue(0);
		};
	}, [introStage, privacyMascotMotion, privacyMascotState]);

	useEffect(() => {
		if (previewOnboarding) return;
		getNickname()
			.then((savedNickname) => {
				const value = savedNickname ?? "";
				setNickname(value);
				setNicknameDraft(value);
				if (value) setIntroStage("home");
			})
			.catch((error: unknown) => {
				console.error(error);
				setNicknameError(HOME_COPY.loadFailed);
			});
	}, [previewOnboarding]);

	useEffect(() => {
		if (!previewOnboarding) return;
		setNickname("");
		setNicknameDraft("");
		setMotivationAnswers([0, 0, 0]);
		setMotivationQuestionIndex(0);
		setIntroStage("wordmark");
	}, [previewOnboarding]);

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
						duration: 300,
						easing: Easing.out(Easing.quad),
						useNativeDriver,
					}),
					Animated.timing(introScale, {
						toValue: 1,
						duration: 300,
						easing: Easing.out(Easing.quad),
						useNativeDriver,
					}),
				]),
				Animated.delay(650),
				Animated.timing(introOpacity, {
					toValue: 0,
					duration: 200,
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
		broomTilt.setValue(0);
		revealProgress.setValue(0);
		lowerWordmarkOpacity.setValue(0);
		const animation = Animated.sequence([
			Animated.parallel([
				Animated.timing(logoOpacity, {
					toValue: 1,
					duration: 420,
					easing: Easing.out(Easing.quad),
					useNativeDriver,
				}),
				Animated.timing(logoEntrance, {
					toValue: 1,
					duration: 620,
					easing: Easing.out(Easing.cubic),
					useNativeDriver,
				}),
			]),
			Animated.parallel([
				Animated.timing(revealProgress, {
					toValue: 1,
					duration: 960,
					easing: Easing.inOut(Easing.cubic),
					useNativeDriver: false,
				}),
				Animated.timing(broomSweep, {
					toValue: 1,
					duration: 960,
					easing: Easing.inOut(Easing.cubic),
					useNativeDriver,
				}),
				Animated.sequence([
					Animated.timing(broomTilt, {
						toValue: 1,
						duration: 380,
						easing: Easing.out(Easing.quad),
						useNativeDriver,
					}),
					Animated.timing(broomTilt, {
						toValue: 0,
						duration: 580,
						easing: Easing.inOut(Easing.quad),
						useNativeDriver,
					}),
				]),
			]),
			Animated.timing(lowerWordmarkOpacity, {
				toValue: 1,
				duration: 300,
				easing: Easing.out(Easing.quad),
				useNativeDriver,
			}),
			Animated.delay(350),
		]);

		animation.start(({ finished }) => {
			if (finished) {
				setIntroStage("nickname");
			}
		});
		return () => animation.stop();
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
			setNickname(nextNickname);
			setNicknameError("");
			setMotivationQuestionIndex(0);
			setIntroStage("motivation");
		} catch (error) {
			console.error(error);
			setNicknameError(HOME_COPY.saveFailed);
		}
	};

	const handleMotivationContinue = async () => {
		if (motivationAnswers[motivationQuestionIndex] === 0) {
			setMotivationError(MOTIVATION_ONBOARDING_COPY.selectOption);
			return;
		}
		setMotivationError("");
		if (motivationQuestionIndex < MOTIVATION_QUESTIONS.length - 1) {
			setMotivationQuestionIndex((index) => index + 1);
			return;
		}
		setPrivacyMascotState("loading");
		setIntroStage("privacy");
	};

	const handleMotivationBack = () => {
		setMotivationError("");
		if (motivationQuestionIndex > 0) {
			setMotivationQuestionIndex((index) => index - 1);
			return;
		}
		setIntroStage("nickname");
	};

	const handleFinishOnboarding = async () => {
		try {
			// 설문 답은 "온보딩 다시 보기"에서도 저장한다 (다시 답하면 다음 계획부터 반영).
			// 닉네임은 다시 보기에서 빈칸으로 시작하므로 처음 온보딩 때만 저장한다.
			await saveCleaningMotivation(motivationAnswers);
			if (!previewOnboarding) await saveNickname(nickname);
			// 처음 온보딩을 마칠 때만 알림 허락을 묻는다. 기다리지 않고 홈으로 간다.
			if (!previewOnboarding) void enableDailyReminder();
			setIntroStage("home");
		} catch (error) {
			console.error(error);
			setMotivationError(MOTIVATION_ONBOARDING_COPY.saveFailed);
		}
	};

	const handlePreviewOnboarding = () => {
		setNickname("");
		setNicknameDraft("");
		setNicknameError("");
		setMotivationAnswers([0, 0, 0]);
		setMotivationQuestionIndex(0);
		setMotivationError("");
		setIntroStage("wordmark");
		router.replace({ pathname: "/", params: { previewOnboarding: "1" } });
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
		const revealFrameOpacities = SYMBOL_REVEAL_FRAMES.map((_, index) => {
			const frameCount = SYMBOL_REVEAL_FRAMES.length;
			return revealProgress.interpolate({
				inputRange: [index / frameCount, (index + 1) / frameCount],
				outputRange: [0, 1],
				extrapolate: "clamp",
			});
		});
		const mascotTranslateX = Animated.add(
			logoEntrance.interpolate({
				inputRange: [0, 1],
				outputRange: [-280, -188],
			}),
			broomSweep.interpolate({
				inputRange: [0, 1],
				outputRange: [0, 188],
			}),
		);
		const mascotRotation = broomTilt.interpolate({
			inputRange: [0, 1],
			outputRange: ["0deg", "4deg"],
		});
		return (
			<View style={styles.logoIntroContainer}>
				<Animated.View style={[styles.logoMark, { opacity: logoOpacity }]}>
					{SYMBOL_REVEAL_FRAMES.map((frame, index) => (
						<Animated.Image
							key={frame.key}
							source={frame.source}
							accessible={false}
							fadeDuration={0}
							style={[
								styles.logoLayer,
								{ opacity: revealFrameOpacities[index] },
							]}
							resizeMode="contain"
						/>
					))}
					<Animated.Image
						source={require("../assets/ssukssak-intro-mascot.png")}
						accessibilityLabel="빗자루를 쓸고 심볼 위에 안착하는 캐릭터"
						fadeDuration={0}
						style={[
							styles.logoLayer,
							{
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
								],
							},
						]}
						resizeMode="contain"
					/>
				</Animated.View>
				<Animated.Image
					source={require("../assets/ssukssak-intro-wordmark.png")}
					accessibilityLabel="쓱싹"
					fadeDuration={0}
					style={[styles.lowerWordmark, { opacity: lowerWordmarkOpacity }]}
					resizeMode="contain"
				/>
			</View>
		);
	}

	if (introStage === "nickname") {
		return (
			<ScrollView
				style={styles.screen}
				contentContainerStyle={styles.nicknameSetupContainer}
				keyboardShouldPersistTaps="handled"
			>
				<Text variant="encouragement" style={styles.nicknameSetupTitle}>
					{HOME_COPY.nicknameTitle}
				</Text>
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
			</ScrollView>
		);
	}

	if (introStage === "motivation") {
		const currentQuestion = MOTIVATION_QUESTIONS[motivationQuestionIndex];
		return (
			<ScrollView
				style={styles.screen}
				contentContainerStyle={styles.nicknameSetupContainer}
				keyboardShouldPersistTaps="handled"
			>
				<Text style={[styles.motivationDescription]}>
					{MOTIVATION_ONBOARDING_COPY.description(nickname)}
				</Text>
				<View style={styles.questionProgressPill}>
					<Text style={styles.questionProgress}>
						{motivationQuestionIndex + 1} / {MOTIVATION_QUESTIONS.length}
					</Text>
					<Text style={styles.progressFlower}>✿</Text>
				</View>
				<Text
					variant="encouragement"
					style={[styles.nicknameSetupTitle, styles.motivationQuestionTitle]}
				>
					{currentQuestion.question}
				</Text>
				<View style={styles.options}>
					{currentQuestion.options.map((option, optionIndex) => {
						const colors = MOTIVATION_OPTION_COLORS[optionIndex];
						const selected =
							motivationAnswers[motivationQuestionIndex] === optionIndex + 1;
						return (
							<Pressable
								key={option}
								accessibilityRole="radio"
								accessibilityState={{ checked: selected }}
								onPress={() => {
									setMotivationAnswers((answers) => {
										const next = [...answers] as MotivationAnswers;
										next[motivationQuestionIndex] = optionIndex + 1;
										return next;
									});
									setMotivationError("");
								}}
								style={[
									styles.option,
									{ backgroundColor: colors.background },
									selected && { borderColor: colors.text },
								]}
							>
								<View
									style={[
										styles.optionNumberBadge,
										{ backgroundColor: colors.badge },
									]}
								>
									<Text style={[styles.optionNumber, { color: colors.text }]}>
										{optionIndex + 1}
									</Text>
								</View>
								<Text
									style={[
										styles.optionText,
										{ color: colors.text },
										selected && styles.optionTextSelected,
									]}
								>
									{option}
								</Text>
							</Pressable>
						);
					})}
				</View>
				{motivationError ? (
					<Text style={styles.nicknameError}>{motivationError}</Text>
				) : null}
				<Pressable
					style={[styles.button, styles.nicknameButton]}
					onPress={handleMotivationContinue}
				>
					<Text style={styles.buttonText}>
						{motivationQuestionIndex === MOTIVATION_QUESTIONS.length - 1
							? MOTIVATION_ONBOARDING_COPY.finish
							: MOTIVATION_ONBOARDING_COPY.next}
					</Text>
				</Pressable>
				<Pressable
					accessibilityRole="button"
					onPress={handleMotivationBack}
					style={styles.previousButton}
				>
					<Text style={styles.previousButtonText}>이전으로</Text>
				</Pressable>
			</ScrollView>
		);
	}

	if (introStage === "privacy") {
		const contentReady = privacyMascotState !== "loading";
		return (
			<ScrollView
				style={styles.screen}
				contentContainerStyle={styles.nicknameSetupContainer}
			>
				{contentReady ? <Text style={styles.privacySparkle}>✿</Text> : null}
				<Animated.Image
					source={PRIVACY_MASCOT_SOURCE}
					accessible={privacyMascotState === "loaded"}
					accessibilityLabel="양팔을 들고 응원하는 쓱싹 마스코트"
					resizeMode="contain"
					fadeDuration={0}
					onLoad={() => setPrivacyMascotState("loaded")}
					onError={(event) => {
						console.error(event.nativeEvent.error);
						setPrivacyMascotState("error");
					}}
					style={[
						styles.privacyMascot,
						{
							opacity: privacyMascotState === "loaded" ? 1 : 0,
							transform: [
								{
									translateY: privacyMascotMotion.interpolate({
										inputRange: [0, 1],
										outputRange: [0, 5],
									}),
								},
								{
									rotate: privacyMascotMotion.interpolate({
										inputRange: [0, 1],
										outputRange: ["0deg", "-7deg"],
									}),
								},
								{
									scaleY: privacyMascotMotion.interpolate({
										inputRange: [0, 1],
										outputRange: [1, 0.98],
									}),
								},
							],
						},
					]}
				/>
				{contentReady ? (
					<>
						<Text variant="encouragement" style={styles.privacyTitle}>
							{MOTIVATION_ONBOARDING_COPY.privacyTitle}
						</Text>
						<View style={styles.privacyNote}>
							<Text style={styles.privacyMessage}>
								{MOTIVATION_ONBOARDING_COPY.privacyMessage(nickname)}
							</Text>
						</View>
						{motivationError ? (
							<Text style={styles.nicknameError}>{motivationError}</Text>
						) : null}
						<Pressable
							style={[styles.button, styles.nicknameButton]}
							onPress={handleFinishOnboarding}
						>
							<Text style={styles.buttonText}>
								{MOTIVATION_ONBOARDING_COPY.privacyContinue}
							</Text>
						</Pressable>
					</>
				) : null}
			</ScrollView>
		);
	}

	return (
		<ScrollView style={styles.screen} contentContainerStyle={styles.container}>
			<View style={styles.homeBadge}>
				<Text style={styles.homeBadgeText}>🌱 오늘도 쓱싹</Text>
			</View>
			{HOME_COPY.greetingWithName(nickname)
				.split("\n")
				.map((line) => (
					<Text key={line} variant="encouragement" style={styles.greeting}>
						{line}
					</Text>
				))}
			<View style={styles.homeActions}>
				<Link href="/camera" asChild>
					<Pressable
						style={StyleSheet.flatten([styles.button, styles.startButton])}
					>
						<View style={styles.startButtonContent}>
							<Text style={styles.buttonText}>시작하기</Text>
						</View>
					</Pressable>
				</Link>
				<Link href="/records" asChild>
					<Pressable style={styles.recordsButton}>
						<Text style={styles.recordsButtonText}>
							📒 {FLOW_COPY.openRecords}
						</Text>
					</Pressable>
				</Link>
			</View>
			{__DEV__ ? (
				<Pressable
					style={styles.previewOnboardingButton}
					onPress={handlePreviewOnboarding}
					accessibilityRole="button"
				>
					<Text style={styles.previewOnboardingText}>온보딩 다시 보기</Text>
				</Pressable>
			) : null}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: "#FFF9F0" },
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
		flexGrow: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
		backgroundColor: "#FFF9F0",
	},
	nicknameSetupTitle: {
		color: "#246B49",
		fontSize: 24,
		lineHeight: 32,
		textAlign: "center",
	},
	questionProgressPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: 999,
		backgroundColor: "#FFF0C9",
		marginBottom: 16,
	},
	questionProgress: { color: "#8C6B2E", fontSize: 13, fontWeight: "700" },
	progressFlower: { color: "#E9A848", fontSize: 16 },
	privacySparkle: { color: "#E9A848", fontSize: 24, marginBottom: 2 },
	privacyNote: {
		maxWidth: 330,
		paddingHorizontal: 20,
		paddingVertical: 14,
		borderRadius: 22,
		backgroundColor: "#FFF0D6",
		marginTop: 20,
	},
	motivationQuestionTitle: { marginBottom: 24 },
	motivationDescription: {
		color: "#718078",
		fontSize: 14,
		textAlign: "center",
		marginBottom: 16,
	},
	privacyMascot: { width: 230, height: 300, marginBottom: 12 },
	privacyTitle: {
		color: "#1F7A45",
		fontSize: 24,
		textAlign: "center",
	},
	privacyMessage: {
		color: "#4A5A50",
		fontSize: 14,
		lineHeight: 22,
		fontWeight: "600",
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
		flexGrow: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#FFF9F0",
		padding: 24,
	},
	homeBadge: {
		paddingHorizontal: 16,
		paddingVertical: 9,
		borderRadius: 999,
		backgroundColor: "#EAF5D8",
		marginBottom: 18,
	},
	homeBadgeText: { color: "#4C7B43", fontSize: 14, fontWeight: "700" },
	greeting: {
		maxWidth: 330,
		fontSize: 20,
		lineHeight: 30,
		color: "#246B49",
		textAlign: "center",
		marginTop: 8,
		marginBottom: 12,
	},
	homeActions: {
		alignItems: "center",
		marginTop: 20,
	},
	button: {
		backgroundColor: "#55A96D",
		alignItems: "center",
		paddingVertical: 16,
		paddingHorizontal: 48,
		borderRadius: 24,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
	},
	startButton: { minWidth: 176, paddingHorizontal: 24 },
	startButtonContent: {
		width: "100%",
		alignItems: "center",
		justifyContent: "center",
	},
	recordsButton: {
		paddingVertical: 14,
		paddingHorizontal: 24,
		marginTop: 12,
		borderRadius: 20,
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#E3EBD9",
	},
	recordsButtonText: { color: "#56805E", fontSize: 14, fontWeight: "600" },
	previewOnboardingButton: { alignSelf: "center", padding: 10, marginTop: 6 },
	previewOnboardingText: { color: "#829087", fontSize: 12, fontWeight: "600" },
	previousButton: { alignSelf: "center", padding: 10, marginTop: 6 },
	previousButtonText: { color: "#56805E", fontSize: 14, fontWeight: "600" },
	buttonText: {
		color: "#FFFFFF",
		fontSize: 17,
		fontWeight: "600",
	},
	nicknameInput: {
		borderWidth: 1,
		borderColor: "#DDE8D8",
		borderRadius: 18,
		paddingHorizontal: 14,
		paddingVertical: 13,
		fontSize: 16,
		color: "#1E2A22",
		backgroundColor: "#FFFFFF",
	},
	nicknameButton: { marginTop: 24 },
	nicknameError: {
		color: "#B54738",
		fontSize: 13,
		marginTop: 8,
	},
	options: { width: "100%", gap: 12 },
	option: {
		width: "100%",
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		padding: 16,
		borderWidth: 1,
		borderColor: "#E4EADB",
		borderRadius: 20,
		shadowColor: "#47724F",
		shadowOffset: { width: 0, height: 3 },
		shadowOpacity: 0.06,
		shadowRadius: 8,
		elevation: 2,
	},
	optionNumberBadge: {
		width: 34,
		height: 34,
		flexShrink: 0,
		borderRadius: 17,
		alignItems: "center",
		justifyContent: "center",
	},
	optionNumber: { fontSize: 15, fontWeight: "800" },
	optionText: {
		flex: 1,
		minWidth: 0,
		fontSize: 14,
		lineHeight: 20,
		fontWeight: "500",
	},
	optionTextSelected: { fontWeight: "600" },
});
