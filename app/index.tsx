import { Link } from "expo-router";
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

// 임시 화면: 개발 환경 확인용
export default function Home() {
	const [introStage, setIntroStage] = useState<
		"wordmark" | "symbol" | "nickname" | "home"
	>("wordmark");
	const [nickname, setNickname] = useState("");
	const [nicknameDraft, setNicknameDraft] = useState("");
	const [nicknameError, setNicknameError] = useState("");
	const introOpacity = useRef(new Animated.Value(0)).current;
	const introScale = useRef(new Animated.Value(0.96)).current;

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
		if (introStage !== "wordmark" && introStage !== "symbol") return;

		introOpacity.setValue(0);
		introScale.setValue(0.96);
		const currentStage = introStage;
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
			if (finished) {
				setIntroStage(currentStage === "wordmark" ? "symbol" : "nickname");
			}
		});
		return () => animation.stop();
	}, [introOpacity, introScale, introStage]);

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

	if (introStage === "wordmark" || introStage === "symbol") {
		return (
			<View
				style={
					introStage === "wordmark"
						? styles.introContainer
						: styles.symbolIntroContainer
				}
			>
				<Animated.Image
					source={
						introStage === "wordmark"
							? require("../assets/ssukssak-wordmark.png")
							: require("../assets/ssukssak-logo.png")
					}
					accessibilityLabel={
						introStage === "wordmark" ? "쓱싹" : "쓱싹 청소 캐릭터 로고"
					}
					style={[
						introStage === "wordmark"
							? styles.introWordmark
							: styles.introSymbol,
						{ opacity: introOpacity, transform: [{ scale: introScale }] },
					]}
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
	symbolIntroContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F4FAF6",
	},
	introWordmark: { width: 250, height: 130 },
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
	introSymbol: { width: "90%", maxWidth: 500, height: 330 },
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
