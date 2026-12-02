import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppModal } from "../components/AppModal";
import { useAppViewport } from "../components/AppViewport";
import { ProgressRing } from "../components/ProgressRing";
import {
	AppText as Text,
	AppTextInput as TextInput,
} from "../components/Typography";
import { saveRecordAfterPhoto } from "../lib/db/recordAfterPhoto";
import { getRecord, getRecordTitle, saveRecordTitle } from "../lib/db/records";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import {
	FLOW_COPY,
	GUIDE_COPY,
	PHOTO_FLOW_COPY,
} from "../lib/plan/photoFlowCopy";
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
	const [photoSourceVisible, setPhotoSourceVisible] = useState(false);
	const [addingPhoto, setAddingPhoto] = useState(false);
	const photoActionBusy = useRef(false);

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
	const completedSteps =
		session?.plan_snapshot?.core_steps.filter(
			(step) => session.step_states[step.step_id] === "completed",
		) ?? [];
	const hasAfterPhoto = Boolean(session?.after_photo_uri);
	const showTasksBesidePhoto = Boolean(session && !hasAfterPhoto);
	const canEditAfterPhoto =
		session?.state === "finished" && (counts?.completed ?? 0) > 0;

	const persistTitle = (value: string) => {
		if (!record) return;
		const nextTitle = value.trim() || defaultTitle(record);
		setTitle(nextTitle);
		void saveRecordTitle(record.record_id, nextTitle).catch((error: unknown) =>
			console.error(error),
		);
	};

	const returnFromRecord = () => {
		if (photoActionBusy.current) return;
		if (archiveRecord) router.back();
		else router.replace({ pathname: "/", params: { skipIntro: "1" } });
	};

	const openPhotoSource = () => {
		if (!session || !canEditAfterPhoto || photoActionBusy.current) return;
		setMessage("");
		setPhotoSourceVisible(true);
	};

	const closePhotoSource = () => {
		if (!photoActionBusy.current) setPhotoSourceVisible(false);
	};

	const takeAfterPhoto = () => {
		if (!session || !canEditAfterPhoto || photoActionBusy.current) return;
		setPhotoSourceVisible(false);
		router.replace({
			pathname: "/camera",
			params: {
				mode: "after",
				sessionId: session.session_id,
				returnTo: "record",
				recordSource: archiveRecord ? "archive" : "completion",
			},
		});
	};

	const chooseAfterPhoto = async () => {
		if (!session || !canEditAfterPhoto || photoActionBusy.current) return;
		photoActionBusy.current = true;
		setAddingPhoto(true);
		setMessage("");
		try {
			// Web에서도 선택 버튼의 사용자 동작 안에서 곧바로 선택기를 연다.
			// 네이티브 선택기가 닫힐 때까지 원래 모달을 유지해 화면 전환 경합을 피한다.
			const selected = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ["images"],
				allowsMultipleSelection: false,
				allowsEditing: false,
				quality: 1,
				exif: false,
			});
			if (selected.canceled) return;
			const uri = selected.assets[0]?.uri;
			if (!uri) throw new Error("선택한 사진을 읽을 수 없습니다.");
			const updated = await saveRecordAfterPhoto(session.session_id, uri);
			setRecord(updated);
		} catch (error) {
			console.error(error);
			setMessage(
				hasAfterPhoto
					? PHOTO_FLOW_COPY.changeAfterPhotoFailed
					: PHOTO_FLOW_COPY.addAfterPhotoFailed,
			);
		} finally {
			photoActionBusy.current = false;
			setAddingPhoto(false);
			setPhotoSourceVisible(false);
		}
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
				<Pressable style={styles.secondaryButton} onPress={returnFromRecord}>
					<Text style={styles.secondaryText}>
						{archiveRecord
							? FLOW_COPY.recordFinishToday
							: FLOW_COPY.recordReturnHome}
					</Text>
				</Pressable>
			</View>
		);
	}
	const completedItems = (
		<View
			style={showTasksBesidePhoto ? styles.sideTasks : styles.completedItems}
		>
			<Text
				style={[
					styles.sectionTitle,
					showTasksBesidePhoto && styles.sideTasksTitle,
				]}
			>
				{FLOW_COPY.todayLog}
			</Text>
			{completedSteps.length ? (
				completedSteps.map((step) => (
					<View
						key={step.step_id}
						style={[styles.stepRow, showTasksBesidePhoto && styles.sideStepRow]}
					>
						<View style={styles.check}>
							<Text style={styles.checkmark}>✓</Text>
						</View>
						<Text style={styles.stepText}>{step.title}</Text>
					</View>
				))
			) : (
				<Text style={styles.noSteps}>
					{record.analysis_status === "no_target"
						? ANALYSIS_COPY.noTarget
						: FLOW_COPY.noSteps}
				</Text>
			)}
		</View>
	);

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
						<Text
							variant="encouragement"
							style={[
								styles.titleHeading,
								compact && styles.compactTitleHeading,
							]}
						>
							{FLOW_COPY.recordTitle}
						</Text>
						<Text style={styles.description}>
							{FLOW_COPY.recordDescription}
						</Text>
					</View>
				) : null}
				<View style={styles.captureArea}>
					<View
						style={[styles.recordCard, compact && styles.compactRecordCard]}
					>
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
								// onEndEditing은 웹에서 불리지 않아 제목이 저장되지 않았다. 입력을 벗어날 때(blur) 저장한다.
								onBlur={() => persistTitle(title)}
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
								style={[
									styles.photoButton,
									showTasksBesidePhoto
										? { minHeight: photoHeight }
										: { height: photoHeight },
								]}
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
									style={StyleSheet.absoluteFill}
									resizeMode="cover"
								/>
								<View style={styles.photoLabel} pointerEvents="none">
									<Text style={styles.photoLabelText}>{FLOW_COPY.before}</Text>
								</View>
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
									<View
										style={[styles.photoLabel, styles.afterPhotoLabel]}
										pointerEvents="none"
									>
										<Text style={styles.photoLabelText}>{FLOW_COPY.after}</Text>
									</View>
								</Pressable>
							) : showTasksBesidePhoto ? (
								completedItems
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
							<ProgressRing
								percent={percent}
								size={compact ? 70 : 84}
								strokeWidth={compact ? 5 : 6}
							>
								<Text style={styles.percent}>
									{percent === null
										? FLOW_COPY.noApplicableMissions
										: `${percent}%`}
								</Text>
								<Text style={styles.percentCaption}>
									{percent === null ? "" : FLOW_COPY.stepCompletion}
								</Text>
							</ProgressRing>
							<View style={styles.stepStats}>
								<Text style={styles.stepCount}>
									{counts?.effective
										? GUIDE_COPY.finishedStepCount(
												counts.completed,
												counts.effective,
											)
										: FLOW_COPY.noApplicableMissions}
								</Text>
								{counts?.effective && counts.completed === counts.effective ? (
									<Text style={styles.caption}>{FLOW_COPY.allStepsDone}</Text>
								) : null}
								{session ? (
									<Text style={styles.elapsed}>
										◷ {FLOW_COPY.elapsedMinutes(minutes)}
									</Text>
								) : null}
							</View>
						</View>
						{!showTasksBesidePhoto ? (
							<>
								<View style={styles.divider} />
								{completedItems}
							</>
						) : null}
						{canEditAfterPhoto ? (
							<Pressable
								style={styles.addAfterPhotoButton}
								onPress={openPhotoSource}
								accessibilityRole="button"
								accessibilityState={{
									disabled: addingPhoto,
									busy: addingPhoto,
								}}
								disabled={addingPhoto}
							>
								<Text style={styles.addAfterPhotoIcon} accessible={false}>
									📷
								</Text>
								<Text style={styles.addAfterPhotoText}>
									{hasAfterPhoto
										? PHOTO_FLOW_COPY.recordAfterPhotoChangeButton
										: PHOTO_FLOW_COPY.recordAfterPhotoButton}
								</Text>
							</Pressable>
						) : null}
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
					disabled={addingPhoto}
				>
					<Text style={styles.secondaryText}>
						{archiveRecord
							? FLOW_COPY.recordFinishToday
							: FLOW_COPY.recordReturnHome}
					</Text>
				</Pressable>
			</ScrollView>
			<AppModal
				visible={photoSourceVisible}
				transparent
				animationType="fade"
				onRequestClose={closePhotoSource}
			>
				<View style={styles.photoSourceBackdrop}>
					<View style={styles.photoSourceCard} accessibilityViewIsModal>
						<Text style={styles.photoSourceTitle}>
							{hasAfterPhoto
								? PHOTO_FLOW_COPY.photoSourceChangeTitle
								: PHOTO_FLOW_COPY.photoSourceTitle}
						</Text>
						<Pressable
							style={styles.photoSourceOption}
							onPress={takeAfterPhoto}
							disabled={addingPhoto}
							accessibilityRole="button"
						>
							<Text style={styles.photoSourceIcon} accessible={false}>
								📷
							</Text>
							<Text style={styles.photoSourceOptionText}>
								{PHOTO_FLOW_COPY.takeAfterPhoto}
							</Text>
						</Pressable>
						<Pressable
							style={styles.photoSourceOption}
							onPress={() => void chooseAfterPhoto()}
							disabled={addingPhoto}
							accessibilityRole="button"
						>
							<Text style={styles.photoSourceIcon} accessible={false}>
								🖼️
							</Text>
							<Text style={styles.photoSourceOptionText}>
								{PHOTO_FLOW_COPY.chooseAfterPhoto}
							</Text>
						</Pressable>
						<Pressable
							style={styles.photoSourceCancel}
							onPress={closePhotoSource}
							disabled={addingPhoto}
							accessibilityRole="button"
						>
							<Text style={styles.photoSourceCancelText}>
								{PHOTO_FLOW_COPY.cancelPhotoSource}
							</Text>
						</Pressable>
					</View>
				</View>
			</AppModal>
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
	photoRow: { flexDirection: "row", alignItems: "stretch", gap: 12 },
	photoButton: {
		flex: 1,
		borderRadius: 14,
		overflow: "hidden",
	},
	photoImage: { width: "100%", height: "100%" },
	photoLabel: {
		position: "absolute",
		top: 8,
		left: 8,
		borderRadius: 99,
		paddingHorizontal: 9,
		paddingVertical: 4,
		backgroundColor: "rgba(55,77,64,0.65)",
	},
	afterPhotoLabel: { backgroundColor: "#55A96D" },
	photoLabelText: {
		color: "#FFFFFF",
		fontSize: 11,
		lineHeight: 16,
		fontWeight: "600",
	},
	completedItems: { width: "100%" },
	sideTasks: {
		flex: 1,
		minWidth: 0,
		padding: 12,
		borderRadius: 16,
		backgroundColor: "#F2F8E8",
	},
	sideTasksTitle: {
		color: "#117354",
		fontSize: 13,
		lineHeight: 20,
		fontWeight: "700",
		marginBottom: 6,
	},
	sideStepRow: { alignItems: "flex-start", paddingVertical: 8, minHeight: 34 },
	addAfterPhotoButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 7,
		minHeight: 44,
		paddingHorizontal: 12,
		paddingVertical: 10,
		marginTop: 12,
		marginBottom: 12,
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#D8E5CE",
		borderRadius: 18,
	},
	addAfterPhotoIcon: { color: "#697D70", fontSize: 17 },
	addAfterPhotoText: {
		flexShrink: 1,
		color: "#56805E",
		fontSize: 12,
		lineHeight: 20,
		textAlign: "center",
	},
	photoSourceBackdrop: {
		flex: 1,
		justifyContent: "center",
		padding: 28,
		backgroundColor: "rgba(24,39,30,0.3)",
	},
	photoSourceCard: {
		padding: 20,
		borderRadius: 24,
		backgroundColor: "#FFFFFF",
	},
	photoSourceTitle: {
		fontSize: 20,
		lineHeight: 28,
		fontWeight: "700",
		color: "#117354",
		textAlign: "center",
		marginBottom: 12,
	},
	photoSourceOption: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderRadius: 18,
		borderWidth: 1,
		borderColor: "#D8E5CE",
		backgroundColor: "#F2F8E8",
		minHeight: 54,
		paddingHorizontal: 16,
		paddingVertical: 14,
		marginTop: 10,
	},
	photoSourceIcon: { fontSize: 20 },
	photoSourceOptionText: {
		flexShrink: 1,
		fontSize: 16,
		lineHeight: 24,
		fontWeight: "600",
		color: "#117354",
	},
	photoSourceCancel: {
		minHeight: 44,
		alignItems: "center",
		justifyContent: "center",
		marginTop: 12,
	},
	photoSourceCancelText: { fontSize: 14, color: "#697D70" },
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
	stepText: { color: "#365344", fontSize: 12, lineHeight: 19, flex: 1 },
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
