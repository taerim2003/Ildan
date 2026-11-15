import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import {
	type Area,
	type CleaningStep,
	MAX_CLEANING_STEPS,
} from "../types/analysis";

function firstParam(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseSteps(value: string): CleaningStep[] {
	try {
		const parsed: unknown = JSON.parse(value);
		if (!Array.isArray(parsed)) return [];

		return parsed
			.filter(
				(step): step is CleaningStep =>
					typeof step === "object" &&
					step !== null &&
					typeof step.title === "string" &&
					typeof step.instruction === "string" &&
					typeof step.rule === "string" &&
					Array.isArray(step.objects) &&
					step.objects.every((object: unknown) => typeof object === "string"),
			)
			.slice(0, MAX_CLEANING_STEPS);
	} catch {
		return [];
	}
}

export default function Guide() {
	const params = useLocalSearchParams<{
		area?: string | string[];
		steps?: string | string[];
	}>();
	const areaKey = firstParam(params.area);
	const areaLabel = areaKey
		? (GUIDE_COPY.areas[areaKey as Area] ?? GUIDE_COPY.areas.other)
		: "";
	const steps = useMemo(
		() => parseSteps(firstParam(params.steps)),
		[params.steps],
	);
	const [current, setCurrent] = useState(0);
	const [paused, setPaused] = useState(false);
	const [nickname, setNickname] = useState("");
	const hasPlan = steps.length > 0;
	const done = hasPlan && current >= steps.length;
	const progress = useRef(new Animated.Value(0)).current;
	const progressFraction = hasPlan
		? Math.min(current + 1, steps.length) / steps.length
		: 0;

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
					{done
						? "완료!"
						: hasPlan
							? `${current + 1} / ${steps.length} 단계`
							: ""}
				</Text>
				<View
					style={styles.progressTrack}
					accessibilityRole="progressbar"
					accessibilityValue={{
						min: 0,
						max: steps.length,
						now: hasPlan ? Math.min(current + 1, steps.length) : 0,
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
			{paused ? (
				<Text style={styles.pauseMessage}>
					천천히 해도 괜찮아요.
					{"\n"}
					서두르지 않아도 돼요.
				</Text>
			) : done ? (
				<Text style={styles.completionMessage}>
					{HOME_COPY.completionWithName(nickname)}
				</Text>
			) : hasPlan ? (
				<View style={styles.stepContent}>
					{areaLabel ? (
						<View style={styles.areaGroup}>
							<Text style={styles.areaLabel}>{GUIDE_COPY.areaLabel}</Text>
							<Text style={styles.area}>{areaLabel}</Text>
						</View>
					) : null}
					<Text style={styles.stepTitle}>{steps[current].title}</Text>
					{steps[current].objects.length > 0 ? (
						<View style={styles.objectsGroup}>
							<Text style={styles.objectsLabel}>{GUIDE_COPY.objectsLabel}</Text>
							<Text style={styles.stepObjects}>
								{steps[current].objects.join(" · ")}
							</Text>
						</View>
					) : null}
					<Text style={styles.stepInstruction}>
						{steps[current].instruction}
					</Text>
					<View style={styles.ruleCard}>
						<Text style={styles.ruleLabel}>{GUIDE_COPY.actionRuleLabel}</Text>
						<Text style={styles.ruleText}>{steps[current].rule}</Text>
					</View>
				</View>
			) : (
				<Text style={styles.missingPlan}>{GUIDE_COPY.missingPlan}</Text>
			)}
			<Pressable
				style={styles.button}
				onPress={() => {
					if (!hasPlan) {
						router.back();
					} else if (paused) {
						setPaused(false);
					} else if (done) {
						router.back();
					} else {
						setCurrent((value) => value + 1);
					}
				}}
			>
				<Text style={styles.buttonText}>
					{paused ? "다시 시작" : done || !hasPlan ? "처음으로" : "완료했어요"}
				</Text>
			</Pressable>
			{hasPlan && !paused && !done && (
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
	stepContent: {
		width: "100%",
		alignItems: "center",
		marginTop: 28,
		marginBottom: 40,
	},
	areaGroup: { alignItems: "center", marginBottom: 14 },
	areaLabel: {
		fontSize: 12,
		fontWeight: "600",
		color: "#66766B",
		marginBottom: 3,
	},
	area: {
		fontSize: 14,
		fontWeight: "600",
		color: "#2E9E5B",
		textAlign: "center",
	},
	stepTitle: {
		fontSize: 23,
		fontWeight: "700",
		color: "#1E2A22",
		textAlign: "center",
	},
	stepObjects: {
		fontSize: 15,
		lineHeight: 22,
		fontWeight: "600",
		color: "#1F7A45",
		textAlign: "center",
		marginTop: 3,
	},
	objectsGroup: { alignItems: "center", marginTop: 12 },
	objectsLabel: {
		fontSize: 12,
		fontWeight: "600",
		color: "#66766B",
	},
	stepInstruction: {
		fontSize: 17,
		lineHeight: 25,
		color: "#35453B",
		textAlign: "center",
		marginTop: 14,
	},
	ruleCard: {
		width: "100%",
		borderRadius: 14,
		padding: 16,
		marginTop: 18,
		backgroundColor: "#EAF5ED",
	},
	ruleLabel: {
		fontSize: 13,
		fontWeight: "700",
		color: "#1F7A45",
		marginBottom: 6,
	},
	ruleText: {
		fontSize: 15,
		lineHeight: 22,
		color: "#35453B",
	},
	missingPlan: {
		maxWidth: 320,
		fontSize: 18,
		lineHeight: 28,
		fontWeight: "700",
		color: "#1F7A45",
		textAlign: "center",
		marginVertical: 28,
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
