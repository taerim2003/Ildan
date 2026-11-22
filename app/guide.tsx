import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Image,
	type LayoutChangeEvent,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	type TextStyle,
	View,
} from "react-native";
import { AppText as Text } from "../components/Typography";
import { AppModal } from "../components/AppModal";
import { useAppViewport } from "../components/AppViewport";
import { StepHighlight } from "../components/StepHighlight";
import {
	getCleaningMotivation,
	type MotivationLevel,
} from "../lib/db/cleaningMotivation";
import { getNickname } from "../lib/db/nickname";
import { getRecord, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { getCompletionMessage } from "../lib/plan/completionCopy";
import { MOTIVATION_GUIDE_PROMPT } from "../lib/plan/motivationCopy";
import {
	FLOW_COPY,
	GUIDE_COPY,
	PHOTO_FLOW_COPY,
} from "../lib/plan/photoFlowCopy";
import { OPTIONAL_TASK_COPY, TRACK_RULES } from "../lib/plan/rules";
import {
	applyStepAction,
	countSteps,
	displayCompletionRate,
	finishSession,
	pauseSession,
	resumeSession,
	type StepAction,
} from "../lib/session/progress";
import { getStepHighlightBoxes } from "../lib/ui/sessionHighlights";
import {
	getStepCheerLayout,
	projectHighlightRect,
} from "../lib/ui/stepHighlightGeometry";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function withoutPeriods(value: string): string {
	return value.replace(/\./g, "");
}

const COMPLETION_MASCOT_POSES = [
	{
		still: require("../assets/ssukssak-completion-pose-thumbs.png"),
		gesture: require("../assets/ssukssak-completion-pose-thumbs-forward.png"),
	},
	{
		still: require("../assets/ssukssak-completion-pose-wave.png"),
		gesture: require("../assets/ssukssak-completion-pose-wave.png"),
	},
	{
		still: require("../assets/ssukssak-completion-pose-cheer.png"),
		gesture: require("../assets/ssukssak-completion-pose-cheer.png"),
	},
] as const;

const STEP_CHEER_POSES = [
	require("../assets/ssukssak-step-cheer-01.png"),
	require("../assets/ssukssak-step-cheer-02.png"),
	require("../assets/ssukssak-step-cheer-03.png"),
	require("../assets/ssukssak-step-cheer-04.png"),
	require("../assets/ssukssak-step-cheer-05.png"),
	require("../assets/ssukssak-step-cheer-06.png"),
] as const;

let previousCompletionMascotPoseIndex: number | null = null;
let previousStepCheerPoseIndex: number | null = null;
let stepCheerPoseQueue: number[] = [];
let previousStepCheerMessageIndex: number | null = null;

function nextCompletionMascotPoseIndex(): number {
	const count = COMPLETION_MASCOT_POSES.length;
	const offset =
		previousCompletionMascotPoseIndex === null
			? Math.floor(Math.random() * count)
			: 1 + Math.floor(Math.random() * (count - 1));
	const nextIndex =
		previousCompletionMascotPoseIndex === null
			? offset
			: (previousCompletionMascotPoseIndex + offset) % count;
	previousCompletionMascotPoseIndex = nextIndex;
	return nextIndex;
}

function nextStepCheerPoseIndex(): number {
	const count = STEP_CHEER_POSES.length;
	if (stepCheerPoseQueue.length === 0) {
		stepCheerPoseQueue = Array.from(
			{ length: count },
			(_, index) => index,
		).filter((index) => index !== previousStepCheerPoseIndex);
		for (let index = stepCheerPoseQueue.length - 1; index > 0; index -= 1) {
			const randomIndex = Math.floor(Math.random() * (index + 1));
			[stepCheerPoseQueue[index], stepCheerPoseQueue[randomIndex]] = [
				stepCheerPoseQueue[randomIndex],
				stepCheerPoseQueue[index],
			];
		}
	}
	const nextIndex = stepCheerPoseQueue.shift() ?? 0;
	previousStepCheerPoseIndex = nextIndex;
	return nextIndex;
}

function nextStepCheerMessageIndex(count: number): number {
	const offset =
		previousStepCheerMessageIndex === null
			? Math.floor(Math.random() * count)
			: 1 + Math.floor(Math.random() * (count - 1));
	const nextIndex =
		previousStepCheerMessageIndex === null
			? offset
			: (previousStepCheerMessageIndex + offset) % count;
	previousStepCheerMessageIndex = nextIndex;
	return nextIndex;
}

const KEEP_KOREAN_WORDS_TOGETHER = {
	wordBreak: "keep-all",
} as unknown as TextStyle;

export default function Guide() {
	const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
	const sessionId = param(params.sessionId);
	const { width: windowWidth, height: windowHeight } = useAppViewport();
	const compact = windowHeight < 700;
	const [session, setSession] = useState<CleanSession | null>(null);
	const photoHeight = Math.max(1, Math.min(windowWidth, 390) - 40);
	const [photoSize, setPhotoSize] = useState({ width: 0, height: 0 });
	const [stepCheerHeight, setStepCheerHeight] = useState(180);
	const [nickname, setNickname] = useState("");
	const [motivationLevel, setMotivationLevel] =
		useState<MotivationLevel>("medium");
	const [loading, setLoading] = useState(true);
	const [pausedModal, setPausedModal] = useState(false);
	const [busy, setBusy] = useState(false);
	const [completionMascotIndex, setCompletionMascotIndex] = useState(0);
	const [completionMascotGestureFrame, setCompletionMascotGestureFrame] =
		useState(false);
	const progress = useRef(new Animated.Value(0)).current;
	const completionMascotMotion = useRef(new Animated.Value(0)).current;
	const stepCheerMotion = useRef(new Animated.Value(0)).current;
	const [stepCheer, setStepCheer] = useState<{
		poseIndex: number;
		messageIndex: number;
	} | null>(null);
	const stepCheerAnimationStarted = useRef(false);
	const stepCheerResolve = useRef<(() => void) | null>(null);
	useEffect(
		() => () => {
			stepCheerMotion.stopAnimation();
			stepCheerResolve.current?.();
			stepCheerResolve.current = null;
		},
		[stepCheerMotion],
	);

	useEffect(() => {
		let active = true;
		getRecord(sessionId)
			.then((record) => {
				if (active && record?.analysis_status === "ok") {
					setSession(record);
					setPausedModal(record.state === "paused");
					devLog("guide_opened", {
						area: record.confirmed_area_name,
						plan_id: record.plan_snapshot?.plan_id ?? null,
						step_count: record.plan_snapshot?.core_steps.length ?? 0,
					});
				}
			})
			.catch((error: unknown) => console.error(error))
			.finally(() => active && setLoading(false));
		getNickname()
			.then((savedNickname) => active && setNickname(savedNickname ?? ""))
			.catch((error: unknown) => console.error(error));
		getCleaningMotivation()
			.then((motivation) => {
				if (active && motivation) setMotivationLevel(motivation.level);
			})
			.catch((error: unknown) => console.error(error));
		return () => {
			active = false;
		};
	}, [sessionId]);

	const plan = session?.plan_snapshot;
	// 트랙이 없는 예전 계획은 track1로 본다
	const track = plan?.track ?? "track1";
	const cheerMessages =
		track === "track2"
			? GUIDE_COPY.stepCheerMessagesTrack2
			: GUIDE_COPY.stepCheerMessages;
	const counts = useMemo(
		() => (session ? countSteps(session) : null),
		[session],
	);
	const completionRate = counts ? displayCompletionRate(counts) : null;
	const guidedProgressCount = counts
		? Math.min(
				counts.completed + counts.deferred_step_ids.length,
				counts.effective,
			)
		: 0;
	const done = session?.state === "finished";
	const completionMessage = session
		? getCompletionMessage(
				nickname,
				completionRate,
				session.session_id,
				"afterPhoto",
			)
		: "";
	const currentStep = plan?.core_steps.find(
		(step) => step.step_id === session?.current_step_id,
	);
	const currentHighlightBoxes =
		session && currentStep ? getStepHighlightBoxes(session, [currentStep]) : [];
	const photoWidth = photoSize.width || photoHeight;
	const displayedPhotoHeight = photoSize.height || photoHeight;
	const stepCheerLayout = getStepCheerLayout(
		session && session.photo_width > 0 && session.photo_height > 0
			? currentHighlightBoxes.map((box) =>
					projectHighlightRect(
						box.bbox,
						session.photo_width,
						session.photo_height,
						photoWidth,
						displayedPhotoHeight,
					),
				)
			: [],
		photoWidth,
		displayedPhotoHeight,
		stepCheerHeight,
	);
	const measurePhoto = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
		setPhotoSize((previous) =>
			previous.width === layout.width && previous.height === layout.height
				? previous
				: { width: layout.width, height: layout.height },
		);
	};
	const progressFraction =
		counts && counts.effective > 0 ? guidedProgressCount / counts.effective : 0;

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

	useEffect(() => {
		if (!done) return;
		const poseIndex = nextCompletionMascotPoseIndex();
		setCompletionMascotIndex(poseIndex);
		setCompletionMascotGestureFrame(false);
		const useNativeDriver = Platform.OS !== "web";
		const frameTimer =
			poseIndex === 0
				? setInterval(() => {
						setCompletionMascotGestureFrame((forward) => !forward);
					}, 520)
				: null;
		const animation = Animated.loop(
			Animated.sequence([
				Animated.timing(completionMascotMotion, {
					toValue: 1,
					duration: 520,
					easing: Easing.out(Easing.quad),
					useNativeDriver,
				}),
				Animated.timing(completionMascotMotion, {
					toValue: 0,
					duration: 520,
					easing: Easing.inOut(Easing.quad),
					useNativeDriver,
				}),
			]),
		);
		animation.start();
		return () => {
			animation.stop();
			if (frameTimer) clearInterval(frameTimer);
			completionMascotMotion.setValue(0);
		};
	}, [completionMascotMotion, done, session?.session_id]);

	const openAfterPhoto = () => {
		if (!session) return;
		devLog("guide_closed", { session_id: session.session_id });
		router.replace({
			pathname: "/camera",
			params: { mode: "after", sessionId: session.session_id },
		});
	};

	const skipAfterPhoto = async () => {
		if (!session || busy) return;
		setBusy(true);
		try {
			await updateSession(session.session_id, (current) => ({
				...current,
				after_photo_uri: null,
				after_captured_at: null,
				after_photo_status: "skipped",
				c_stage: "result",
			}));
			devLog("after_photo_skipped", { session_id: session.session_id });
			router.replace({ pathname: "/result", params: { sessionId } });
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	const handleStepAction = async (action: StepAction) => {
		if (!session || busy || !session.current_step_id) return;
		// 응원은 트랙별로 N번째 완료마다 (track1 2번째마다, track2 매번)
		const completedSoFar = Object.values(session.step_states).filter(
			(state) => state === "completed",
		).length;
		const cheerTurn =
			(completedSoFar + 1) % TRACK_RULES[track].cheerEvery === 0;
		const cheerAnimation =
			action === "completed" && session.before_photo_uri && cheerTurn
				? showStepCheer()
				: null;
		setBusy(true);
		try {
			let nextAction: "next_step" | "deferred_remaining" | "finish" =
				"next_step";
			const updated = await updateSession(session.session_id, (current) => {
				const stepId = current.current_step_id;
				if (!stepId) return current;
				const applied = applyStepAction(current, stepId, action);
				nextAction = applied.next;
				return applied.session;
			});
			const step = plan?.core_steps.find(
				(item) => item.step_id === session.current_step_id,
			);
			const stepIndex = plan?.core_steps.findIndex(
				(item) => item.step_id === session.current_step_id,
			);
			devLog(action === "completed" ? "step_completed" : "step_deferred", {
				step_index: stepIndex,
				step_id: session.current_step_id,
				instruction: step?.instruction,
			});
			if (nextAction !== "next_step") {
				const finished = await updateSession(updated.session_id, (current) =>
					finishSession(current, new Date().toISOString()),
				);
				if (cheerAnimation) await cheerAnimation;
				setSession(finished);
				if (finished.finish_type === "completed") devLog("all_steps_completed");
				else
					devLog("session_finished_early", {
						finish_type: finished.finish_type,
					});
			} else {
				if (cheerAnimation) await cheerAnimation;
				setSession(updated);
			}
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	const showStepCheer = () => {
		stepCheerResolve.current?.();
		stepCheerResolve.current = null;
		stepCheerAnimationStarted.current = false;
		stepCheerMotion.stopAnimation();
		stepCheerMotion.setValue(0);
		setStepCheer({
			poseIndex: nextStepCheerPoseIndex(),
			messageIndex: nextStepCheerMessageIndex(cheerMessages.length),
		});
		return new Promise<void>((resolve) => {
			stepCheerResolve.current = resolve;
		});
	};

	const startStepCheerAnimation = () => {
		if (stepCheerAnimationStarted.current) return;
		stepCheerAnimationStarted.current = true;
		const useNativeDriver = Platform.OS !== "web";
		Animated.sequence([
			Animated.timing(stepCheerMotion, {
				toValue: 1,
				duration: 180,
				easing: Easing.out(Easing.quad),
				useNativeDriver,
			}),
			Animated.timing(stepCheerMotion, {
				toValue: 1,
				duration: 420,
				easing: Easing.linear,
				useNativeDriver,
			}),
			Animated.timing(stepCheerMotion, {
				toValue: 2,
				duration: 320,
				easing: Easing.in(Easing.quad),
				useNativeDriver,
			}),
		]).start(({ finished }) => {
			if (!finished) return;
			setStepCheer(null);
			stepCheerResolve.current?.();
			stepCheerResolve.current = null;
		});
	};

	const handleStepCheerImageError = () => {
		if (stepCheerAnimationStarted.current) return;
		stepCheerAnimationStarted.current = true;
		setStepCheer(null);
		stepCheerResolve.current?.();
		stepCheerResolve.current = null;
	};

	const pause = async () => {
		if (!session || busy) return;
		setBusy(true);
		try {
			const updated = await updateSession(session.session_id, (current) =>
				pauseSession(current, new Date().toISOString()),
			);
			setSession(updated);
			setPausedModal(true);
			devLog("paused", {
				step_index: plan?.core_steps.findIndex(
					(step) => step.step_id === updated.current_step_id,
				),
			});
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	const resume = async () => {
		if (!session || busy) return;
		setBusy(true);
		try {
			const updated = await updateSession(session.session_id, (current) =>
				resumeSession(current, new Date().toISOString()),
			);
			setSession(updated);
			setPausedModal(false);
			devLog("resumed", {
				step_index: plan?.core_steps.findIndex(
					(step) => step.step_id === updated.current_step_id,
				),
			});
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	const finishPaused = async () => {
		if (!session || busy) return;
		setBusy(true);
		try {
			const updated = await updateSession(session.session_id, (current) =>
				finishSession(current, new Date().toISOString()),
			);
			setSession(updated);
			setPausedModal(false);
			devLog("session_finished_early", { session_id: updated.session_id });
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	if (loading) return <View style={styles.container} />;
	if (!session || !plan || !counts) {
		return (
			<View style={styles.errorScreen}>
				<Text style={styles.errorText}>{ANALYSIS_COPY.planFailed}</Text>
				<Pressable style={styles.button} onPress={() => router.replace("/")}>
					<Text style={styles.buttonText}>{FLOW_COPY.finishToday}</Text>
				</Pressable>
			</View>
		);
	}

	return (
		<View style={[styles.container, compact && styles.compactContainer]}>
			{!done && session.before_photo_uri ? (
				<View
					style={[styles.photoArea, { height: photoHeight }]}
					onLayout={measurePhoto}
				>
					<Image
						source={{ uri: session.before_photo_uri }}
						style={StyleSheet.absoluteFill}
						resizeMode="cover"
					/>
					{currentStep ? (
						<StepHighlight
							boxes={currentHighlightBoxes}
							photoWidth={session.photo_width}
							photoHeight={session.photo_height}
						/>
					) : null}
					{stepCheer ? (
						<Animated.View
							pointerEvents="none"
							onLayout={({ nativeEvent: { layout } }) =>
								setStepCheerHeight(layout.height)
							}
							style={[
								styles.stepCheerOverlay,
								{
									left: stepCheerLayout.left,
									top: stepCheerLayout.top,
									width: stepCheerLayout.width,
									opacity: stepCheerMotion.interpolate({
										inputRange: [0, 0.25, 1, 2],
										outputRange: [0, 1, 1, 0],
									}),
									transform: [
										{
											scale: stepCheerMotion.interpolate({
												inputRange: [0, 0.25, 1, 2],
												outputRange: [0.7, 1.04, 1, 0.9],
											}),
										},
										{
											translateY: stepCheerMotion.interpolate({
												inputRange: [0, 0.25, 1, 2],
												outputRange: [8, 0, -2, -10],
											}),
										},
									],
								},
							]}
						>
							<Image
								source={STEP_CHEER_POSES[stepCheer.poseIndex]}
								accessible={false}
								resizeMode="contain"
								style={{
									width: stepCheerLayout.mascotSize,
									height: stepCheerLayout.mascotSize,
									alignSelf: stepCheerLayout.mascotAlign,
								}}
								onLoad={startStepCheerAnimation}
								onError={handleStepCheerImageError}
							/>
							<View style={styles.stepCheerMessageBubble}>
								<Text style={styles.stepCheerMessage}>
									{cheerMessages[stepCheer.messageIndex % cheerMessages.length]}
								</Text>
							</View>
						</Animated.View>
					) : null}
					<View style={styles.photoControls}>
						<View style={styles.progressArea}>
							<Text style={styles.progressText}>
								{FLOW_COPY.stepCount(guidedProgressCount, counts.effective)}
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
						<Pressable
							style={styles.pauseButton}
							onPress={() => void pause()}
							accessibilityRole="button"
							accessibilityLabel={FLOW_COPY.pauseTitle}
						>
							<View style={styles.pauseMark}>
								<View style={styles.pauseBar} />
								<View style={styles.pauseBar} />
							</View>
						</Pressable>
					</View>
				</View>
			) : (
				<View
					style={[
						styles.completionProgress,
						compact && styles.compactCompletionProgress,
					]}
				>
					<Text style={styles.completionProgressText}>
						{counts.effective === 0
							? FLOW_COPY.noApplicableMissions
							: GUIDE_COPY.finishedStepCount(
									counts.completed,
									counts.effective,
								)}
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
			)}
			{done ? (
				<ScrollView
					style={styles.doneScroll}
					contentContainerStyle={styles.doneContent}
				>
					<Animated.Image
						source={
							completionMascotGestureFrame
								? COMPLETION_MASCOT_POSES[completionMascotIndex].gesture
								: COMPLETION_MASCOT_POSES[completionMascotIndex].still
						}
						accessible
						accessibilityLabel="응원하는 쓱싹 마스코트"
						resizeMode="contain"
						style={[
							styles.completionMascot,
							compact && styles.compactCompletionMascot,
							{
								transform: [
									{
										translateY: completionMascotMotion.interpolate({
											inputRange: [0, 1],
											outputRange: [0, -6],
										}),
									},
									{
										scale: completionMascotMotion.interpolate({
											inputRange: [0, 1],
											outputRange: [0.98, 1.03],
										}),
									},
								],
							},
						]}
					/>
					<Text
						variant="encouragement"
						style={[
							styles.completionMessage,
							compact && styles.compactCompletionMessage,
						]}
						numberOfLines={4}
						adjustsFontSizeToFit
						minimumFontScale={0.55}
					>
						{completionMessage}
					</Text>
					<Text style={styles.completionConfetti}>✦ ✿ ✦</Text>
					{plan.optional_tasks.length > 0 ? (
						<View style={styles.tips}>
							<Text
								lineBreakStrategyIOS="hangul-word"
								textBreakStrategy="highQuality"
								style={[
									styles.tipsTitle,
									Platform.OS === "web"
										? KEEP_KOREAN_WORDS_TOGETHER
										: undefined,
								]}
							>
								{ANALYSIS_COPY.tipsTitle}
							</Text>
							{plan.optional_tasks.map((task) => (
								<Text
									key={task.kind}
									lineBreakStrategyIOS="hangul-word"
									textBreakStrategy="highQuality"
									style={[
										styles.tip,
										Platform.OS === "web"
											? KEEP_KOREAN_WORDS_TOGETHER
											: undefined,
									]}
								>
									· {OPTIONAL_TASK_COPY[task.kind]}
								</Text>
							))}
						</View>
					) : null}
					{plan.extra_steps && plan.extra_steps.length > 0 ? (
						// track2에서 고르지 않은 미션. 해도 되고 안 해도 된다 (완료율에 넣지 않음)
						<View style={styles.tips}>
							<Text
								lineBreakStrategyIOS="hangul-word"
								textBreakStrategy="highQuality"
								style={[
									styles.tipsTitle,
									Platform.OS === "web"
										? KEEP_KOREAN_WORDS_TOGETHER
										: undefined,
								]}
							>
								{GUIDE_COPY.extraStepsTitle}
							</Text>
							<Text
								lineBreakStrategyIOS="hangul-word"
								textBreakStrategy="highQuality"
								style={[
									styles.tip,
									Platform.OS === "web"
										? KEEP_KOREAN_WORDS_TOGETHER
										: undefined,
								]}
							>
								{plan.extra_steps.map((step) => step.title).join(" · ")}
							</Text>
						</View>
					) : null}
				</ScrollView>
			) : currentStep ? (
				<View style={styles.stepCard}>
					<ScrollView
						style={styles.stepCardScroll}
						contentContainerStyle={[
							styles.stepCardContent,
							compact && styles.compactStepCard,
						]}
					>
						<View style={styles.stepRibbon}>
							<Text style={styles.stepRibbonText}>🧹 오늘의 미션</Text>
						</View>
						<Text
							lineBreakStrategyIOS="hangul-word"
							textBreakStrategy="highQuality"
							style={[
								styles.stepTitle,
								compact && styles.compactStepTitle,
								Platform.OS === "web" ? KEEP_KOREAN_WORDS_TOGETHER : undefined,
							]}
						>
							{currentStep.title}
						</Text>
						<View style={styles.motivationPrompt}>
							{MOTIVATION_GUIDE_PROMPT[motivationLevel]
								.split("\n")
								.map((sentence, index) => (
									<Text
										key={`${motivationLevel}-${index}`}
										numberOfLines={1}
										adjustsFontSizeToFit
										minimumFontScale={0.8}
										lineBreakStrategyIOS="hangul-word"
										textBreakStrategy="highQuality"
										style={[
											styles.motivationPromptText,
											Platform.OS === "web"
												? KEEP_KOREAN_WORDS_TOGETHER
												: undefined,
										]}
									>
										{sentence}
									</Text>
								))}
						</View>
						{currentStep.items.length === 1 ? (
							// 물체 하나 = 미션 하나: 제목이 물체 이름이라 할 일만 보여준다
							<Text
								lineBreakStrategyIOS="hangul-word"
								textBreakStrategy="highQuality"
								style={[
									styles.stepInstruction,
									Platform.OS === "web"
										? KEEP_KOREAN_WORDS_TOGETHER
										: undefined,
								]}
							>
								{withoutPeriods(currentStep.instruction)}
							</Text>
						) : (
							// 합친 미션(쓰레기·설거지·heavy): 할 일은 한 번만, 아래에는 물체 이름만 (같은 이름은 한 번)
							<>
								<Text
									lineBreakStrategyIOS="hangul-word"
									textBreakStrategy="highQuality"
									style={[
										styles.stepInstruction,
										Platform.OS === "web"
											? KEEP_KOREAN_WORDS_TOGETHER
											: undefined,
									]}
								>
									{withoutPeriods(currentStep.instruction)}
								</Text>
								<View>
									{currentStep.items
										.filter(
											(item, index, items) =>
												items.findIndex((other) => other.name === item.name) ===
												index,
										)
										.map((item) => (
											<View key={item.target_id} style={styles.item}>
												<Text
													lineBreakStrategyIOS="hangul-word"
													textBreakStrategy="highQuality"
													style={[
														styles.itemName,
														Platform.OS === "web"
															? KEEP_KOREAN_WORDS_TOGETHER
															: undefined,
													]}
												>
													{item.name}
												</Text>
											</View>
										))}
								</View>
							</>
						)}
						{currentStep.hint ? (
							// 보조 안내 (예: track2 쓰레기 탈출구 문구)
							<Text
								lineBreakStrategyIOS="hangul-word"
								textBreakStrategy="highQuality"
								style={[
									styles.stepHint,
									Platform.OS === "web"
										? KEEP_KOREAN_WORDS_TOGETHER
										: undefined,
								]}
							>
								{currentStep.hint}
							</Text>
						) : null}
					</ScrollView>
				</View>
			) : (
				<View style={[styles.stepCard, styles.stepCardContent]}>
					<Text style={styles.stepTitle}>{ANALYSIS_COPY.planFailed}</Text>
				</View>
			)}
			{done ? (
				<View style={styles.doneActions}>
					<Pressable
						style={[
							styles.button,
							styles.raisedButton,
							busy && styles.disabled,
						]}
						onPress={openAfterPhoto}
						disabled={busy}
					>
						<Text style={styles.buttonText}>
							{PHOTO_FLOW_COPY.afterCaptureTitle}
						</Text>
					</Pressable>
					<Pressable
						style={[
							styles.skipButton,
							styles.skipAfterPhotoButton,
							busy && styles.disabled,
						]}
						onPress={() => void skipAfterPhoto()}
						disabled={busy}
					>
						<Text style={styles.skipButtonText}>
							{PHOTO_FLOW_COPY.afterPhotoSkipButton}
						</Text>
					</Pressable>
				</View>
			) : (
				<View style={styles.actions}>
					<Pressable
						style={[styles.button, busy && styles.disabled]}
						onPress={() => void handleStepAction("completed")}
						disabled={busy}
					>
						<Text style={styles.buttonText}>{FLOW_COPY.doneButton}</Text>
					</Pressable>
					<Pressable
						style={[styles.skipButton, busy && styles.disabled]}
						onPress={() => void handleStepAction("deferred")}
						disabled={busy}
					>
						<Text style={styles.skipButtonText}>{FLOW_COPY.skipStep}</Text>
					</Pressable>
				</View>
			)}
			<AppModal
				transparent
				visible={pausedModal}
				animationType="fade"
				onRequestClose={() => setPausedModal(false)}
			>
				<View style={styles.modalBackdrop}>
					<View style={styles.pauseModal}>
						<Text style={styles.modalTitle}>{FLOW_COPY.pauseTitle}</Text>
						<Text style={styles.modalDescription}>
							{FLOW_COPY.pauseDescription}
						</Text>
						<Pressable
							style={styles.modalPrimary}
							onPress={() => void resume()}
						>
							<Text style={styles.modalPrimaryText}>
								{FLOW_COPY.continueCleaning}
							</Text>
						</Pressable>
						<Pressable
							style={styles.modalSecondary}
							onPress={() => void finishPaused()}
						>
							<Text style={styles.modalSecondaryText}>
								{FLOW_COPY.finishCleaningHere}
							</Text>
						</Pressable>
					</View>
				</View>
			</AppModal>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "flex-start",
		backgroundColor: "#FFF9F0",
		paddingHorizontal: 20,
		paddingTop: 48,
		paddingBottom: 24,
	},
	compactContainer: { paddingTop: 36, paddingBottom: 16 },
	doneActions: { width: "100%" },
	errorScreen: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
		gap: 16,
		backgroundColor: "#FFF9F0",
	},
	errorText: { color: "#117354", fontSize: 15, textAlign: "center" },
	photoArea: {
		width: "100%",
		flexShrink: 0,
		marginTop: 56,
		marginBottom: 14,
		zIndex: 1,
	},
	photoControls: {
		position: "absolute",
		top: -56,
		left: 10,
		right: 10,
		zIndex: 2,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
	},
	stepCheerOverlay: {
		position: "absolute",
		zIndex: 1,
		alignItems: "center",
	},
	stepCheerMessageBubble: {
		marginTop: 2,
		maxWidth: "100%",
		paddingHorizontal: 10,
		paddingVertical: 0,
		borderRadius: 999,
		backgroundColor: "rgba(255,255,255,0.94)",
	},
	stepCheerMessage: {
		color: "#117354",
		fontSize: 16,
		fontWeight: "700",
		textAlign: "center",
	},
	progressArea: {
		flex: 1,
		minWidth: 0,
		padding: 12,
		borderRadius: 16,
		backgroundColor: "rgba(255,255,255,0.92)",
		alignItems: "center",
	},
	progressText: {
		fontSize: 12,
		color: "#117354",
		fontWeight: "600",
		marginBottom: 5,
	},
	progressTrack: {
		height: 5,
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
		width: 44,
		height: 44,
		borderRadius: 22,
		borderWidth: 1,
		borderColor: "#D6E7DC",
		backgroundColor: "rgba(255,255,255,0.96)",
		alignItems: "center",
		justifyContent: "center",
	},
	pauseMark: { flexDirection: "row", alignItems: "center", gap: 3 },
	pauseBar: { width: 4, height: 14, flexShrink: 0, backgroundColor: "#117354" },
	stepCard: {
		width: "100%",
		flex: 1,
		minHeight: 0,
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#F2F8E8",
		marginBottom: 10,
		overflow: "hidden",
	},
	stepCardScroll: { flex: 1, minHeight: 0 },
	stepCardContent: { padding: 20 },
	compactStepCard: { padding: 16 },
	stepRibbon: {
		alignSelf: "flex-start",
		paddingHorizontal: 13,
		paddingVertical: 7,
		borderRadius: 999,
		backgroundColor: "#FFF0C9",
		marginBottom: 14,
	},
	stepRibbonText: { color: "#8C6B2E", fontSize: 13, fontWeight: "700" },
	stepTitle: {
		fontSize: 22,
		lineHeight: 30,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 12,
	},
	motivationPrompt: {
		backgroundColor: "#FFF5DF",
		borderRadius: 17,
		paddingHorizontal: 14,
		paddingVertical: 11,
		marginBottom: 14,
	},
	motivationPromptText: {
		color: "#82683B",
		fontSize: 14,
		lineHeight: 21,
		fontWeight: "600",
		textAlign: "left",
	},
	compactStepTitle: { fontSize: 20, lineHeight: 26, marginBottom: 8 },
	stepInstruction: {
		color: "#44574B",
		fontSize: 16,
		lineHeight: 25,
		backgroundColor: "#FFFFFF",
		borderRadius: 18,
		paddingHorizontal: 15,
		paddingVertical: 13,
	},
	stepHint: {
		color: "#44574B",
		fontSize: 13,
		lineHeight: 20,
		marginTop: 8,
		paddingHorizontal: 4,
	},
	item: {
		paddingVertical: 8,
		borderBottomWidth: 1,
		borderBottomColor: "#D7E5DA",
	},
	itemName: { color: "#117354", fontSize: 15, fontWeight: "700" },
	completionMascot: { width: 200, height: 240, marginBottom: 6 },
	compactCompletionMascot: { width: 145, height: 174 },
	completionConfetti: { color: "#E9A848", fontSize: 22, marginTop: 4 },
	doneScroll: { flex: 1, width: "100%", minHeight: 0 },
	doneContent: {
		flexGrow: 1,
		width: "100%",
		justifyContent: "center",
		alignItems: "center",
	},
	completionProgress: {
		width: "100%",
		padding: 14,
		borderRadius: 18,
		backgroundColor: "#FFF0D6",
		alignItems: "center",
		marginBottom: 12,
	},
	compactCompletionProgress: { padding: 10, marginBottom: 8 },
	completionProgressText: {
		fontSize: 15,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 8,
	},
	completionMessage: {
		maxWidth: 330,
		fontSize: 23,
		lineHeight: 35,
		color: "#117354",
		textAlign: "center",
	},
	pauseMessage: {
		fontSize: 22,
		lineHeight: 34,
		fontWeight: "700",
		color: "#117354",
		textAlign: "center",
	},
	compactCompletionMessage: { fontSize: 20, lineHeight: 30 },
	tips: {
		width: "100%",
		marginTop: 22,
		padding: 16,
		borderRadius: 18,
		backgroundColor: "#F2F8E8",
	},
	tipsTitle: {
		color: "#117354",
		fontSize: 15,
		fontWeight: "700",
		marginBottom: 8,
	},
	tip: { color: "#44574B", fontSize: 14, lineHeight: 22, marginTop: 3 },
	actions: { width: "100%", marginTop: 8 },
	button: {
		width: "100%",
		alignItems: "center",
		backgroundColor: "#55A96D",
		paddingVertical: 15,
		paddingHorizontal: 20,
		borderRadius: 24,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
		marginTop: 10,
	},
	raisedButton: { marginBottom: 8 },
	buttonText: {
		color: "#FFFFFF",
		fontSize: 16,
		fontWeight: "600",
		textAlign: "center",
	},
	skipButton: {
		width: "100%",
		alignItems: "center",
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#D8E5CE",
		borderBottomWidth: 4,
		borderBottomColor: "#C7DACB",
		paddingVertical: 13,
		paddingHorizontal: 20,
		borderRadius: 22,
		marginTop: 8,
	},
	skipAfterPhotoButton: { marginTop: 0 },
	skipButtonText: { color: "#56805E", fontSize: 15, fontWeight: "600" },
	disabled: { opacity: 0.6 },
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
		backgroundColor: "#FFF9F0",
	},
	modalTitle: { color: "#117354", fontSize: 20, fontWeight: "700" },
	modalDescription: {
		color: "#697D70",
		fontSize: 14,
		marginTop: 10,
		marginBottom: 16,
		textAlign: "center",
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
		backgroundColor: "#FFFFFF",
		borderRadius: 14,
		borderWidth: 1,
		borderColor: "#117354",
		paddingVertical: 13,
		marginTop: 10,
	},
	modalSecondaryText: { color: "#117354", fontSize: 15, fontWeight: "600" },
});
