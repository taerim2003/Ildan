import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { AnimatedMascot } from "../components/AnimatedMascot";
import { AppText as Text } from "../components/Typography";
import { getRecord, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";
import {
	DIFFICULTY_LABELS,
	type Difficulty as DifficultyCode,
} from "../lib/plan/rules";
import { startSession } from "../lib/session/progress";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function Difficulty() {
	const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
	const sessionId = param(params.sessionId);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [loading, setLoading] = useState(true);
	const [starting, setStarting] = useState(false);
	const [message, setMessage] = useState("");
	const startingRef = useRef(false);
	const [mascotReadySession, setMascotReadySession] = useState<string | null>(
		null,
	);
	const mascotReady =
		mascotReadySession === sessionId && session?.session_id === sessionId;
	const handleMascotReady = useCallback(() => {
		setMascotReadySession(sessionId);
	}, [sessionId]);

	useEffect(() => {
		let active = true;
		setLoading(true);
		setSession(null);
		setMascotReadySession(null);
		getRecord(sessionId)
			.then((record) => {
				if (
					active &&
					record?.analysis_status === "ok" &&
					record.session_id === sessionId
				)
					setSession(record);
			})
			.catch((error: unknown) => console.error(error))
			.finally(() => active && setLoading(false));
		return () => {
			active = false;
		};
	}, [sessionId]);

	const plan = session?.plan_snapshot;
	const difficulty = plan
		? DIFFICULTY_LABELS[plan.difficulty as DifficultyCode]
		: undefined;
	const difficultyLevel =
		plan?.difficulty === "easy"
			? 1
			: plan?.difficulty === "normal"
				? 2
				: plan?.difficulty === "hard"
					? 3
					: 0;

	const beginCleaning = async () => {
		if (
			!session ||
			session.session_id !== sessionId ||
			startingRef.current ||
			starting ||
			!plan ||
			difficultyLevel === 0
		)
			return;
		startingRef.current = true;
		setStarting(true);
		setMessage("");
		try {
			const started = await updateSession(session.session_id, (current) =>
				startSession(current, new Date().toISOString()),
			);
			setSession(started);
			devLog("session_started", { session_id: started.session_id });
			router.replace({ pathname: "/guide", params: { sessionId } });
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.saveFailed);
		} finally {
			startingRef.current = false;
			setStarting(false);
		}
	};

	if (loading || (session && session.session_id !== sessionId))
		return <View style={styles.container} />;
	if (!session || !plan || !difficulty) {
		return (
			<View style={styles.errorScreen}>
				<Text style={styles.errorText}>
					{message || ANALYSIS_COPY.planFailed}
				</Text>
				<Pressable
					style={styles.primaryButton}
					onPress={() => router.replace("/")}
				>
					<Text style={styles.primaryText}>{FLOW_COPY.finishToday}</Text>
				</Pressable>
			</View>
		);
	}

	return (
		<View
			style={[styles.container, !mascotReady && styles.awaitingMascot]}
			pointerEvents={mascotReady ? "auto" : "none"}
			accessibilityElementsHidden={!mascotReady}
			importantForAccessibility={mascotReady ? "auto" : "no-hide-descendants"}
		>
			{session.before_photo_uri ? (
				<Image
					source={{ uri: session.before_photo_uri }}
					style={styles.photo}
					resizeMode="contain"
				/>
			) : null}
			<View style={styles.card}>
				<View style={styles.headingRow}>
					<View style={styles.headingCopy}>
						<Text style={styles.eyebrow}>{FLOW_COPY.todayArea}</Text>
						<Text style={styles.areaName}>{session.confirmed_area_name}</Text>
					</View>
					<AnimatedMascot
						key={sessionId}
						pose="wave"
						style={styles.mascot}
						accessible={false}
						onReady={handleMascotReady}
					/>
				</View>
				<View style={styles.missionCard}>
					<View style={styles.missionHeading}>
						<Text style={styles.missionIcon} accessible={false}>
							📋
						</Text>
						<Text style={styles.missionTitle}>
							{FLOW_COPY.missionPreviewTitle}
						</Text>
					</View>
					<View style={styles.missionCountRow}>
						<Text style={styles.sparkle} accessible={false}>
							✦
						</Text>
						<View
							style={styles.missionCountBadge}
							accessible
							accessibilityRole="text"
							accessibilityLabel={FLOW_COPY.plannedSteps(
								plan.core_steps.length,
							)}
						>
							<Text style={styles.missionCount} accessible={false}>
								{plan.core_steps.length}
							</Text>
							<Text style={styles.missionCountUnit} accessible={false}>
								{FLOW_COPY.missionStepUnit}
							</Text>
						</View>
						<Text
							style={[styles.sparkle, styles.smallSparkle]}
							accessible={false}
						>
							✦
						</Text>
					</View>
					<Text style={styles.plannedSteps}>
						{plan.core_steps.length === 1
							? FLOW_COPY.oneSmallStep
							: FLOW_COPY.stepByStep}
					</Text>
					<View style={styles.missionUnderline} />
				</View>
				<View style={styles.metadata}>
					<View style={styles.badge} accessible accessibilityLabel={difficulty}>
						<View style={styles.difficultyBars}>
							{[8, 13, 18].map((height, index) => (
								<View
									key={height}
									style={[
										styles.difficultyBar,
										{ height },
										index < difficultyLevel
											? styles.difficultyBarActive
											: styles.difficultyBarInactive,
									]}
								/>
							))}
						</View>
						<Text style={styles.badgeText}>{difficulty}</Text>
					</View>
					<Text style={styles.estimate}>
						◷{" "}
						{FLOW_COPY.estimatedRange(
							plan.estimated_minutes_min,
							plan.estimated_minutes_max,
						)}
					</Text>
				</View>
				{message ? <Text style={styles.message}>{message}</Text> : null}
				<Pressable
					style={[styles.primaryButton, starting && styles.disabled]}
					onPress={() => void beginCleaning()}
					disabled={starting || !mascotReady}
					accessibilityRole="button"
					accessibilityState={{
						disabled: starting || !mascotReady,
						busy: starting,
					}}
				>
					<Text style={styles.primaryText}>
						{starting ? FLOW_COPY.startingCleaning : FLOW_COPY.startNow}
					</Text>
				</Pressable>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	awaitingMascot: { opacity: 0 },
	container: {
		flex: 1,
		padding: 24,
		paddingTop: 28,
		paddingBottom: 20,
		backgroundColor: "#FFF9F0",
		gap: 14,
	},
	errorScreen: {
		flex: 1,
		justifyContent: "center",
		padding: 24,
		backgroundColor: "#FFF9F0",
		gap: 16,
	},
	errorText: { color: "#B54738", fontSize: 14, textAlign: "center" },
	photo: { width: "100%", flex: 1, minHeight: 0 },
	card: {
		width: "100%",
		flexShrink: 0,
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		padding: 16,
		backgroundColor: "#F2F8E8",
	},
	headingRow: { flexDirection: "row", alignItems: "center" },
	headingCopy: { flex: 1, minWidth: 0 },
	eyebrow: { color: "#697D70", fontSize: 13, marginBottom: 6 },
	areaName: { color: "#116F50", fontSize: 21, fontWeight: "700" },
	mascot: { width: 76, height: 72, marginLeft: 10 },
	missionCard: {
		marginTop: 12,
		padding: 14,
		borderRadius: 24,
		backgroundColor: "#FFFCF5",
		borderWidth: 1,
		borderColor: "#EAF0DD",
		shadowColor: "#7B9667",
		shadowOffset: { width: 0, height: 3 },
		shadowOpacity: 0.1,
		shadowRadius: 6,
		elevation: 2,
	},
	missionHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
	missionIcon: { fontSize: 25 },
	missionTitle: {
		flex: 1,
		color: "#116F50",
		fontSize: 16,
		fontWeight: "700",
	},
	missionCountRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 14,
		marginTop: 8,
		marginBottom: 8,
	},
	missionCountBadge: {
		minWidth: 66,
		minHeight: 66,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#DFF0B8",
	},
	missionCount: {
		color: "#116F50",
		fontSize: 30,
		lineHeight: 35,
		fontWeight: "800",
	},
	missionCountUnit: { color: "#56805E", fontSize: 11, lineHeight: 15 },
	sparkle: { color: "#EDBE43", fontSize: 24 },
	smallSparkle: { color: "#B5D77B", fontSize: 16 },
	plannedSteps: {
		color: "#116F50",
		fontSize: 14,
		lineHeight: 22,
		fontWeight: "600",
		textAlign: "center",
	},
	missionUnderline: {
		alignSelf: "center",
		width: "76%",
		height: 4,
		borderRadius: 99,
		backgroundColor: "#E2EFBE",
		marginTop: 3,
	},
	metadata: {
		flexDirection: "row",
		flexWrap: "wrap",
		alignItems: "center",
		gap: 14,
		marginTop: 16,
		marginBottom: 16,
	},
	badge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		backgroundColor: "#FFF0C9",
		paddingVertical: 8,
		paddingHorizontal: 12,
		borderRadius: 20,
	},
	difficultyBars: {
		height: 18,
		flexDirection: "row",
		alignItems: "flex-end",
		gap: 3,
	},
	difficultyBar: { width: 4, borderRadius: 2 },
	difficultyBarActive: { backgroundColor: "#E9A848" },
	difficultyBarInactive: { backgroundColor: "#E5DFC9" },
	badgeText: { color: "#116F50", fontSize: 14, fontWeight: "600" },
	estimate: { color: "#697D70", fontSize: 13, flexShrink: 1 },
	message: { color: "#B54738", fontSize: 13, marginBottom: 12 },
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#55A96D",
		borderRadius: 24,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
		paddingVertical: 17,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	disabled: { opacity: 0.6 },
});
