import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppText as Text } from "../components/Typography";
import { getRecord, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import {
	CLEANING_MODE_COPY,
	CLEANING_MODE_OPTIONS,
	getCleaningStartOptions,
} from "../lib/plan/cleaningMode";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";
import {
	DIFFICULTY_LABELS,
	type Difficulty as DifficultyCode,
} from "../lib/plan/rules";
import { startSession } from "../lib/session/progress";
import type { CleaningMode } from "../types/cleaningMode";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

const CLEANING_MODE_COLORS = {
	light: {
		background: "#EDF3FC",
		border: "#C5D6EC",
		selectedBackground: "#DCE7F6",
		selectedBorder: "#5C7DA8",
		text: "#425F87",
	},
	thorough: {
		background: "#FFF3D7",
		border: "#EDD6A6",
		selectedBackground: "#FFE5B8",
		selectedBorder: "#B68A43",
		text: "#805D2D",
	},
} as const;

export default function Difficulty() {
	const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
	const sessionId = param(params.sessionId);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [loading, setLoading] = useState(true);
	const [starting, setStarting] = useState(false);
	const [message, setMessage] = useState("");
	const [cleaningMode, setCleaningMode] = useState<CleaningMode | null>(null);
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
			!cleaningMode ||
			startingRef.current ||
			starting ||
			!plan ||
			difficultyLevel === 0
		)
			return;
		const cleaningStartOptions = getCleaningStartOptions(cleaningMode);
		startingRef.current = true;
		setStarting(true);
		setMessage("");
		try {
			// TODO(cleaning-mode-api): 백엔드 지시 생성 API가 모드를 지원하면
			// cleaningStartOptions의 cleaningMode와 maxSteps를 요청에 전달한다.
			// 현재 계획은 confirm 화면에서 이미 생성됐다. 기존 API·계획은 그대로 사용한다.
			const started = await updateSession(session.session_id, (current) =>
				startSession(current, new Date().toISOString()),
			);
			setSession(started);
			devLog("session_started", {
				session_id: started.session_id,
				...cleaningStartOptions,
			});
			router.replace({
				pathname: "/guide",
				params: {
					sessionId,
					cleaningMode: cleaningStartOptions.cleaningMode,
					maxSteps: String(cleaningStartOptions.maxSteps),
				},
			});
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
				<View style={styles.modeChoices}>
					<Text style={styles.modeHeading}>{CLEANING_MODE_COPY.title}</Text>
					<View
						style={styles.modeCards}
						accessibilityRole="radiogroup"
						accessibilityLabel={CLEANING_MODE_COPY.title}
					>
						{Object.values(CLEANING_MODE_OPTIONS).map((option) => {
							const selected = cleaningMode === option.cleaningMode;
							const colors = CLEANING_MODE_COLORS[option.cleaningMode];
							return (
								<Pressable
									key={option.cleaningMode}
									accessibilityRole="radio"
									accessibilityState={{
										checked: selected,
										disabled: starting,
									}}
									style={[
										styles.modeCard,
										{
											backgroundColor: selected
												? colors.selectedBackground
												: colors.background,
											borderColor: selected
												? colors.selectedBorder
												: colors.border,
										},
										starting && !selected && styles.disabled,
									]}
									onPress={() => {
										if (startingRef.current) return;
										setCleaningMode(option.cleaningMode);
										setMessage("");
									}}
									disabled={starting}
								>
									<View style={styles.modeCardHeading}>
										<Text style={[styles.modeTitle, { color: colors.text }]}>
											{option.title}
										</Text>
										<View
											style={[
												styles.modeIndicator,
												{
													borderColor: selected
														? colors.selectedBorder
														: colors.border,
												},
											]}
										>
											{selected ? (
												<View
													style={[
														styles.modeIndicatorDot,
														{ backgroundColor: colors.text },
													]}
												/>
											) : null}
										</View>
									</View>
								</Pressable>
							);
						})}
					</View>
					<Pressable
						style={[
							styles.primaryButton,
							(!cleaningMode || starting) && styles.disabled,
						]}
						accessibilityRole="button"
						accessibilityState={{
							disabled: !cleaningMode || starting,
							busy: starting,
						}}
						onPress={() => void beginCleaning()}
						disabled={!cleaningMode || starting}
					>
						<Text style={styles.primaryText}>
							{starting ? FLOW_COPY.startingCleaning : FLOW_COPY.startNow}
						</Text>
					</Pressable>
				</View>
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
	modeChoices: { gap: 12 },
	modeHeading: { color: "#116F50", fontSize: 16, fontWeight: "700" },
	modeCards: { flexDirection: "row", alignItems: "stretch", gap: 12 },
	modeCard: {
		flex: 1,
		minWidth: 0,
		padding: 16,
		borderRadius: 22,
		borderWidth: 2,
	},
	modeCardHeading: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	modeTitle: {
		flex: 1,
		minWidth: 0,
		fontSize: 16,
		lineHeight: 24,
		fontWeight: "700",
	},
	modeIndicator: {
		width: 22,
		height: 22,
		flexShrink: 0,
		borderRadius: 11,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
	},
	modeIndicatorDot: {
		width: 10,
		height: 10,
		borderRadius: 5,
	},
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
