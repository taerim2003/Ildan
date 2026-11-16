import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";

import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { OPTIONAL_TASK_COPY } from "../lib/plan/rules";
import type { PlanSnapshot } from "../types/plan";

// 계획 없이 들어왔을 때(개발 확인용) 보여줄 예시 단계
const SAMPLE_STEPS = [
	"눈에 보이는 쓰레기를 봉투에 담기",
	"컵과 그릇을 싱크대로 옮기기",
	"옷을 빨래통에 넣기",
];

/** 촬영 화면이 넘긴 계획(JSON). 없거나 읽지 못하면 null */
function parsePlan(raw: string | string[] | undefined): PlanSnapshot | null {
	if (typeof raw !== "string") return null;
	try {
		const plan = JSON.parse(raw) as PlanSnapshot;
		return Array.isArray(plan.core_steps) && plan.core_steps.length > 0
			? plan
			: null;
	} catch (error) {
		console.error(error);
		return null;
	}
}

export default function Guide() {
	const params = useLocalSearchParams<{ plan?: string; area?: string }>();
	const plan = useMemo(() => parsePlan(params.plan), [params.plan]);
	const STEPS = plan
		? plan.core_steps.map((step) => step.instruction)
		: SAMPLE_STEPS;
	const [current, setCurrent] = useState(0);
	const [paused, setPaused] = useState(false);
	const done = current >= STEPS.length;
	// 계획이 있으면 미션 제목과 물체별 이름·치우는 방법을 보여준다
	const currentStep = plan && !done ? plan.core_steps[current] : null;
	const progress = useRef(new Animated.Value(0)).current;
	const progressFraction = Math.min(current + 1, STEPS.length) / STEPS.length;

	useEffect(() => {
		devLog("guide_opened", {
			area: params.area ?? null,
			plan_id: plan?.plan_id ?? null,
			step_count: STEPS.length,
			sample: !plan,
		});
		// 화면을 처음 열 때 한 번만 남긴다.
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
				{plan && typeof params.area === "string" && (
					<Text style={styles.summary}>
						{ANALYSIS_COPY.planSummary(
							params.area,
							plan.estimated_minutes_min,
							plan.estimated_minutes_max,
						)}
					</Text>
				)}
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
			{!paused && currentStep?.items ? (
				<View style={styles.stepArea}>
					<Text style={styles.stepTitle}>{currentStep.title}</Text>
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
				<Text style={paused ? styles.pauseMessage : styles.step}>
					{paused
						? "천천히 해도 괜찮아요.\n서두르지 않아도 돼요."
						: done
							? "일단 완료했어요, 수고했어요."
							: STEPS[current]}
				</Text>
			)}
			{!paused && done && plan && plan.optional_tasks.length > 0 && (
				<View style={styles.tips}>
					<Text style={styles.tipsTitle}>{ANALYSIS_COPY.tipsTitle}</Text>
					{plan.optional_tasks.map((task) => (
						<Text key={task.kind} style={styles.tip}>
							· {OPTIONAL_TASK_COPY[task.kind]}
						</Text>
					))}
				</View>
			)}
			<Pressable
				style={styles.button}
				onPress={() => {
					if (paused) {
						devLog("resumed", { step_index: current });
						setPaused(false);
					} else if (done) {
						devLog("guide_closed");
						router.back();
					} else {
						devLog("step_completed", {
							step_index: current,
							step_id: plan?.core_steps[current]?.step_id ?? null,
							instruction: STEPS[current],
						});
						if (current + 1 >= STEPS.length) devLog("all_steps_completed");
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
					onPress={() => {
						devLog("paused", { step_index: current });
						setPaused(true);
					}}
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
	summary: { fontSize: 14, color: "#4A5A50", marginBottom: 8 },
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
	stepArea: { width: "100%", marginTop: 28, marginBottom: 32 },
	stepTitle: {
		fontSize: 22,
		fontWeight: "700",
		color: "#1E2A22",
		textAlign: "center",
		marginBottom: 16,
	},
	stepInstruction: {
		fontSize: 17,
		lineHeight: 25,
		color: "#4A5A50",
		textAlign: "center",
	},
	itemList: { maxHeight: 360 },
	item: {
		backgroundColor: "#FFFFFF",
		borderRadius: 12,
		paddingVertical: 12,
		paddingHorizontal: 14,
		marginBottom: 8,
	},
	itemName: { fontSize: 17, fontWeight: "700", color: "#1E2A22" },
	itemInstruction: {
		fontSize: 14,
		lineHeight: 20,
		color: "#4A5A50",
		marginTop: 4,
	},
	tips: { width: "100%", marginBottom: 24 },
	tipsTitle: {
		fontSize: 14,
		fontWeight: "600",
		color: "#2E9E5B",
		marginBottom: 6,
	},
	tip: { fontSize: 14, lineHeight: 21, color: "#4A5A50" },
	pauseMessage: {
		fontSize: 22,
		lineHeight: 34,
		fontWeight: "700",
		color: "#1E2A22",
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
