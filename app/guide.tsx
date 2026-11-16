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
import { getRecord, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { HOME_COPY } from "../lib/plan/homeCopy";
import {
	FLOW_COPY,
	GUIDE_COPY,
	PHOTO_FLOW_COPY,
} from "../lib/plan/photoFlowCopy";
import { OPTIONAL_TASK_COPY } from "../lib/plan/rules";
import {
	applyStepAction,
	countSteps,
	displayCompletionRate,
	finishSession,
	pauseSession,
	resumeSession,
	type StepAction,
} from "../lib/session/progress";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function Guide() {
	const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
	const sessionId = param(params.sessionId);
	const { height: windowHeight } = useWindowDimensions();
	const compact = windowHeight < 700;
	const photoHeight = Math.min(
		360,
		Math.max(compact ? 140 : 190, windowHeight * (compact ? 0.3 : 0.38)),
	);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [nickname, setNickname] = useState("");
	const [loading, setLoading] = useState(true);
	const [pausedModal, setPausedModal] = useState(false);
	const [busy, setBusy] = useState(false);
	const progress = useRef(new Animated.Value(0)).current;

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
		return () => {
			active = false;
		};
	}, [sessionId]);

	const plan = session?.plan_snapshot;
	const counts = useMemo(
		() => (session ? countSteps(session) : null),
		[session],
	);
	const completion = counts ? (displayCompletionRate(counts) ?? 0) : 0;
	const done = session?.state === "finished";
	const currentStep = plan?.core_steps.find(
		(step) => step.step_id === session?.current_step_id,
	);
	const progressFraction = completion / 100;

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

	const openAfterPhoto = () => {
		if (!session) return;
		devLog("guide_closed", { session_id: session.session_id });
		router.replace({
			pathname: "/camera",
			params: { mode: "after", sessionId: session.session_id },
		});
	};

	const handleStepAction = async (action: StepAction) => {
		if (!session || busy || !session.current_step_id) return;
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
				setSession(finished);
				if (finished.finish_type === "completed") devLog("all_steps_completed");
				else
					devLog("session_finished_early", {
						finish_type: finished.finish_type,
					});
			} else {
				setSession(updated);
			}
		} catch (error) {
			console.error(error);
		} finally {
			setBusy(false);
		}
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
				<View style={[styles.photoArea, { height: photoHeight }]}>
					<Image
						source={{ uri: session.before_photo_uri }}
						style={StyleSheet.absoluteFill}
						resizeMode="cover"
					/>
					<View style={styles.photoControls}>
						<View style={styles.progressArea}>
							<Text style={styles.progressText}>
								{FLOW_COPY.stepCount(counts.completed, counts.effective)}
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
				<View style={styles.doneContent}>
					<Text
						style={[
							styles.completionMessage,
							compact && styles.compactCompletionMessage,
						]}
					>
						{HOME_COPY.completionWithName(nickname)}
					</Text>
					{plan.optional_tasks.length > 0 ? (
						<View style={styles.tips}>
							<Text style={styles.tipsTitle}>{ANALYSIS_COPY.tipsTitle}</Text>
							{plan.optional_tasks.map((task) => (
								<Text key={task.kind} style={styles.tip}>
									· {OPTIONAL_TASK_COPY[task.kind]}
								</Text>
							))}
						</View>
					) : null}
				</View>
			) : currentStep ? (
				<View style={[styles.stepCard, compact && styles.compactStepCard]}>
					<Text style={[styles.stepTitle, compact && styles.compactStepTitle]}>
						{currentStep.title}
					</Text>
					{currentStep.items.length === 1 ? (
						// 물체 하나 = 미션 하나: 제목이 물체 이름이라 할 일만 보여준다
						<Text style={styles.stepInstruction}>{currentStep.instruction}</Text>
					) : (
						// heavy 모드에서 합친 미션: 물체별 이름과 할 일
						<ScrollView style={styles.itemList}>
							{currentStep.items.map((item) => (
								<View key={item.target_id} style={styles.item}>
									<Text style={styles.itemName}>{item.name}</Text>
									<Text style={styles.itemInstruction}>{item.instruction}</Text>
								</View>
							))}
						</ScrollView>
					)}
				</View>
			) : (
				<View style={styles.stepCard}>
					<Text style={styles.stepTitle}>{ANALYSIS_COPY.planFailed}</Text>
				</View>
			)}
			{done ? (
				<Pressable
					style={[styles.button, styles.raisedButton]}
					onPress={openAfterPhoto}
				>
					<Text style={styles.buttonText}>
						{PHOTO_FLOW_COPY.afterCaptureTitle}
					</Text>
				</Pressable>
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
			<Modal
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
	compactContainer: { paddingTop: 36, paddingBottom: 16 },
	errorScreen: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
		gap: 16,
		backgroundColor: "#F7FAF7",
	},
	errorText: { color: "#117354", fontSize: 15, textAlign: "center" },
	photoArea: { width: "100%", marginBottom: 14 },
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
		borderRadius: 24,
		backgroundColor: "#EAF2EC",
		padding: 20,
		marginBottom: 10,
	},
	compactStepCard: { padding: 16, marginBottom: 8 },
	stepTitle: {
		fontSize: 22,
		lineHeight: 30,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 12,
	},
	compactStepTitle: { fontSize: 20, lineHeight: 26, marginBottom: 8 },
	stepInstruction: { color: "#44574B", fontSize: 16, lineHeight: 24 },
	itemList: { flexGrow: 0 },
	item: {
		paddingVertical: 8,
		borderBottomWidth: 1,
		borderBottomColor: "#D7E5DA",
	},
	itemName: { color: "#117354", fontSize: 15, fontWeight: "700" },
	itemInstruction: {
		color: "#44574B",
		fontSize: 13,
		lineHeight: 19,
		marginTop: 3,
	},
	doneContent: {
		flex: 1,
		width: "100%",
		justifyContent: "center",
		alignItems: "center",
	},
	completionProgress: {
		width: "100%",
		padding: 14,
		borderRadius: 18,
		backgroundColor: "#EAF2EC",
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
		fontWeight: "700",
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
		backgroundColor: "#EAF2EC",
	},
	tipsTitle: {
		color: "#117354",
		fontSize: 14,
		fontWeight: "700",
		marginBottom: 8,
	},
	tip: { color: "#44574B", fontSize: 13, lineHeight: 20, marginTop: 3 },
	actions: { width: "100%", marginTop: 8 },
	button: {
		width: "100%",
		alignItems: "center",
		backgroundColor: "#117354",
		paddingVertical: 15,
		paddingHorizontal: 20,
		borderRadius: 15,
		marginTop: 10,
	},
	raisedButton: { marginBottom: 24 },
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
		borderColor: "#117354",
		paddingVertical: 13,
		paddingHorizontal: 20,
		borderRadius: 15,
		marginTop: 8,
	},
	skipButtonText: { color: "#117354", fontSize: 15, fontWeight: "600" },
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
		backgroundColor: "#F7FAF7",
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
		borderRadius: 14,
		borderWidth: 1,
		borderColor: "#117354",
		paddingVertical: 13,
		marginTop: 10,
	},
	modalSecondaryText: { color: "#117354", fontSize: 15, fontWeight: "600" },
});
