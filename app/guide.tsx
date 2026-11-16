import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Image,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import { getNickname } from "../lib/db/nickname";
import { HOME_COPY } from "../lib/plan/homeCopy";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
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
	const { height: windowHeight } = useWindowDimensions();
	const photoAreaHeight = Math.min(380, Math.max(230, windowHeight * 0.42));
	const params = useLocalSearchParams<{
		area?: string | string[];
		steps?: string | string[];
		before?: string | string[];
		startedAt?: string | string[];
	}>();
	const areaKey = firstParam(params.area);
	const before = firstParam(params.before);
	const startedAt = Number(firstParam(params.startedAt));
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

	return (
		<View style={styles.container}>
			<View style={[styles.photoArea, { height: photoAreaHeight }]}>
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
							{done
								? FLOW_COPY.completed
								: `${current + 1}/${steps.length}단계`}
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
							<View style={styles.pauseIconBadge}>
								<Text style={styles.pauseButtonGlyph}>Ⅱ</Text>
							</View>
							<Text style={styles.pauseButtonText}>
								{FLOW_COPY.pauseAction}
							</Text>
						</Pressable>
					) : null}
				</View>
			</View>
			<ScrollView
				style={styles.detailsScroll}
				contentContainerStyle={styles.detailsContent}
				showsVerticalScrollIndicator={false}
			>
				{done ? (
					<View style={styles.messageCard}>
						<Text style={styles.completionMessage}>
							{HOME_COPY.completionWithName(nickname)}
						</Text>
					</View>
				) : hasPlan ? (
					<View style={styles.stepCard}>
						{areaLabel ? (
							<View style={styles.areaGroup}>
								<Text style={styles.areaLabel}>{GUIDE_COPY.areaLabel}</Text>
								<Text style={styles.area}>{areaLabel}</Text>
							</View>
						) : null}
						<Text style={styles.stepTitle}>{steps[current]?.title}</Text>
						{steps[current]?.objects.length ? (
							<Text style={styles.stepObjects}>
								{steps[current].objects.join(" · ")}
							</Text>
						) : null}
						<Text style={styles.stepInstruction}>
							{steps[current]?.instruction}
						</Text>
						<View style={styles.ruleCard}>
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
			</ScrollView>
			{hasPlan ? (
				<Pressable
					style={styles.button}
					onPress={() =>
						done
							? finishCleaning(steps.length)
							: setCurrent((value) => value + 1)
					}
				>
					<Text style={styles.buttonText}>
						{done ? FLOW_COPY.afterCaptureTitle : FLOW_COPY.doneButton}
					</Text>
				</Pressable>
			) : (
				<Pressable
					style={styles.button}
					onPress={() => router.replace("/camera")}
				>
					<Text style={styles.buttonText}>{FLOW_COPY.backHome}</Text>
				</Pressable>
			)}
			<Modal
				transparent
				visible={paused}
				animationType="fade"
				onRequestClose={() => setPaused(false)}
			>
				<View style={styles.modalBackdrop}>
					<View style={styles.pauseModal}>
						<View style={styles.pauseIcon}>
							<Text style={styles.pauseGlyph}>Ⅱ</Text>
						</View>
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
							onPress={() => finishCleaning(current)}
						>
							<Text style={styles.modalSecondaryText}>
								{FLOW_COPY.finishHere}
							</Text>
						</Pressable>
						<Pressable
							style={styles.modalCancel}
							onPress={() => setPaused(false)}
						>
							<Text style={styles.modalCancelText}>{FLOW_COPY.cancel}</Text>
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
		padding: 24,
		paddingTop: 56,
	},
	photoArea: { width: "100%", height: 400, marginBottom: 24 },
	detailsScroll: { flex: 1, width: "100%", minHeight: 0 },
	detailsContent: { paddingBottom: 8 },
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
		minWidth: 100,
		height: 48,
		paddingHorizontal: 10,
		borderRadius: 16,
		borderWidth: 1,
		borderColor: "#D6E7DC",
		backgroundColor: "rgba(255,255,255,0.96)",
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
	},
	pauseIconBadge: {
		width: 26,
		height: 26,
		borderRadius: 13,
		backgroundColor: "#EAF2EC",
		alignItems: "center",
		justifyContent: "center",
	},
	pauseButtonGlyph: {
		color: "#117354",
		fontFamily: "Arial",
		fontSize: 13,
		fontWeight: "700",
	},
	pauseGlyph: { color: "#117354", fontSize: 20, fontWeight: "700" },
	pauseButtonText: {
		color: "#117354",
		fontFamily: "Arial",
		fontSize: 12,
		fontWeight: "700",
		letterSpacing: 0.1,
	},
	stepCard: {
		width: "100%",
		borderRadius: 24,
		backgroundColor: "#EAF2EC",
		padding: 20,
		marginBottom: 18,
	},
	areaGroup: { marginBottom: 12 },
	areaLabel: { fontSize: 12, color: "#697D70", marginBottom: 3 },
	area: { fontSize: 14, fontWeight: "600", color: "#117354" },
	stepTitle: {
		fontSize: 22,
		lineHeight: 30,
		fontWeight: "700",
		color: "#117354",
	},
	stepObjects: {
		fontSize: 14,
		fontWeight: "600",
		color: "#117354",
		marginTop: 8,
	},
	stepInstruction: {
		fontSize: 14,
		lineHeight: 22,
		color: "#687B6F",
		marginTop: 14,
	},
	ruleCard: { width: "100%", marginTop: 12 },
	ruleLabel: {
		fontSize: 13,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 6,
	},
	ruleText: { fontSize: 14, lineHeight: 21, color: "#687B6F" },
	messageCard: {
		width: "100%",
		borderRadius: 24,
		backgroundColor: "#EAF2EC",
		padding: 20,
		marginBottom: 18,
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
		marginTop: 12,
	},
	buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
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
	pauseIcon: {
		width: 42,
		height: 42,
		borderRadius: 21,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#EAF2EC",
		marginBottom: 12,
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
	modalCancel: { padding: 12, marginTop: 2 },
	modalCancelText: { color: "#117354", fontSize: 14 },
});
