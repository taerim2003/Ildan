import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { getCleaningMotivation } from "../lib/db/cleaningMotivation";
import type { MotivationLevel } from "../lib/db/cleaningMotivation";
import { getNickname } from "../lib/db/nickname";
import { getRecord, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { getCompletionMessage } from "../lib/plan/completionCopy";
import {
	FLOW_COPY,
	GUIDE_COPY,
	PHOTO_FLOW_COPY,
} from "../lib/plan/photoFlowCopy";
import {
	activeSeconds,
	countSteps,
	displayCompletionRate,
} from "../lib/session/progress";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function Achievement() {
	const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
	const sessionId = param(params.sessionId);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [nickname, setNickname] = useState("");
	const [motivationLevel, setMotivationLevel] = useState<MotivationLevel>("medium");
	const [copyPreferencesLoaded, setCopyPreferencesLoaded] = useState(false);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");

	useEffect(() => {
		let active = true;
		getRecord(sessionId)
			.then((record) => {
				if (active && record?.analysis_status === "ok") setSession(record);
			})
			.catch((error: unknown) => console.error(error));
		return () => {
			active = false;
		};
	}, [sessionId]);

	useEffect(() => {
		let active = true;
		Promise.all([getNickname(), getCleaningMotivation()])
			.then(([savedNickname, motivation]) => {
				if (!active) return;
				setNickname(savedNickname ?? "");
				if (motivation) setMotivationLevel(motivation.level);
			})
			.catch((error: unknown) => console.error(error))
			.finally(() => active && setCopyPreferencesLoaded(true));
		return () => {
			active = false;
		};
	}, []);

	const counts = useMemo(
		() => (session ? countSteps(session) : null),
		[session],
	);
	const percent = counts ? displayCompletionRate(counts) : null;
	const minutes = session
		? Math.max(
				0,
				Math.round(activeSeconds(session, new Date().toISOString()) / 60),
			)
		: 0;

	const saveResult = async () => {
		if (!session || busy) return;
		setBusy(true);
		setMessage("");
		try {
			const saved = await updateSession(session.session_id, (current) => ({
				...current,
				c_stage: "closed",
				result_saved_at: current.result_saved_at ?? new Date().toISOString(),
			}));
			devLog("result_saved", { session_id: saved.session_id });
			router.replace({
				pathname: "/record",
				params: { sessionId, source: "completion" },
			});
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.saveFailed);
		} finally {
			setBusy(false);
		}
	};

	const finishTodayWithoutSaving = async () => {
		if (!session || busy) return;
		setBusy(true);
		setMessage("");
		try {
			await updateSession(session.session_id, (current) => ({
				...current,
				c_stage: "closed",
				result_saved_at: null,
			}));
			devLog("result_not_saved", { session_id: session.session_id });
			router.replace("/");
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.saveFailed);
		} finally {
			setBusy(false);
		}
	};

	if (!session || !counts || !copyPreferencesLoaded) {
		return (
			<View style={styles.loading}>
				<Text style={styles.errorText}>
					{message || FLOW_COPY.loadingRecord}
				</Text>
			</View>
		);
	}
	const completionMessage = getCompletionMessage(
		nickname,
		motivationLevel,
		percent,
		session.session_id,
		"result",
	);

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text
				style={styles.title}
				numberOfLines={completionMessage.split("\n").length}
				adjustsFontSizeToFit
				minimumFontScale={0.55}
			>
				{completionMessage}
			</Text>
			<Text style={styles.description}>{FLOW_COPY.achievementDescription}</Text>
			<View style={styles.comparisonCard}>
				<View style={styles.imageColumn}>
					<Text style={styles.label}>{FLOW_COPY.before}</Text>
					<Image
						source={{ uri: session.before_photo_uri }}
						style={styles.image}
						resizeMode="cover"
					/>
				</View>
				<View style={styles.imageColumn}>
					<Text style={styles.label}>{FLOW_COPY.after}</Text>
					{session.after_photo_uri ? (
						<Image
							source={{ uri: session.after_photo_uri }}
							style={styles.image}
							resizeMode="cover"
						/>
					) : (
						<Pressable
							style={({ pressed }) => [
								styles.placeholder,
								pressed && styles.placeholderPressed,
							]}
							onPress={() =>
								router.replace({
									pathname: "/camera",
									params: { mode: "after", sessionId },
								})
							}
							accessibilityRole="button"
							accessibilityLabel={PHOTO_FLOW_COPY.retakeAfterButton}
						>
							<Text style={styles.cameraEmoji}>📷</Text>
						</Pressable>
					)}
				</View>
			</View>
			<View style={styles.statsRow}>
				<View style={styles.percentCircle}>
					<Text style={styles.percent}>
						{percent === null ? FLOW_COPY.noApplicableMissions : `${percent}%`}
					</Text>
					<Text style={styles.percentCaption}>
						{percent === null ? "" : FLOW_COPY.stepCompletion}
					</Text>
				</View>
				<View style={styles.statsText}>
					<Text style={styles.stepCount}>
						{counts.effective === 0
							? FLOW_COPY.noApplicableMissions
							: GUIDE_COPY.finishedStepCount(
									counts.completed,
									counts.effective,
								)}
					</Text>
					{counts.effective > 0 &&
					counts.completed === counts.effective ? (
						<Text style={styles.caption}>{FLOW_COPY.allStepsDone}</Text>
					) : null}
					<Text style={styles.elapsed}>
						{FLOW_COPY.elapsedMinutes(minutes)}
					</Text>
				</View>
			</View>
			{message ? <Text style={styles.errorText}>{message}</Text> : null}
			<View style={styles.actions}>
				<Pressable
					style={styles.primaryButton}
					onPress={() => void saveResult()}
					disabled={busy}
				>
					<Text style={styles.primaryText}>
						{busy ? FLOW_COPY.savingRecord : FLOW_COPY.saveRecord}
					</Text>
				</Pressable>
				<Pressable
					style={styles.secondaryButton}
					onPress={() => void finishTodayWithoutSaving()}
					disabled={busy}
				>
					<Text style={styles.secondaryText}>{FLOW_COPY.finishToday}</Text>
				</Pressable>
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	loading: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#FFF9F0",
		padding: 24,
	},
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 123,
		paddingBottom: 24,
		backgroundColor: "#FFF9F0",
	},
	title: { fontSize: 23, lineHeight: 34, fontWeight: "700", color: "#117354" },
	description: {
		fontSize: 14,
		color: "#697D70",
		marginTop: 8,
		marginBottom: 24,
	},
	comparisonCard: {
		flexDirection: "row",
		gap: 12,
		padding: 12,
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#F2F8E8",
	},
	imageColumn: { flex: 1, alignItems: "center" },
	label: { fontSize: 14, fontWeight: "700", color: "#117354", marginBottom: 9 },
	image: { width: "100%", height: 180 },
	placeholder: {
		width: "100%",
		height: 180,
		backgroundColor: "#EEF3E8",
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	placeholderPressed: { opacity: 0.76 },
	cameraEmoji: { fontSize: 30 },
	statsRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 24,
		marginTop: 24,
		marginBottom: 20,
	},
	percentCircle: {
		width: 92,
		height: 92,
		borderRadius: 46,
		borderWidth: 6,
		borderColor: "#117354",
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 6,
	},
	percent: {
		color: "#117354",
		fontSize: 19,
		fontWeight: "700",
		textAlign: "center",
	},
	percentCaption: { color: "#697D70", fontSize: 10, marginTop: 2 },
	statsText: { minWidth: 140 },
	stepCount: { color: "#117354", fontSize: 20, fontWeight: "700" },
	caption: { color: "#697D70", fontSize: 13, marginTop: 4 },
	elapsed: { color: "#117354", fontSize: 13, marginTop: 8 },
	actions: { gap: 8 },
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#55A96D",
		borderRadius: 24,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
		paddingVertical: 15,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	secondaryButton: {
		alignItems: "center",
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#D8E5CE",
		borderRadius: 22,
		borderBottomWidth: 4,
		borderBottomColor: "#C7DACB",
		paddingVertical: 15,
	},
	secondaryText: { color: "#56805E", fontSize: 14, fontWeight: "600" },
	errorText: {
		color: "#B54738",
		fontSize: 13,
		textAlign: "center",
		marginTop: 8,
	},
});
