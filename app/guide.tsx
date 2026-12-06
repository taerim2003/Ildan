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
	View,
} from "react-native";
import { AppModal } from "../components/AppModal";
import { useAppViewport } from "../components/AppViewport";
import { StepHighlight } from "../components/StepHighlight";
import { AppText as Text } from "../components/Typography";
import { getNickname } from "../lib/db/nickname";
import { getRecord, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { getCompletionMessage } from "../lib/plan/completionCopy";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import {
	getAdditionalCleaningAvailability,
	getAdditionalCleaningState,
	prepareAdditionalCleaningRequest,
} from "../lib/session/additionalCleaning";
import {
	addExtraStep,
	applyStepAction,
	closeCompletedSession,
	countSteps,
	finishSession,
	pauseSession,
	resumeSession,
	resumeUnfinishedSession,
	type StepAction,
} from "../lib/session/progress";
import { MASCOT_SOURCES } from "../lib/ui/mascot";
import { getStepHighlightBoxes } from "../lib/ui/sessionHighlights";
import {
	getStepCheerLayout,
	projectHighlightRect,
} from "../lib/ui/stepHighlightGeometry";
import { useMascotImageReady } from "../lib/ui/useMascotImageReady";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function withoutPeriods(value: string): string {
	return value.replace(/\./g, "");
}

const COMPLETION_MASCOT_POSES = [
	MASCOT_SOURCES.thumbs,
	MASCOT_SOURCES.wave,
	MASCOT_SOURCES.cheer,
] as const;

const STEP_CHEER_POSES = [
	MASCOT_SOURCES.sweep,
	MASCOT_SOURCES.cheer,
	MASCOT_SOURCES.wave,
	MASCOT_SOURCES.thumbs,
	MASCOT_SOURCES.box,
	MASCOT_SOURCES.star,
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

export default function Guide() {
	const params = useLocalSearchParams<{
		sessionId?: string | string[];
		pausedFinish?: string | string[];
	}>();
	const sessionId = param(params.sessionId);
	const { width: windowWidth, height: windowHeight } = useAppViewport();
	const compact = windowHeight < 700;
	const [session, setSession] = useState<CleanSession | null>(null);
	const photoHeight = Math.max(1, Math.min(windowWidth, 390) - 40);
	const [photoSize, setPhotoSize] = useState({ width: 0, height: 0 });
	const [stepCheerHeight, setStepCheerHeight] = useState(180);
	const [nickname, setNickname] = useState("");
	const [loading, setLoading] = useState(true);
	const [pausedModal, setPausedModal] = useState(false);
	const [busy, setBusy] = useState(false);
	const [completionError, setCompletionError] = useState("");
	const completionActionBusy = useRef(false);
	const [completionMascot, setCompletionMascot] = useState<{
		scope: string;
		index: number;
	} | null>(null);
	const progress = useRef(new Animated.Value(0)).current;
	const completionMascotMotion = useRef(new Animated.Value(0)).current;
	const stepCheerMotion = useRef(new Animated.Value(0)).current;
	const [stepCheer, setStepCheer] = useState<{
		poseIndex: number;
		messageIndex: number;
	} | null>(null);
	const [stoppedFromPause, setStoppedFromPause] = useState(false);
	const suppressCleaningSuggestions =
		stoppedFromPause || param(params.pausedFinish) === "1";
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
		setLoading(true);
		setSession(null);
		setStoppedFromPause(false);
		getRecord(sessionId)
			.then((record) => {
				if (
					active &&
					record?.analysis_status === "ok" &&
					record.session_id === sessionId
				) {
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
	// 진행률은 완료한 미션만 센다 (건너뛴 미션은 넣지 않는다)
	const guidedProgressCount = counts
		? Math.min(counts.completed, counts.effective)
		: 0;
	const done = session?.state === "finished";
	const completionScope =
		done && session?.session_id === sessionId
			? `${sessionId}:${session.finished_at ?? "legacy"}`
			: "";
	const completionMascotIndex =
		completionMascot?.scope === completionScope ? completionMascot.index : null;
	const completionImageKey = `${completionScope}:${completionMascotIndex ?? "pending"}`;
	const completionImage = useMascotImageReady(
		completionImageKey,
		Boolean(completionScope) && completionMascotIndex !== null,
	);
	const contentReady = !done || completionImage.ready;
	// 하나도 완료하지 않고 끝난 날: 화면 하나로 마무리하고 기록을 남기지 않는다
	const nothingDone = done && (counts?.completed ?? 0) === 0;
	const { hasRemainingTasks } = getAdditionalCleaningAvailability();
	const completionState = session
		? getAdditionalCleaningState(session, hasRemainingTasks)
		: null;
	const isGoalComplete = completionState?.isGoalComplete ?? false;
	const remainingSteps = completionState?.remainingSteps ?? 0;
	const canSuggestAdditionalCleaning =
		!suppressCleaningSuggestions &&
		(completionState?.canSuggestAdditionalCleaning ?? false);
	// 정해진 미션을 다 끝냈고 고르지 않은 미션(extra_steps, track2에만 있음)이 남았으면 하나 더 제안한다
	const hasExtraStep =
		!suppressCleaningSuggestions &&
		isGoalComplete &&
		(plan?.extra_steps?.length ?? 0) > 0;
	const availableAdditionalSteps =
		completionState?.availableAdditionalSteps ?? 0;
	const completionMessage = session
		? nothingDone
			? getCompletionMessage(nickname, 0, session.session_id, "afterPhoto")
			: isGoalComplete
				? GUIDE_COPY.fullCompletionTitle
				: GUIDE_COPY.partialCompletionTitle(counts?.completed ?? 0)
		: "";
	const currentStep = plan?.core_steps.find(
		(step) => step.step_id === session?.current_step_id,
	);
	// 지금 미션이 대상 제외를 뺀 미션 중 몇 번째인지 (단계 표시 글자용, 1부터)
	const currentStepNumber = Math.max(
		1,
		(plan?.core_steps ?? [])
			.filter((step) => session?.step_states[step.step_id] !== "excluded")
			.findIndex((step) => step.step_id === session?.current_step_id) + 1,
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
		setCompletionMascot(
			completionScope
				? { scope: completionScope, index: nextCompletionMascotPoseIndex() }
				: null,
		);
	}, [completionScope]);

	useEffect(() => {
		if (!completionImage.visible) return;
		const useNativeDriver = Platform.OS !== "web";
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
			completionMascotMotion.setValue(0);
		};
	}, [completionMascotMotion, completionImage.visible]);

	const finishToday = async (destination: "home" | "record" = "home") => {
		if (!session || busy || completionActionBusy.current || !counts?.completed)
			return;
		completionActionBusy.current = true;
		setBusy(true);
		setCompletionError("");
		try {
			const updated = await updateSession(session.session_id, (current) =>
				closeCompletedSession(current, new Date().toISOString()),
			);
			if (updated.state !== "finished" || !updated.result_saved_at) return;
			devLog("result_saved", {
				session_id: updated.session_id,
				without_photo: !updated.after_photo_uri,
			});
			router.replace(
				destination === "record"
					? {
							pathname: "/record",
							params: { sessionId: updated.session_id, source: "completion" },
						}
					: { pathname: "/", params: { skipIntro: "1" } },
			);
		} catch (error) {
			console.error(error);
			setCompletionError(FLOW_COPY.saveFailed);
		} finally {
			completionActionBusy.current = false;
			setBusy(false);
		}
	};

	const continueRemainingSteps = async () => {
		if (
			!session ||
			busy ||
			completionActionBusy.current ||
			nothingDone ||
			remainingSteps === 0
		)
			return;
		completionActionBusy.current = true;
		setBusy(true);
		setCompletionError("");
		try {
			const updated = await updateSession(session.session_id, (current) =>
				resumeUnfinishedSession(current, new Date().toISOString()),
			);
			setSession(updated);
			if (updated.state === "in_progress") {
				setStoppedFromPause(false);
				router.setParams({ pausedFinish: undefined });
				devLog("remaining_steps_resumed", {
					session_id: updated.session_id,
					remaining_steps: remainingSteps,
				});
			}
		} catch (error) {
			console.error(error);
			setCompletionError(GUIDE_COPY.resumeFailed);
		} finally {
			completionActionBusy.current = false;
			setBusy(false);
		}
	};

	const addOneMoreStep = async () => {
		if (!session || busy || completionActionBusy.current || !hasExtraStep)
			return;
		completionActionBusy.current = true;
		setBusy(true);
		setCompletionError("");
		try {
			const updated = await updateSession(session.session_id, (current) =>
				addExtraStep(current, new Date().toISOString()),
			);
			setSession(updated);
			devLog("extra_step_added", { step_id: updated.current_step_id });
		} catch (error) {
			console.error(error);
			setCompletionError(GUIDE_COPY.resumeFailed);
		} finally {
			completionActionBusy.current = false;
			setBusy(false);
		}
	};

	const requestAdditionalCleaning = () => {
		if (
			!session ||
			busy ||
			completionActionBusy.current ||
			!canSuggestAdditionalCleaning
		)
			return;
		const request = prepareAdditionalCleaningRequest(
			session,
			hasRemainingTasks,
		);
		if (!request) return;
		// TODO(additional-cleaning-api): 별도 지시 생성 API가 확정되면 request를 전송한다.
		// 최초 사진·완료 지시·후보·총 수행 수로 새 지시를 받아 ID/중복/잔여 예산을 검증한 뒤 적용해야 한다.
		// 기존 /analyze 재호출, addExtraStep 또는 기존 지시 반복으로 대체하지 않는다.
		// 추가 묶음의 목표 경계/누적 수행 수 복구도 저장 계약 합의 후 연결한다.
		setCompletionError(GUIDE_COPY.additionalCleaningNotReady);
	};

	const finishWithoutRecord = async () => {
		if (!session || busy || !nothingDone) return;
		setBusy(true);
		try {
			await updateSession(session.session_id, (current) => ({
				...current,
				c_stage: "closed",
				result_saved_at: null,
			}));
			devLog("result_not_saved", { session_id: session.session_id });
			router.replace({ pathname: "/", params: { skipIntro: "1" } });
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	const handleStepAction = async (action: StepAction) => {
		if (!session || busy || !session.current_step_id) return;
		// 응원은 트랙별로 N번째 완료마다 (track1 2번째마다, track2 매번)
		const cheerAnimation =
			action === "completed" && session.before_photo_uri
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
			setStoppedFromPause(true);
			router.setParams({ pausedFinish: "1" });
			setSession(updated);
			setPausedModal(false);
			devLog("session_finished_early", { session_id: updated.session_id });
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
	};

	if (loading || (session && session.session_id !== sessionId))
		return <View style={styles.container} />;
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
		<View
			style={[
				styles.container,
				compact && styles.compactContainer,
				!contentReady && styles.awaitingMascot,
			]}
			pointerEvents={contentReady ? "auto" : "none"}
			accessibilityElementsHidden={!contentReady}
			importantForAccessibility={contentReady ? "auto" : "no-hide-descendants"}
		>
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
							areaWidth={photoWidth}
							areaHeight={displayedPhotoHeight}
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
								resizeMethod="scale"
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
							{/* 글자는 지금 몇 번째 미션인지(예: 1/1단계), 막대는 완료한 만큼 */}
							<Text style={styles.progressText}>
								{FLOW_COPY.stepCount(currentStepNumber, counts.effective)}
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
			) : nothingDone ? null : (
				<View
					style={[
						styles.completionProgress,
						compact && styles.compactCompletionProgress,
					]}
				>
					<View style={styles.goalProgressHeading}>
						{isGoalComplete ? (
							<View style={styles.goalCompleteMark} accessible={false}>
								<Text style={styles.goalCompleteMarkText}>✓</Text>
							</View>
						) : null}
						<Text style={styles.completionProgressText}>
							{GUIDE_COPY.goalProgress(counts.completed, counts.effective)}
						</Text>
					</View>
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
					<View style={styles.completionHero}>
						{completionMascotIndex !== null ? (
							<Animated.Image
								key={completionImageKey}
								source={COMPLETION_MASCOT_POSES[completionMascotIndex]}
								accessible={completionImage.visible}
								accessibilityLabel="응원하는 쓱싹 마스코트"
								resizeMode="contain"
								resizeMethod="scale"
								fadeDuration={0}
								onLoad={completionImage.onLoad}
								onError={completionImage.onError}
								style={[
									styles.completionMascot,
									compact && styles.compactCompletionMascot,
									{
										opacity: completionImage.visible ? 1 : 0,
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
						) : null}
						<Text
							variant="encouragement"
							style={[
								styles.completionMessage,
								compact && styles.compactCompletionMessage,
							]}
						>
							{completionMessage}
						</Text>
						{!nothingDone ? (
							<View style={styles.completionDescription}>
								{(isGoalComplete
									? [GUIDE_COPY.fullCompletionDescription]
									: GUIDE_COPY.partialCompletionDescription
								).map((line) => (
									<Text key={line} style={styles.completionDescriptionText}>
										{line}
									</Text>
								))}
							</View>
						) : null}
						{nothingDone ? (
							<View style={styles.zeroCompletionBadge}>
								<Text style={styles.zeroCompletionBadgeText}>
									{GUIDE_COPY.zeroCompletionThanks}
								</Text>
							</View>
						) : (
							<Text style={styles.completionConfetti}>✦ ✿ ✦</Text>
						)}
					</View>
					{!nothingDone ? (
						<View style={styles.doneActions}>
							{hasExtraStep ? (
								<Pressable
									style={[
										styles.skipButton,
										styles.fullCompletionAction,
										busy && styles.disabled,
									]}
									onPress={() => void addOneMoreStep()}
									disabled={busy || !contentReady}
									accessibilityRole="button"
								>
									<Text style={styles.resumeRemainingText}>
										{GUIDE_COPY.oneMoreStep}
									</Text>
								</Pressable>
							) : null}
							<Pressable
								style={[
									styles.button,
									isGoalComplete && styles.fullCompletionAction,
									busy && styles.disabled,
								]}
								onPress={() => void finishToday()}
								disabled={busy || !contentReady}
								accessibilityRole="button"
							>
								<Text
									style={[
										styles.buttonText,
										isGoalComplete && styles.fullCompletionActionText,
									]}
								>
									{GUIDE_COPY.completionHome}
								</Text>
							</Pressable>
							{isGoalComplete ? (
								<Pressable
									style={[
										styles.button,
										styles.fullCompletionAction,
										styles.todayRecordButton,
										busy && styles.disabled,
									]}
									onPress={() => void finishToday("record")}
									disabled={busy || !contentReady}
									accessibilityRole="button"
								>
									<Text
										style={[
											styles.buttonText,
											styles.fullCompletionActionText,
											styles.todayRecordButtonText,
										]}
									>
										{GUIDE_COPY.todayRecord}
									</Text>
								</Pressable>
							) : null}
							{remainingSteps > 0 ? (
								<Pressable
									style={[
										styles.skipButton,
										styles.resumeRemainingButton,
										busy && styles.disabled,
									]}
									onPress={() => void continueRemainingSteps()}
									disabled={busy || !contentReady}
									accessibilityRole="button"
								>
									<Text style={styles.resumeRemainingText}>
										{GUIDE_COPY.resumeRemainingSteps(remainingSteps)}
									</Text>
								</Pressable>
							) : null}
							{canSuggestAdditionalCleaning ? (
								<View style={styles.additionalCleaningCard}>
									<Text style={styles.additionalCleaningTitle}>
										{GUIDE_COPY.additionalCleaningTitle}
									</Text>
									<Text style={styles.additionalCleaningDescription}>
										{GUIDE_COPY.additionalCleaningDescription}
									</Text>
									<Pressable
										style={[
											styles.additionalCleaningButton,
											busy && styles.disabled,
										]}
										onPress={requestAdditionalCleaning}
										disabled={busy || !contentReady}
										accessibilityRole="button"
									>
										<Text style={styles.additionalCleaningButtonText}>
											{GUIDE_COPY.additionalCleaningButton(
												availableAdditionalSteps,
											)}
										</Text>
									</Pressable>
								</View>
							) : null}
							{!isGoalComplete ? (
								<Pressable
									style={[styles.recordLinkButton, busy && styles.disabled]}
									onPress={() => void finishToday("record")}
									disabled={busy || !contentReady}
									accessibilityRole="button"
								>
									<Text style={styles.recordLinkText}>
										{GUIDE_COPY.todayRecord}
									</Text>
								</Pressable>
							) : null}
							{completionError ? (
								<Text style={styles.completionError} accessibilityRole="alert">
									{completionError}
								</Text>
							) : null}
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
							style={[styles.stepTitle, compact && styles.compactStepTitle]}
						>
							{currentStep.title}
						</Text>
						<Text style={styles.stepInstruction}>
							{withoutPeriods(currentStep.instruction)}
						</Text>
						{currentStep.hint ? (
							// 보조 안내 (예: track2 쓰레기 탈출구 문구)
							<Text style={[styles.stepHint]}>{currentStep.hint}</Text>
						) : null}
					</ScrollView>
				</View>
			) : (
				<View style={[styles.stepCard, styles.stepCardContent]}>
					<Text style={styles.stepTitle}>{ANALYSIS_COPY.planFailed}</Text>
				</View>
			)}
			{done && nothingDone ? (
				<View style={styles.doneActions}>
					<Pressable
						style={[styles.button, busy && styles.disabled]}
						onPress={() => void finishWithoutRecord()}
						disabled={busy || !contentReady}
					>
						<Text style={styles.buttonText}>{FLOW_COPY.recordReturnHome}</Text>
					</Pressable>
				</View>
			) : !done ? (
				// 세로 공간을 아끼려고 두 버튼을 양옆에 둔다 (왼쪽 넘어가기, 오른쪽 완료)
				<View style={styles.actions}>
					<Pressable
						style={[
							styles.skipButton,
							styles.rowButton,
							busy && styles.disabled,
						]}
						onPress={() => void handleStepAction("deferred")}
						disabled={busy || !contentReady}
					>
						<Text style={styles.skipButtonText}>{FLOW_COPY.skipStep}</Text>
					</Pressable>
					<Pressable
						style={[styles.button, styles.rowButton, busy && styles.disabled]}
						onPress={() => void handleStepAction("completed")}
						disabled={busy || !contentReady}
					>
						<Text style={styles.buttonText}>{FLOW_COPY.doneButton}</Text>
					</Pressable>
				</View>
			) : null}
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
	awaitingMascot: { opacity: 0 },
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
	stepCardScroll: { flex: 1, minHeight: 0, width: "100%" },
	stepCardContent: { alignSelf: "stretch", flexGrow: 1, padding: 20 },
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
	completionMascot: { width: 180, height: 215, marginBottom: 6 },
	compactCompletionMascot: { width: 145, height: 174 },
	completionConfetti: { color: "#E9A848", fontSize: 22, marginTop: 4 },
	doneScroll: { flex: 1, width: "100%", minHeight: 0 },
	doneContent: {
		flexGrow: 1,
		width: "100%",
		paddingBottom: 8,
	},
	completionHero: {
		flexGrow: 1,
		width: "100%",
		justifyContent: "center",
		alignItems: "center",
		paddingVertical: 12,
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
		flexShrink: 1,
		fontSize: 15,
		fontWeight: "700",
		color: "#117354",
		textAlign: "center",
	},
	goalProgressHeading: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		marginBottom: 8,
		maxWidth: "100%",
	},
	goalCompleteMark: {
		width: 24,
		height: 24,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#55A96D",
	},
	goalCompleteMarkText: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
	completionMessage: {
		maxWidth: 330,
		fontSize: 23,
		lineHeight: 35,
		color: "#117354",
		textAlign: "center",
	},
	completionDescription: {
		alignItems: "center",
		marginTop: 12,
		marginBottom: 10,
	},
	completionDescriptionText: {
		color: "#718078",
		fontSize: 15,
		lineHeight: 25,
		textAlign: "center",
	},
	zeroCompletionBadge: {
		maxWidth: "100%",
		marginTop: 16,
		paddingHorizontal: 20,
		paddingVertical: 12,
		borderRadius: 999,
		backgroundColor: "#FFF0D6",
	},
	zeroCompletionBadgeText: {
		color: "#8C6B2E",
		fontSize: 14,
		lineHeight: 22,
		fontWeight: "600",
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
	additionalCleaningCard: {
		width: "100%",
		marginTop: 22,
		padding: 16,
		borderRadius: 24,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#F2F8E8",
	},
	additionalCleaningTitle: {
		color: "#117354",
		fontSize: 17,
		lineHeight: 26,
		fontWeight: "700",
	},
	additionalCleaningDescription: {
		color: "#697D70",
		fontSize: 13,
		lineHeight: 22,
		marginTop: 8,
		marginBottom: 14,
	},
	additionalCleaningButton: {
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: 24,
		borderWidth: 1,
		borderColor: "#117354",
		backgroundColor: "#FFFFFF",
		alignItems: "center",
	},
	additionalCleaningButtonText: {
		color: "#117354",
		fontSize: 15,
		fontWeight: "600",
		textAlign: "center",
	},
	resumeRemainingButton: {
		backgroundColor: "#FFF5DC",
		borderColor: "#F0DFB6",
		borderBottomColor: "#F0DFB6",
	},
	resumeRemainingText: {
		color: "#117354",
		fontSize: 16,
		fontWeight: "600",
		textAlign: "center",
	},
	recordLinkButton: {
		justifyContent: "center",
		alignItems: "center",
		paddingVertical: 16,
		marginTop: 12,
		minHeight: 48,
	},
	recordLinkText: {
		flexShrink: 1,
		color: "#718078",
		fontSize: 13,
		lineHeight: 22,
		textDecorationLine: "underline",
		textAlign: "center",
	},
	completionError: {
		color: "#B54738",
		fontSize: 13,
		lineHeight: 21,
		textAlign: "center",
		marginVertical: 8,
	},
	actions: { width: "100%", marginTop: 8, flexDirection: "row", gap: 10 },
	/** 양옆에 놓인 안내 버튼: 같은 너비·높이로 나눠 갖는다 */
	rowButton: { flex: 1, width: "auto", marginTop: 0, justifyContent: "center" },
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
	buttonText: {
		color: "#FFFFFF",
		fontSize: 16,
		fontWeight: "600",
		textAlign: "center",
	},
	fullCompletionAction: { minHeight: 58, justifyContent: "center" },
	fullCompletionActionText: { lineHeight: 24 },
	todayRecordButton: {
		backgroundColor: "#FFE5B8",
		borderBottomColor: "#E5C58E",
	},
	todayRecordButtonText: { color: "#117354" },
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
