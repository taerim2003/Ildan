import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { getNickname } from "../lib/db/nickname";
import { HOME_COPY } from "../lib/plan/homeCopy";

// 임시 화면: 개발 환경 확인용 가짜 단계
const STEPS = [
	"눈에 보이는 쓰레기를 봉투에 담기",
	"컵과 그릇을 싱크대로 옮기기",
	"옷을 빨래통에 넣기",
];

export default function Guide() {
	const [current, setCurrent] = useState(0);
	const [paused, setPaused] = useState(false);
	const [nickname, setNickname] = useState("");
	const done = current >= STEPS.length;
	const progress = useRef(new Animated.Value(0)).current;
	const progressFraction = Math.min(current + 1, STEPS.length) / STEPS.length;

	useEffect(() => {
		getNickname()
			.then((savedNickname) => setNickname(savedNickname ?? ""))
			.catch((error: unknown) => console.error(error));
	}, []);

	useEffect(() => {
		const animation = Animated.timing(progress, {
			toValue: progressFraction,
			duration: 550,
			easing: Easing.out(Easing.cubic),
			useNativeDriver: false,
		});
		animation.start();
		return () => animation.stop();
	}, [progress, progressFraction]);

	return (
		<View style={styles.container}>
			<View style={styles.progressArea}>
				<Text style={styles.progress}>
					{done ? "완료!" : `${current + 1} / ${STEPS.length} 단계`}
				</Text>
				<View
					style={styles.progressTrack}
					accessibilityRole="progressbar"
					accessibilityValue={{
						min: 0,
						max: STEPS.length,
						now: Math.min(current + 1, STEPS.length),
					}}
				>
					<Animated.View
						style={[
							styles.progressFill,
							{
								width: progress.interpolate({
									inputRange: [0, 1],
									outputRange: ["0%", "100%"],
								}),
							},
						]}
					/>
				</View>
			</View>
			<Text
				style={
					paused
						? styles.pauseMessage
						: done
							? styles.completionMessage
							: styles.step
				}
			>
				{paused
					? "천천히 해도 괜찮아요.\n서두르지 않아도 돼요."
					: done
						? HOME_COPY.completionWithName(nickname)
						: STEPS[current]}
			</Text>
			<Pressable
				style={styles.button}
				onPress={() => {
					if (paused) {
						setPaused(false);
					} else if (done) {
						router.back();
					} else {
						setCurrent((value) => value + 1);
					}
				}}
			>
				<Text style={styles.buttonText}>
					{paused ? "다시 시작" : done ? "처음으로" : "완료했어요"}
				</Text>
			</Pressable>
			{!paused && !done && (
				<Pressable
					style={[styles.button, styles.pauseButton]}
					onPress={() => setPaused(true)}
				>
					<Text style={styles.pauseButtonText}>잠시 멈출래요</Text>
				</Pressable>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F4FAF6",
		padding: 24,
	},
	progressArea: { width: "100%" },
	progress: {
		fontSize: 15,
		color: "#2E9E5B",
		fontWeight: "600",
		marginBottom: 12,
	},
	progressTrack: {
		height: 10,
		width: "100%",
		borderRadius: 999,
		overflow: "hidden",
		backgroundColor: "#DDEBE1",
	},
	progressFill: {
		height: "100%",
		borderRadius: 999,
		backgroundColor: "#2E9E5B",
	},
	step: {
		fontSize: 24,
		fontWeight: "700",
		color: "#1E2A22",
		textAlign: "center",
		marginTop: 28,
		marginBottom: 40,
	},
	completionMessage: {
		maxWidth: 330,
		fontSize: 18,
		lineHeight: 28,
		fontWeight: "700",
		color: "#1F7A45",
		textAlign: "center",
		marginTop: 8,
		marginBottom: 12,
	},
	pauseMessage: {
		fontSize: 18,
		lineHeight: 28,
		fontWeight: "700",
		color: "#1F7A45",
		textAlign: "center",
		marginTop: 28,
		marginBottom: 40,
	},
	button: {
		backgroundColor: "#2E9E5B",
		paddingVertical: 16,
		paddingHorizontal: 48,
		borderRadius: 14,
	},
	buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
	pauseButton: {
		marginTop: 12,
		backgroundColor: "transparent",
		borderWidth: 1,
		borderColor: "#9CC5A7",
		paddingVertical: 14,
		paddingHorizontal: 32,
	},
	pauseButtonText: { color: "#2E9E5B", fontSize: 16, fontWeight: "600" },
});
