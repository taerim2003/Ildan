import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { AppText as Text, AppTextInput as TextInput } from "../components/Typography";
import { AppModal } from "../components/AppModal";
import { useAppViewport } from "../components/AppViewport";
import { getRecord, getRecordTitle, saveRecordTitle } from "../lib/db/records";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import { countSteps, displayCompletionRate } from "../lib/session/progress";
import type { CleanRecord, CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function defaultTitle(record: CleanRecord): string {
	const date = new Date(record.captured_at);
	return FLOW_COPY.logTitleForDate(
		date.getFullYear(),
		date.getMonth() + 1,
		date.getDate(),
	);
}

function isSession(record: CleanRecord): record is CleanSession {
	return record.analysis_status === "ok";
}

export default function CleaningRecord() {
	const params = useLocalSearchParams<{
		sessionId?: string | string[];
		source?: string | string[];
	}>();
	const recordId = param(params.sessionId);
	const archiveRecord = param(params.source) === "archive";
	const { height } = useAppViewport();
	const compact = height < 760;
	const contentTopPadding = archiveRecord
		? compact
			? 18
			: 28
		: compact
			? 88
			: 100;
	const photoHeight = 230;
	const [record, setRecord] = useState<CleanRecord | null>(null);
	const [title, setTitle] = useState("");
	const [titleInputWidth, setTitleInputWidth] = useState(0);
	const [loading, setLoading] = useState(true);
	const [message, setMessage] = useState("");
	const [expandedPhoto, setExpandedPhoto] = useState<{
		uri: string;
		label: string;
	} | null>(null);

	useEffect(() => {
		let active = true;
		getRecord(recordId)
			.then(async (saved) => {
				if (!active || !saved) return;
				setRecord(saved);
				const customTitle = await getRecordTitle(saved.record_id);
				if (active) setTitle(customTitle ?? defaultTitle(saved));
			})
			.catch((error: unknown) => {
				console.error(error);
				if (active) setMessage(FLOW_COPY.recordNotFound);
			})
			.finally(() => active && setLoading(false));
		return () => {
			active = false;
		};
	}, [recordId]);

	const session = record && isSession(record) ? record : null;
	const counts = useMemo(
		() => (session ? countSteps(session) : null),
		[session],
	);
	const percent = counts ? displayCompletionRate(counts) : null;
	const minutes = session
		? Math.max(1, Math.round(session.active_elapsed_seconds / 60))
		: 0;
	const completedTitles =
		session?.plan_snapshot?.core_steps
			.filter((step) => session.step_states[step.step_id] === "completed")
			.map((step) => step.title) ?? [];

	const persistTitle = (value: string) => {
		if (!record) return;
		const nextTitle = value.trim() || defaultTitle(record);
		setTitle(nextTitle);
		void saveRecordTitle(record.record_id, nextTitle).catch((error: unknown) =>
			console.error(error),
		);
	};

	const returnFromRecord = () => {
		if (archiveRecord) router.back();
		else router.replace({ pathname: "/", params: { skipIntro: "1" } });
	};

	if (loading) {
		return (
			<View style={styles.stateScreen}>
				<Text style={styles.stateText}>{FLOW_COPY.loadingRecord}</Text>
			</View>
		);
	}
	if (!record) {
		return (
			<View style={styles.stateScreen}>
				<Text style={styles.stateText}>
					{message || FLOW_COPY.recordNotFound}
				</Text>
				<Pressable
					style={styles.secondaryButton}
					onPress={returnFromRecord}
				>
					<Text style={styles.secondaryText}>
						{archiveRecord
							? FLOW_COPY.recordFinishToday
							: FLOW_COPY.recordReturnHome}
					</Text>
				</Pressable>
			</View>
		);
	}

	return (
		<>
		<ScrollView
			contentContainerStyle={[
				styles.container,
				{
					paddingTop: contentTopPadding,
					paddingHorizontal: compact ? 18 : 24,
					paddingBottom: compact ? 12 : 18,
				},
			]}
		>
			{!archiveRecord ? (
				<View style={styles.heading}>
					<Text variant="encouragement"
						style={[styles.titleHeading, compact && styles.compactTitleHeading]}
					>
						{FLOW_COPY.recordTitle}
					</Text>
					<Text style={styles.description}>{FLOW_COPY.recordDescription}</Text>
				</View>
			) : null}
			<View style={styles.captureArea}>
				<View style={[styles.recordCard, compact && styles.compactRecordCard]}>
					{!archiveRecord ? (
						<Text style={styles.eyebrow}>{FLOW_COPY.myRecord}</Text>
					) : null}
					<View style={styles.logTitleRow}>
						<TextInput
							accessibilityLabel={FLOW_COPY.logTitleAccessibility}
							value={title}
							onChangeText={setTitle}
							onContentSizeChange={({ nativeEvent }) =>
								setTitleInputWidth(nativeEvent.contentSize.width)
							}
							onEndEditing={({ nativeEvent }) =>
								persistTitle(nativeEvent.text)
							}
							style={[
								styles.logTitle,
								compact && styles.compactLogTitle,
								titleInputWidth > 0 && { width: titleInputWidth },
							]}
							maxLength={40}
							returnKeyType="done"
							blurOnSubmit
						/>
						<Text style={styles.editPencil} accessible={false}>
							✏️
						</Text>
					</View>
					<Text style={styles.areaName}>{record.confirmed_area_name}</Text>
					<View style={styles.photoRow}>
						<Pressable
							style={[styles.photoButton, { height: photoHeight }]}
							onPress={() =>
								setExpandedPhoto({
									uri: record.before_photo_uri,
									label: FLOW_COPY.before,
								})
							}
							accessibilityRole="button"
							accessibilityLabel={`${FLOW_COPY.before} 사진 크게 보기`}
						>
							<Image
								source={{ uri: record.before_photo_uri }}
								style={styles.photoImage}
								resizeMode="cover"
							/>
						</Pressable>
						{record.analysis_status === "ok" && record.after_photo_uri ? (
							<Pressable
								style={[styles.photoButton, { height: photoHeight }]}
								onPress={() =>
									setExpandedPhoto({
										uri: record.after_photo_uri ?? "",
										label: FLOW_COPY.after,
									})
								}
								accessibilityRole="button"
								accessibilityLabel={`${FLOW_COPY.after} 사진 크게 보기`}
							>
								<Image
									source={{ uri: record.after_photo_uri }}
									style={styles.photoImage}
									resizeMode="cover"
								/>
							</Pressable>
						) : (
							<View
								style={[
									styles.photoButton,
									styles.noAfterPhoto,
									{ height: photoHeight },
								]}
							/>
						)}
					</View>
					<View style={[styles.stats, compact && styles.compactStats]}>
						<View
							style={[
								styles.percentCircle,
								compact && styles.compactPercentCircle,
							]}
						>
							<Text style={styles.percent}>
								{percent === null
									? FLOW_COPY.noApplicableMissions
									: `${percent}%`}
							</Text>
							<Text style={styles.percentCaption}>
								{percent === null ? "" : FLOW_COPY.stepCompletion}
							</Text>
						</View>
						<View style={styles.stepStats}>
							<Text style={styles.stepCount}>
								{counts?.effective
									? GUIDE_COPY.finishedStepCount(
											counts.completed,
											counts.effective,
										)
									: FLOW_COPY.noApplicableMissions}
							</Text>
							{counts?.effective &&
							counts.completed === counts.effective ? (
								<Text style={styles.caption}>{FLOW_COPY.allStepsDone}</Text>
							) : null}
							{session ? (
								<Text style={styles.elapsed}>
									◷ {FLOW_COPY.elapsedMinutes(minutes)}
								</Text>
							) : null}
						</View>
					</View>
					<View style={styles.divider} />
					<Text style={styles.sectionTitle}>{FLOW_COPY.todayLog}</Text>
					{completedTitles.length ? (
						completedTitles.map((stepTitle) => (
							<View key={stepTitle} style={styles.stepRow}>
								<View style={styles.check}>
									<Text style={styles.checkmark}>✓</Text>
								</View>
								<Text style={styles.stepText}>{stepTitle}</Text>
							</View>
						))
					) : (
						<Text style={styles.noSteps}>
							{record.analysis_status === "no_target"
								? ANALYSIS_COPY.noTarget
								: FLOW_COPY.noSteps}
						</Text>
					)}
					<View style={styles.recordFooter}>
						<Text style={styles.footerText}>{FLOW_COPY.allDone}</Text>
					</View>
				</View>
			</View>
			{message ? <Text style={styles.message}>{message}</Text> : null}
			<Pressable
				style={[
					styles.secondaryButton,
					compact && styles.compactSecondaryButton,
				]}
				onPress={returnFromRecord}
			>
				<Text style={styles.secondaryText}>
					{archiveRecord
						? FLOW_COPY.recordFinishToday
						: FLOW_COPY.recordReturnHome}
				</Text>
			</Pressable>
		</ScrollView>
		<AppModal
			visible={expandedPhoto !== null}
			transparent
			animationType="fade"
			statusBarTranslucent
			onRequestClose={() => setExpandedPhoto(null)}
		>
			<Pressable
				style={styles.photoModal}
				onPress={() => setExpandedPhoto(null)}
				accessibilityRole="button"
				accessibilityLabel="확대 사진 닫기"
			>
				<Text style={styles.modalLabel}>{expandedPhoto?.label}</Text>
				{expandedPhoto ? (
					<Image
						source={{ uri: expandedPhoto.uri }}
						style={styles.expandedImage}
						resizeMode="contain"
						pointerEvents="none"
					/>
				) : null}
				<View style={styles.closeButton} pointerEvents="none">
					<Text style={styles.closeButtonText}>×</Text>
				</View>
			</Pressable>
		</AppModal>
		</>
	);
}

const styles = StyleSheet.create({
	stateScreen: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 24,
		gap: 18,
		backgroundColor: "#FFF9F0",
	},
	stateText: { color: "#117354", fontSize: 16, textAlign: "center" },
	container: {
		flexGrow: 1,
		backgroundColor: "#FFF9F0",
		justifyContent: "flex-start",
	},
	heading: { marginBottom: 8 },
	titleHeading: {
		fontSize: 22,
		lineHeight: 29,
		color: "#117354",
	},
	compactTitleHeading: { fontSize: 19, lineHeight: 25 },
	description: { fontSize: 12, color: "#697D70", marginTop: 3 },
	captureArea: { width: "100%" },
	recordCard: {
		marginHorizontal: -8,
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#FFFFFF",
		overflow: "hidden",
		paddingHorizontal: 12,
		paddingTop: 14,
	},
	compactRecordCard: {
		marginHorizontal: -2,
		borderRadius: 19,
		paddingHorizontal: 12,
		paddingTop: 10,
	},
	eyebrow: { color: "#697D70", fontSize: 11 },
	logTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginTop: 3,
		marginBottom: 3,
	},
	logTitle: {
		flexShrink: 1,
		color: "#117354",
		fontSize: 19,
		lineHeight: 25,
		fontWeight: "700",
		padding: 0,
	},
	editPencil: {
		fontSize: 13,
		lineHeight: 18,
		transform: [{ scaleX: -1 }],
	},
	compactLogTitle: {
		fontSize: 17,
		lineHeight: 22,
	},
	areaName: { color: "#697D70", fontSize: 12, marginBottom: 8 },
	photoRow: { flexDirection: "row", gap: 12 },
	photoButton: {
		flex: 1,
		borderRadius: 14,
		overflow: "hidden",
	},
	photoImage: { width: "100%", height: "100%" },
	noAfterPhoto: {
		backgroundColor: "#F0F8DF",
		alignItems: "center",
		justifyContent: "center",
		padding: 6,
	},
	photoModal: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(0,0,0,0.94)",
		paddingHorizontal: 16,
		paddingVertical: 56,
	},
	modalLabel: {
		position: "absolute",
		top: 54,
		left: 24,
		color: "#FFFFFF",
		fontSize: 16,
		fontWeight: "700",
	},
	expandedImage: { width: "100%", height: "100%" },
	closeButton: {
		position: "absolute",
		top: 42,
		right: 18,
		width: 44,
		height: 44,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 22,
		backgroundColor: "rgba(255,255,255,0.16)",
	},
	closeButtonText: { color: "#FFFFFF", fontSize: 32, lineHeight: 36 },
	stats: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		marginVertical: 10,
	},
	compactStats: { gap: 10, marginVertical: 6 },
	percentCircle: {
		width: 84,
		height: 84,
		borderWidth: 6,
		borderColor: "#117354",
		borderRadius: 42,
		alignItems: "center",
		justifyContent: "center",
		padding: 4,
	},
	compactPercentCircle: {
		width: 70,
		height: 70,
		borderWidth: 5,
		borderRadius: 35,
	},
	percent: {
		color: "#117354",
		fontSize: 17,
		fontWeight: "700",
		textAlign: "center",
	},
	percentCaption: { color: "#697D70", fontSize: 10, marginTop: 1 },
	stepStats: {
		flex: 1,
		paddingLeft: 14,
		borderLeftWidth: 1,
		borderColor: "#D7E5DA",
	},
	stepCount: { color: "#117354", fontSize: 19, fontWeight: "700" },
	caption: { color: "#697D70", fontSize: 11, marginTop: 3 },
	elapsed: { color: "#117354", fontSize: 12, fontWeight: "600", marginTop: 5 },
	divider: { height: 1, backgroundColor: "#D7E5DA", marginBottom: 8 },
	sectionTitle: { color: "#697D70", fontSize: 11, marginBottom: 3 },
	stepRow: {
		minHeight: 25,
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderBottomWidth: 1,
		borderBottomColor: "#E0E9E2",
	},
	check: {
		width: 17,
		height: 17,
		borderRadius: 9,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#117354",
	},
	checkmark: { color: "white", fontSize: 12, fontWeight: "700" },
	stepText: { color: "#365344", fontSize: 12, flex: 1 },
	noSteps: { color: "#697D70", fontSize: 11, paddingVertical: 6 },
	recordFooter: {
		marginHorizontal: -12,
		marginTop: 6,
		paddingVertical: 7,
		alignItems: "center",
		backgroundColor: "#FFF0D6",
	},
	footerText: { color: "#117354", fontSize: 12, fontWeight: "600" },
	message: {
		color: "#117354",
		textAlign: "center",
		fontSize: 11,
		marginTop: 3,
	},
	secondaryButton: {
		alignItems: "center",
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#D8E5CE",
		borderRadius: 22,
		borderBottomWidth: 4,
		borderBottomColor: "#C7DACB",
		paddingVertical: 11,
		marginTop: 6,
	},
	compactSecondaryButton: { paddingVertical: 8, marginTop: 5 },
	secondaryText: { color: "#56805E", fontSize: 13, fontWeight: "600" },
});
