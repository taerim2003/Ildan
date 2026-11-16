import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Image,
	Modal,
	Pressable,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import { getNickname } from "../lib/db/nickname";
import { HOME_COPY } from "../lib/plan/homeCopy";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import { type CleaningStep, MAX_CLEANING_STEPS } from "../types/analysis";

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
	const { height: windowHeight } = useWindowDimensions();
	const compactLayout = windowHeight < 700;
	const photoAreaHeight = Math.min(
		360,
		Math.max(
			windowHeight < 600 ? 125 : 150,
			windowHeight * (compactLayout ? 0.25 : 0.36),
		),
	);
	const params = useLocalSearchParams<{
		area?: string | string[];
		steps?: string | string[];
		before?: string | string[];
		startedAt?: string | string[];
	}>();
	const areaKey = firstParam(params.area);
	const before = firstParam(params.before);
	const startedAt = Number(firstParam(params.startedAt));
	const steps = useMemo(
		() => parseSteps(firstParam(params.steps)),
		[params.steps],
	);
	const [current, setCurrent] = useState(0);
	const [completedCount, setCompletedCount] = useState(0);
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

	const finishCleaning = (completed: number) =>
		router.replace({
			pathname: "/camera",
			params: {
				mode: "after",
				before,
				area: areaKey,
				steps: JSON.stringify(steps),
				completed: String(completed),
				elapsedSeconds: String(
					startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0,
				),
			},
		});
	const completeCurrentStep = () => {
		setCompletedCount((count) => count + 1);
		setCurrent((step) => step + 1);
	};
	const skipCurrentStep = () => setCurrent((step) => step + 1);

	return (
		<View
			style={[
				styles.container,
				{
					paddingTop: compactLayout ? 36 : 48,
					paddingBottom: compactLayout ? 16 : 24,
				},
			]}
		>
			{done ? (
				<View style={styles.completionProgressArea}>
					<Text style={styles.completionProgressText}>
						{GUIDE_COPY.finishedStepCount(completedCount, steps.length)}
					</Text>
					<View style={styles.progressTrack}>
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
			) : (
				<View
					style={[
						styles.photoArea,
						{ height: photoAreaHeight, marginBottom: compactLayout ? 10 : 16 },
					]}
				>
					{before ? (
						<Image
							source={{ uri: before }}
							style={styles.photo}
							resizeMode="cover"
						/>
					) : null}
					<View style={styles.photoControls}>
						<View style={styles.progressArea}>
							<Text style={styles.progress}>
								{`${current + 1}/${steps.length}단계`}
							</Text>
							<View style={styles.progressTrack}>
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
						{!done && hasPlan ? (
							<Pressable
								style={styles.pauseButton}
								onPress={() => setPaused(true)}
								accessibilityRole="button"
								accessibilityLabel={FLOW_COPY.pauseTitle}
							>
								<View style={styles.pauseMark}>
									<View style={styles.pauseBar} />
									<View style={styles.pauseBar} />
								</View>
							</Pressable>
						) : null}
					</View>
				</View>
			)}
			<View style={[styles.detailsArea, done && styles.doneDetailsArea]}>
				{done ? (
					<View
						style={[
							styles.messageCard,
							styles.doneMessageCard,
							compactLayout && styles.compactDoneMessageCard,
						]}
					>
						<Text
							style={[
								styles.completionMessage,
								styles.largeCompletionMessage,
								compactLayout && styles.compactCompletionMessage,
							]}
						>
							{HOME_COPY.completionWithName(nickname)}
						</Text>
					</View>
				) : hasPlan ? (
					<View style={[styles.stepCard, { padding: compactLayout ? 16 : 20 }]}>
						<Text
							style={[
								styles.stepTitle,
								compactLayout && styles.compactStepTitle,
							]}
						>
							{steps[current]?.title}
						</Text>
						<Text
							style={[
								styles.stepInstruction,
								compactLayout && styles.compactStepInstruction,
							]}
						>
							{steps[current]?.instruction}
						</Text>
						<View
							style={[styles.ruleCard, compactLayout && styles.compactRuleCard]}
						>
							<Text style={styles.ruleLabel}>{GUIDE_COPY.actionRuleLabel}</Text>
							<Text style={styles.ruleText}>{steps[current]?.rule}</Text>
						</View>
					</View>
				) : (
					<View style={styles.messageCard}>
						<Text style={styles.completionMessage}>
							{GUIDE_COPY.missingPlan}
						</Text>
					</View>
				)}
			</View>
			{hasPlan ? (
				<Pressable
					style={[
						styles.button,
						compactLayout && styles.compactButton,
						done && styles.raisedButton,
					]}
					onPress={() =>
						done ? finishCleaning(completedCount) : completeCurrentStep()
					}
				>
					<Text style={styles.buttonText}>
						{done ? FLOW_COPY.afterCaptureTitle : FLOW_COPY.doneButton}
					</Text>
				</Pressable>
			) : (
				<Pressable
					style={[styles.button, compactLayout && styles.compactButton]}
					onPress={() => router.replace("/camera")}
				>
					<Text style={styles.buttonText}>{FLOW_COPY.backHome}</Text>
				</Pressable>
			)}
			{hasPlan && !done ? (
				<Pressable
					style={[styles.skipButton, compactLayout && styles.compactSkipButton]}
					onPress={skipCurrentStep}
				>
					<Text style={styles.skipButtonText}>{FLOW_COPY.skipStep}</Text>
				</Pressable>
			) : null}
			<Modal
				transparent
				visible={paused}
				animationType="fade"
				onRequestClose={() => setPaused(false)}
			>
				<View style={styles.modalBackdrop}>
					<View style={styles.pauseModal}>
						<Text style={styles.modalTitle}>{FLOW_COPY.pauseTitle}</Text>
						<Text style={styles.modalDescription}>
							{FLOW_COPY.pauseDescription}
						</Text>
						<Pressable
							style={styles.modalPrimary}
							onPress={() => setPaused(false)}
						>
							<Text style={styles.modalPrimaryText}>
								{FLOW_COPY.continueCleaning}
							</Text>
						</Pressable>
						<Pressable
							style={styles.modalSecondary}
							onPress={() => finishCleaning(completedCount)}
						>
							<Text style={styles.modalSecondaryText}>
								{FLOW_COPY.finishHere}
							</Text>
						</Pressable>
					</View>
				</View>
			</Modal>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "flex-start",
		backgroundColor: "#F7FAF7",
		paddingHorizontal: 20,
		paddingTop: 48,
		paddingBottom: 24,
	},
	photoArea: { width: "100%", height: 400, marginBottom: 16 },
	detailsArea: {
		flex: 1,
		width: "100%",
		minHeight: 0,
		justifyContent: "center",
	},
	photo: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
	photoControls: {
		position: "absolute",
		top: 10,
		left: 10,
		right: 10,
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
	},
	progressArea: {
		flex: 1,
		minWidth: 0,
		padding: 12,
		borderRadius: 16,
		backgroundColor: "rgba(255,255,255,0.92)",
		alignItems: "center",
	},
	progress: {
		fontSize: 12,
		color: "#117354",
		fontWeight: "600",
		marginBottom: 5,
	},
	progressTrack: {
		height: 4,
		width: "72%",
		borderRadius: 999,
		overflow: "hidden",
		backgroundColor: "#DDEBE1",
	},
	progressFill: {
		height: "100%",
		borderRadius: 999,
		backgroundColor: "#117354",
	},
	pauseButton: {
		width: 48,
		height: 48,
		borderRadius: 24,
		borderWidth: 1,
		borderColor: "#D6E7DC",
		backgroundColor: "rgba(255,255,255,0.96)",
		alignItems: "center",
		justifyContent: "center",
	},
	pauseMark: {
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
	},
	pauseBar: {
		width: 4,
		height: 14,
		flexShrink: 0,
		backgroundColor: "#117354",
	},
	stepCard: {
		width: "100%",
		borderRadius: 24,
		backgroundColor: "#EAF2EC",
		padding: 20,
		marginBottom: 0,
	},
	stepTitle: {
		fontSize: 22,
		lineHeight: 30,
		fontWeight: "700",
		color: "#117354",
	},
	compactStepTitle: { fontSize: 20, lineHeight: 26 },
	stepInstruction: {
		fontSize: 15,
		lineHeight: 22,
		color: "#44574B",
		marginTop: 12,
		padding: 12,
		borderRadius: 16,
		backgroundColor: "#F6FAF7",
	},
	compactStepInstruction: {
		fontSize: 14,
		lineHeight: 20,
		marginTop: 10,
		padding: 10,
	},
	ruleCard: { width: "100%", marginTop: 10 },
	compactRuleCard: { marginTop: 8 },
	ruleLabel: {
		fontSize: 13,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 4,
	},
	ruleText: { fontSize: 13, lineHeight: 19, color: "#687B6F" },
	messageCard: {
		width: "100%",
		borderRadius: 24,
		backgroundColor: "#EAF2EC",
		padding: 20,
		marginBottom: 0,
	},
	completionMessage: {
		maxWidth: 330,
		fontSize: 19,
		lineHeight: 29,
		fontWeight: "700",
		color: "#117354",
		textAlign: "center",
		alignSelf: "center",
	},
	button: {
		width: "100%",
		alignItems: "center",
		backgroundColor: "#117354",
		paddingVertical: 16,
		paddingHorizontal: 24,
		borderRadius: 15,
		marginTop: 10,
	},
	raisedButton: { marginBottom: 24 },
	compactButton: { paddingVertical: 13, marginTop: 8 },
	buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
	skipButton: {
		width: "100%",
		alignItems: "center",
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#117354",
		paddingVertical: 13,
		paddingHorizontal: 24,
		borderRadius: 15,
		marginTop: 8,
	},
	compactSkipButton: { paddingVertical: 10 },
	skipButtonText: { color: "#117354", fontSize: 15, fontWeight: "600" },
	completionProgressArea: {
		width: "100%",
		padding: 14,
		borderRadius: 18,
		backgroundColor: "#EAF2EC",
		alignItems: "center",
		marginBottom: 12,
	},
	completionProgressText: {
		fontSize: 15,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 8,
	},
	doneDetailsArea: { justifyContent: "center" },
	doneMessageCard: {
		paddingHorizontal: 12,
		paddingVertical: 24,
		backgroundColor: "transparent",
	},
	compactDoneMessageCard: { paddingVertical: 16 },
	largeCompletionMessage: { fontSize: 23, lineHeight: 35 },
	compactCompletionMessage: { fontSize: 20, lineHeight: 30 },
	modalBackdrop: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 32,
		backgroundColor: "rgba(24,39,30,0.3)",
	},
	pauseModal: {
		width: "100%",
		borderRadius: 24,
		padding: 20,
		alignItems: "center",
		backgroundColor: "#F7FAF7",
	},
	modalTitle: { color: "#117354", fontSize: 20, fontWeight: "700" },
	modalDescription: {
		color: "#697D70",
		fontSize: 14,
		marginTop: 10,
		marginBottom: 16,
	},
	modalPrimary: {
		width: "100%",
		alignItems: "center",
		borderRadius: 14,
		paddingVertical: 14,
		backgroundColor: "#117354",
	},
	modalPrimaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	modalSecondary: {
		width: "100%",
		alignItems: "center",
		borderRadius: 14,
		borderWidth: 1,
		borderColor: "#117354",
		paddingVertical: 13,
		marginTop: 10,
	},
	modalSecondaryText: { color: "#117354", fontSize: 15, fontWeight: "600" },
});
