import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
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

	useEffect(() => {
		let active = true;
		getRecord(sessionId)
			.then((record) => {
				if (active && record?.analysis_status === "ok") setSession(record);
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

	if (loading) return <View style={styles.container} />;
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
		<ScrollView contentContainerStyle={styles.container}>
			{session.before_photo_uri ? (
				<Image
					source={{ uri: session.before_photo_uri }}
					style={styles.photo}
					resizeMode="cover"
				/>
			) : null}
			<View style={styles.card}>
				<View style={styles.headingRow}>
					<View style={styles.headingCopy}>
						<Text style={styles.eyebrow}>{FLOW_COPY.todayArea}</Text>
						<Text style={styles.areaName}>{session.confirmed_area_name}</Text>
						<Text style={styles.plannedSteps}>
							{plan.track === "track2" && plan.core_steps.length === 1
								? FLOW_COPY.oneSmallStep
								: FLOW_COPY.plannedSteps(plan.core_steps.length)}
						</Text>
					</View>
				</View>
				<View style={styles.metadata}>
					<View style={styles.badge} accessibilityLabel={difficulty}>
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
					disabled={starting}
				>
					<Text style={styles.primaryText}>
						{starting ? FLOW_COPY.startingCleaning : FLOW_COPY.startNow}
					</Text>
				</Pressable>
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 72,
		backgroundColor: "#FFF9F0",
		gap: 24,
	},
	errorScreen: {
		flex: 1,
		justifyContent: "center",
		padding: 24,
		backgroundColor: "#FFF9F0",
		gap: 16,
	},
	errorText: { color: "#B54738", fontSize: 14, textAlign: "center" },
	photo: { width: "100%", height: 380 },
	card: {
		width: "100%",
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		padding: 20,
		backgroundColor: "#F2F8E8",
	},
	headingRow: { flexDirection: "row", alignItems: "center" },
	headingCopy: { flex: 1 },
	eyebrow: { color: "#697D70", fontSize: 13, marginBottom: 6 },
	areaName: { color: "#116F50", fontSize: 21, fontWeight: "700" },
	plannedSteps: {
		color: "#116F50",
		fontSize: 14,
		fontWeight: "600",
		marginTop: 6,
	},
	metadata: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		marginTop: 24,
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
