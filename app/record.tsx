import { Asset, requestPermissionsAsync } from "expo-media-library";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Image,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
	useWindowDimensions,
} from "react-native";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import {
	getCleanSession,
	getCleanSessionTitle,
	saveCleanSessionTitle,
} from "../lib/db/sessions";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import type { CleanSession } from "../types/cleanSession";

function firstParam(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function getDefaultTitle(session: CleanSession): string {
	const date = new Date(session.createdAt);
	return FLOW_COPY.logTitleForDate(
		date.getFullYear(),
		date.getMonth() + 1,
		date.getDate(),
	);
}

export default function CleaningRecord() {
	const params = useLocalSearchParams<{ id?: string | string[] }>();
	const id = firstParam(params.id);
	const imageRef = useRef<ViewShotRef>(null);
	const { height } = useWindowDimensions();
	const compact = height < 760;
	const photoHeight = Math.max(
		70,
		Math.min(compact ? 88 : 112, height * 0.135),
	);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [recordTitle, setRecordTitle] = useState("");
	const [loading, setLoading] = useState(true);
	const [savingImage, setSavingImage] = useState(false);
	const [message, setMessage] = useState("");
	const [loadedPhotos, setLoadedPhotos] = useState(0);

	useEffect(() => {
		let active = true;
		getCleanSession(id)
			.then(async (saved) => {
				if (!active) return;
				setSession(saved);
				if (saved) {
					const savedTitle = await getCleanSessionTitle(saved.id);
					if (active) setRecordTitle(savedTitle ?? getDefaultTitle(saved));
				}
			})
			.catch((error: unknown) => {
				console.error(error);
				if (active) setMessage(FLOW_COPY.recordNotFound);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [id]);

	const persistTitle = (value: string) => {
		if (!session) return;
		const nextTitle = value.trim() || getDefaultTitle(session);
		setRecordTitle(nextTitle);
		void saveCleanSessionTitle(session.id, nextTitle).catch((error: unknown) =>
			console.error(error),
		);
	};

	const saveImage = async () => {
		if (!session || savingImage || !imageRef.current) return;
		setSavingImage(true);
		setMessage("");
		try {
			const title = recordTitle.trim() || getDefaultTitle(session);
			setRecordTitle(title);
			await saveCleanSessionTitle(session.id, title);
			const uri = await imageRef.current.capture();
			if (Platform.OS === "web") {
				const link = document.createElement("a");
				link.href = uri;
				link.download = `ssukssak-record-${session.createdAt.slice(0, 10)}.png`;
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
			setSavingImage(false);
		}
	};

	if (loading) {
		return (
			<View style={styles.stateScreen}>
				<Text style={styles.stateText}>{FLOW_COPY.loadingRecord}</Text>
			</View>
		);
	}
	if (!session) {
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

	const minutes = Math.max(1, Math.round(session.elapsedSeconds / 60));
	const percent = session.totalSteps
		? Math.round(
				(session.completedStepTitles.length / session.totalSteps) * 100,
			)
		: 0;

	return (
		<View
			style={[
				styles.container,
				{
					paddingTop: compact ? 20 : 30,
					paddingBottom: compact ? 12 : 18,
					paddingHorizontal: compact ? 18 : 24,
				},
			]}
		>
			<View style={styles.heading}>
				<Text style={[styles.title, compact && styles.compactTitle]}>
					{FLOW_COPY.recordTitle}
				</Text>
				<Text style={[styles.description, compact && styles.compactDescription]}>
					{FLOW_COPY.recordDescription}
				</Text>
			</View>
			<ViewShot
				ref={imageRef}
				options={{ format: "png", quality: 1 }}
				style={styles.captureArea}
			>
				<View
					style={[
						styles.recordCard,
						compact && styles.compactRecordCard,
					]}
				>
					<Text style={styles.eyebrow}>{FLOW_COPY.myRecord}</Text>
					<TextInput
						accessibilityLabel={FLOW_COPY.logTitleAccessibility}
						value={recordTitle}
						onChangeText={setRecordTitle}
						onEndEditing={({ nativeEvent }) =>
							persistTitle(nativeEvent.text)
						}
						style={[styles.logTitle, compact && styles.compactLogTitle]}
						maxLength={40}
						returnKeyType="done"
						blurOnSubmit
					/>
					<Text style={[styles.areaName, compact && styles.compactAreaName]}>
						{GUIDE_COPY.areas[session.area]}
					</Text>
					<View style={[styles.photoRow, compact && styles.compactPhotoRow]}>
						<Image
							source={{ uri: session.beforePhotoUri }}
							style={[styles.photo, { height: photoHeight }]}
							resizeMode="cover"
							onLoadEnd={() => setLoadedPhotos((value) => value + 1)}
						/>
						<Image
							source={{ uri: session.afterPhotoUri }}
							style={[styles.photo, { height: photoHeight }]}
							resizeMode="cover"
							onLoadEnd={() => setLoadedPhotos((value) => value + 1)}
						/>
					</View>
					<View style={[styles.stats, compact && styles.compactStats]}>
						<View
							style={[
								styles.percentCircle,
								compact && styles.compactPercentCircle,
							]}
						>
							<Text style={[styles.percent, compact && styles.compactPercent]}>
								{percent}%
							</Text>
							<Text style={styles.percentCaption}>
								{FLOW_COPY.stepCompletion}
							</Text>
						</View>
						<View style={[styles.stepStats, compact && styles.compactStepStats]}>
							<Text
								style={[styles.stepCount, compact && styles.compactStepCount]}
							>
								{FLOW_COPY.stepCount(
									session.completedStepTitles.length,
									session.totalSteps,
								)}
							</Text>
							<Text style={[styles.caption, compact && styles.compactCaption]}>
								{FLOW_COPY.allStepsDone}
							</Text>
							<Text style={[styles.elapsed, compact && styles.compactElapsed]}>
								◷ {FLOW_COPY.elapsedMinutes(minutes)}
							</Text>
						</View>
					</View>
					<View style={[styles.divider, compact && styles.compactDivider]} />
					<Text
						style={[styles.sectionTitle, compact && styles.compactSectionTitle]}
					>
						{FLOW_COPY.todayLog}
					</Text>
					{session.completedStepTitles.map((title) => (
						<View
							key={title}
							style={[styles.stepRow, compact && styles.compactStepRow]}
						>
							<View style={[styles.check, compact && styles.compactCheck]}>
								<Text style={styles.checkmark}>✓</Text>
							</View>
							<Text style={styles.stepText}>{title}</Text>
						</View>
					))}
					{session.completedStepTitles.length === 0 ? (
						<Text style={[styles.noSteps, compact && styles.compactNoSteps]}>
							{FLOW_COPY.noSteps}
						</Text>
					) : null}
					<View
						style={[styles.recordFooter, compact && styles.compactRecordFooter]}
					>
						<Text style={styles.footerText}>{FLOW_COPY.allDone}</Text>
					</View>
				</View>
			</ViewShot>
			{message ? (
				<Text style={[styles.message, compact && styles.compactMessage]}>
					{message}
				</Text>
			) : null}
			<Pressable
				style={[
					styles.primaryButton,
					compact && styles.compactButton,
					(savingImage || loadedPhotos < 2) && styles.disabled,
				]}
				onPress={() => void saveImage()}
				disabled={savingImage || loadedPhotos < 2}
			>
				<Text style={styles.primaryText}>
					{savingImage ? FLOW_COPY.savingImage : FLOW_COPY.saveImage}
				</Text>
			</Pressable>
			<Pressable
				style={[
					styles.secondaryButton,
					compact && styles.compactSecondaryButton,
				]}
				onPress={() => router.replace("/")}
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
		backgroundColor: "#F7FAF7",
	},
	stateText: { color: "#117354", fontSize: 16, textAlign: "center" },
	container: {
		flex: 1,
		backgroundColor: "#F7FAF7",
		justifyContent: "center",
	},
	heading: { marginBottom: 10 },
	title: { fontSize: 22, lineHeight: 29, fontWeight: "700", color: "#117354" },
	compactTitle: { fontSize: 19, lineHeight: 25 },
	description: { fontSize: 13, color: "#697D70", marginTop: 4 },
	compactDescription: { fontSize: 12, marginTop: 2 },
	captureArea: { width: "100%" },
	recordCard: {
		borderRadius: 22,
		borderWidth: 1,
		borderColor: "#D7E5DA",
		backgroundColor: "#FBFDFB",
		overflow: "hidden",
		paddingHorizontal: 18,
		paddingTop: 15,
	},
	compactRecordCard: { borderRadius: 19, paddingHorizontal: 14, paddingTop: 11 },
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
	compactLogTitle: { fontSize: 17, lineHeight: 22, marginTop: 1, marginBottom: 1 },
	areaName: { color: "#697D70", fontSize: 12, marginBottom: 9 },
	compactAreaName: { fontSize: 11, marginBottom: 6 },
	photoRow: { flexDirection: "row", gap: 10 },
	compactPhotoRow: { gap: 7 },
	photo: { flex: 1 },
	stats: {
		flexDirection: "row",
		alignItems: "center",
		gap: 16,
		marginVertical: 12,
	},
	compactStats: { gap: 12, marginVertical: 7 },
	percentCircle: {
		width: 86,
		height: 86,
		borderWidth: 6,
		borderColor: "#117354",
		borderRadius: 43,
		alignItems: "center",
		justifyContent: "center",
	},
	compactPercentCircle: { width: 72, height: 72, borderWidth: 5, borderRadius: 36 },
	percent: { color: "#117354", fontSize: 20, fontWeight: "700" },
	compactPercent: { fontSize: 17 },
	percentCaption: { color: "#697D70", fontSize: 10, marginTop: 1 },
	stepStats: {
		flex: 1,
		paddingLeft: 16,
		borderLeftWidth: 1,
		borderColor: "#D7E5DA",
	},
	compactStepStats: { paddingLeft: 12 },
	stepCount: { color: "#117354", fontSize: 21, fontWeight: "700" },
	compactStepCount: { fontSize: 18 },
	caption: { color: "#697D70", fontSize: 12, marginTop: 3 },
	compactCaption: { fontSize: 11, marginTop: 1 },
	elapsed: { color: "#117354", fontSize: 13, fontWeight: "600", marginTop: 6 },
	compactElapsed: { fontSize: 12, marginTop: 3 },
	divider: { height: 1, backgroundColor: "#D7E5DA", marginBottom: 11 },
	compactDivider: { marginBottom: 7 },
	sectionTitle: { color: "#697D70", fontSize: 12, marginBottom: 5 },
	compactSectionTitle: { fontSize: 11, marginBottom: 3 },
	stepRow: {
		minHeight: 32,
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderBottomWidth: 1,
		borderBottomColor: "#E0E9E2",
	},
	compactStepRow: { minHeight: 25, gap: 8 },
	check: {
		width: 20,
		height: 20,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#117354",
	},
	compactCheck: { width: 17, height: 17, borderRadius: 9 },
	checkmark: { color: "white", fontSize: 13, fontWeight: "700" },
	stepText: { color: "#365344", fontSize: 12, flex: 1 },
	noSteps: { color: "#697D70", fontSize: 12, paddingVertical: 10 },
	compactNoSteps: { paddingVertical: 6 },
	recordFooter: {
		marginHorizontal: -18,
		marginTop: 10,
		paddingVertical: 9,
		alignItems: "center",
		backgroundColor: "#EAF2EC",
	},
	compactRecordFooter: { marginHorizontal: -14, marginTop: 6, paddingVertical: 7 },
	footerText: { color: "#117354", fontSize: 13, fontWeight: "600" },
	message: { color: "#117354", textAlign: "center", fontSize: 12, marginTop: 6 },
	compactMessage: { fontSize: 11, marginTop: 3 },
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#117354",
		borderRadius: 15,
		paddingVertical: 13,
		marginTop: 11,
	},
	compactButton: { paddingVertical: 10, marginTop: 7 },
	primaryText: { color: "white", fontSize: 14, fontWeight: "600" },
	secondaryButton: {
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 15,
		paddingVertical: 12,
		marginTop: 8,
	},
	compactSecondaryButton: { paddingVertical: 9, marginTop: 6 },
	secondaryText: { color: "#117354", fontSize: 13, fontWeight: "600" },
	disabled: { opacity: 0.65 },
});
