import { Asset, requestPermissionsAsync } from "expo-media-library";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	Image,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	useWindowDimensions,
	View,
} from "react-native";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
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
	const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
	const recordId = param(params.sessionId);
	const imageRef = useRef<ViewShotRef>(null);
	const { height } = useWindowDimensions();
	const compact = height < 760;
	const photoHeight = Math.max(
		70,
		Math.min(compact ? 90 : 112, height * 0.135),
	);
	const [record, setRecord] = useState<CleanRecord | null>(null);
	const [title, setTitle] = useState("");
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState("");
	const [loadedPhotos, setLoadedPhotos] = useState(0);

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

	const saveImage = async () => {
		if (!record || saving || !imageRef.current) return;
		setSaving(true);
		setMessage("");
		try {
			const recordTitle = title.trim() || defaultTitle(record);
			setTitle(recordTitle);
			await saveRecordTitle(record.record_id, recordTitle);
			const uri = await imageRef.current.capture();
			if (Platform.OS === "web") {
				const link = document.createElement("a");
				link.href = uri;
				link.download = `ssukssak-record-${record.captured_at.slice(0, 10)}.png`;
				link.click();
			} else {
				const permission = await requestPermissionsAsync(true, ["photo"]);
				if (permission.status !== "granted") {
					setMessage(FLOW_COPY.imagePermissionDenied);
					return;
				}
				await Asset.create(uri);
			}
			setMessage(FLOW_COPY.imageSaved);
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.imageSaveFailed);
		} finally {
			setSaving(false);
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
			style={[
				styles.container,
				{
					paddingTop: compact ? 18 : 28,
					paddingHorizontal: compact ? 18 : 24,
					paddingBottom: compact ? 12 : 18,
				},
			]}
		>
			<View style={styles.heading}>
				<Text
					style={[styles.titleHeading, compact && styles.compactTitleHeading]}
				>
					{FLOW_COPY.recordTitle}
				</Text>
				<Text style={styles.description}>{FLOW_COPY.recordDescription}</Text>
			</View>
			<ViewShot
				ref={imageRef}
				options={{ format: "png", quality: 1 }}
				style={styles.captureArea}
			>
				<View style={[styles.recordCard, compact && styles.compactRecordCard]}>
					<Text style={styles.eyebrow}>{FLOW_COPY.myRecord}</Text>
					<TextInput
						accessibilityLabel={FLOW_COPY.logTitleAccessibility}
						value={title}
						onChangeText={setTitle}
						onEndEditing={({ nativeEvent }) => persistTitle(nativeEvent.text)}
						style={[styles.logTitle, compact && styles.compactLogTitle]}
						maxLength={40}
						returnKeyType="done"
						blurOnSubmit
					/>
					<Text style={styles.areaName}>{record.confirmed_area_name}</Text>
					<View style={styles.photoRow}>
						<Image
							source={{ uri: record.before_photo_uri }}
							style={[styles.photo, { height: photoHeight }]}
							resizeMode="cover"
							onLoadEnd={() => setLoadedPhotos((n) => n + 1)}
						/>
						{record.analysis_status === "ok" && record.after_photo_uri ? (
							<Image
								source={{ uri: record.after_photo_uri }}
								style={[styles.photo, { height: photoHeight }]}
								resizeMode="cover"
								onLoadEnd={() => setLoadedPhotos((n) => n + 1)}
							/>
						) : (
							<View
								style={[
									styles.photo,
									styles.noAfterPhoto,
									{ height: photoHeight },
								]}
							>
								<Text style={styles.noAfterText}>{ANALYSIS_COPY.noTarget}</Text>
							</View>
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
			</ViewShot>
			{message ? <Text style={styles.message}>{message}</Text> : null}
			<Pressable
				style={[
					styles.primaryButton,
					compact && styles.compactButton,
					(saving || loadedPhotos < 1) && styles.disabled,
				]}
				onPress={() => void saveImage()}
				disabled={saving || loadedPhotos < 1}
			>
				<Text style={styles.primaryText}>
					{saving ? FLOW_COPY.savingImage : FLOW_COPY.saveImage}
				</Text>
			</Pressable>
			<Pressable
				style={[
					styles.secondaryButton,
					compact && styles.compactSecondaryButton,
				]}
				onPress={() =>
					router.replace({ pathname: "/", params: { skipIntro: "1" } })
				}
			>
				<Text style={styles.secondaryText}>{FLOW_COPY.recordFinishToday}</Text>
			</Pressable>
		</View>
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
	container: { flex: 1, backgroundColor: "#FFF9F0", justifyContent: "center" },
	heading: { marginBottom: 8 },
	titleHeading: {
		fontSize: 22,
		lineHeight: 29,
		fontWeight: "700",
		color: "#117354",
	},
	compactTitleHeading: { fontSize: 19, lineHeight: 25 },
	description: { fontSize: 12, color: "#697D70", marginTop: 3 },
	captureArea: { width: "100%" },
	recordCard: {
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#FFFFFF",
		overflow: "hidden",
		paddingHorizontal: 18,
		paddingTop: 14,
	},
	compactRecordCard: {
		borderRadius: 19,
		paddingHorizontal: 14,
		paddingTop: 10,
	},
	eyebrow: { color: "#697D70", fontSize: 11 },
	logTitle: {
		color: "#117354",
		fontSize: 19,
		lineHeight: 25,
		fontWeight: "700",
		padding: 0,
		marginTop: 3,
		marginBottom: 3,
	},
	compactLogTitle: {
		fontSize: 17,
		lineHeight: 22,
		marginTop: 1,
		marginBottom: 1,
	},
	areaName: { color: "#697D70", fontSize: 12, marginBottom: 8 },
	photoRow: { flexDirection: "row", gap: 8 },
	photo: { flex: 1 },
	noAfterPhoto: {
		backgroundColor: "#F0F8DF",
		alignItems: "center",
		justifyContent: "center",
		padding: 6,
	},
	noAfterText: { color: "#697D70", fontSize: 10, textAlign: "center" },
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
		marginHorizontal: -14,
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
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#55A96D",
		borderRadius: 22,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
		paddingVertical: 12,
		marginTop: 8,
	},
	compactButton: { paddingVertical: 10, marginTop: 6 },
	primaryText: { color: "white", fontSize: 14, fontWeight: "600" },
	secondaryButton: {
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#D8E5CE",
		borderRadius: 22,
		paddingVertical: 11,
		marginTop: 6,
	},
	compactSecondaryButton: { paddingVertical: 8, marginTop: 5 },
	secondaryText: { color: "#56805E", fontSize: 13, fontWeight: "600" },
	disabled: { opacity: 0.65 },
});
