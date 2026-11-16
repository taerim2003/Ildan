import { Asset, requestPermissionsAsync } from "expo-media-library";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Image,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import { getCleanSession } from "../lib/db/sessions";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import type { CleanSession } from "../types/cleanSession";

function firstParam(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function CleaningRecord() {
	const params = useLocalSearchParams<{ id?: string | string[] }>();
	const id = firstParam(params.id);
	const imageRef = useRef<ViewShotRef>(null);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [loading, setLoading] = useState(true);
	const [savingImage, setSavingImage] = useState(false);
	const [message, setMessage] = useState("");
	const [loadedPhotos, setLoadedPhotos] = useState(0);

	useEffect(() => {
		let active = true;
		getCleanSession(id)
			.then((saved) => {
				if (active) setSession(saved);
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

	const saveImage = async () => {
		if (!session || savingImage || !imageRef.current) return;
		setSavingImage(true);
		setMessage("");
		try {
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
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>{FLOW_COPY.recordTitle}</Text>
			<Text style={styles.description}>{FLOW_COPY.recordDescription}</Text>
			<ViewShot
				ref={imageRef}
				options={{ format: "png", quality: 1 }}
				style={styles.captureArea}
			>
				<View style={styles.recordCard}>
					<Text style={styles.eyebrow}>{FLOW_COPY.myRecord}</Text>
					<Text style={styles.logTitle}>{FLOW_COPY.logTitle}</Text>
					<Text style={styles.areaName}>{GUIDE_COPY.areas[session.area]}</Text>
					<View style={styles.photoRow}>
						<Image
							source={{ uri: session.beforePhotoUri }}
							style={styles.photo}
							resizeMode="cover"
							onLoadEnd={() => setLoadedPhotos((value) => value + 1)}
						/>
						<Image
							source={{ uri: session.afterPhotoUri }}
							style={styles.photo}
							resizeMode="cover"
							onLoadEnd={() => setLoadedPhotos((value) => value + 1)}
						/>
					</View>
					<View style={styles.stats}>
						<View style={styles.percentCircle}>
							<Text style={styles.percent}>{percent}%</Text>
							<Text style={styles.percentCaption}>
								{FLOW_COPY.stepCompletion}
							</Text>
						</View>
						<View style={styles.stepStats}>
							<Text style={styles.stepCount}>
								{FLOW_COPY.stepCount(
									session.completedStepTitles.length,
									session.totalSteps,
								)}
							</Text>
							<Text style={styles.caption}>{FLOW_COPY.completed}</Text>
							<Text style={styles.elapsed}>
								◷ {FLOW_COPY.elapsedMinutes(minutes)}
							</Text>
						</View>
					</View>
					<View style={styles.divider} />
					<Text style={styles.sectionTitle}>{FLOW_COPY.todayLog}</Text>
					{session.completedStepTitles.map((title) => (
						<View key={title} style={styles.stepRow}>
							<View style={styles.check}>
								<Text style={styles.checkmark}>✓</Text>
							</View>
							<Text style={styles.stepText}>{title}</Text>
						</View>
					))}
					{session.completedStepTitles.length === 0 ? (
						<Text style={styles.noSteps}>{FLOW_COPY.noSteps}</Text>
					) : null}
					<View style={styles.recordFooter}>
						<Text style={styles.footerText}>{FLOW_COPY.allDone}</Text>
					</View>
				</View>
			</ViewShot>
			{message ? <Text style={styles.message}>{message}</Text> : null}
			<Pressable
				style={[
					styles.primaryButton,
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
				style={styles.secondaryButton}
				onPress={() => router.push("/records")}
			>
				<Text style={styles.secondaryText}>{FLOW_COPY.openRecords}</Text>
			</Pressable>
			<Pressable
				style={styles.finishButton}
				onPress={() => router.replace("/")}
			>
				<Text style={styles.secondaryText}>{FLOW_COPY.finishToday}</Text>
			</Pressable>
		</ScrollView>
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
		flexGrow: 1,
		padding: 24,
		paddingTop: 56,
		backgroundColor: "#F7FAF7",
	},
	title: { fontSize: 24, lineHeight: 33, fontWeight: "700", color: "#117354" },
	description: {
		fontSize: 14,
		color: "#697D70",
		marginTop: 10,
		marginBottom: 20,
	},
	captureArea: { width: "100%" },
	recordCard: {
		borderRadius: 24,
		borderWidth: 1,
		borderColor: "#D7E5DA",
		backgroundColor: "#FBFDFB",
		overflow: "hidden",
		paddingHorizontal: 20,
		paddingTop: 20,
	},
	eyebrow: { color: "#697D70", fontSize: 12 },
	logTitle: {
		color: "#117354",
		fontSize: 21,
		fontWeight: "700",
		marginTop: 5,
		marginBottom: 18,
	},
	areaName: {
		color: "#697D70",
		fontSize: 13,
		marginTop: -12,
		marginBottom: 14,
	},
	photoRow: { flexDirection: "row", gap: 10 },
	photo: { flex: 1, height: 128 },
	stats: {
		flexDirection: "row",
		alignItems: "center",
		gap: 20,
		marginVertical: 20,
	},
	percentCircle: {
		width: 96,
		height: 96,
		borderWidth: 7,
		borderColor: "#117354",
		borderRadius: 48,
		alignItems: "center",
		justifyContent: "center",
	},
	percent: { color: "#117354", fontSize: 21, fontWeight: "700" },
	percentCaption: { color: "#697D70", fontSize: 10, marginTop: 2 },
	stepStats: {
		flex: 1,
		paddingLeft: 18,
		borderLeftWidth: 1,
		borderColor: "#D7E5DA",
	},
	stepCount: { color: "#117354", fontSize: 22, fontWeight: "700" },
	caption: { color: "#697D70", fontSize: 12, marginTop: 5 },
	elapsed: { color: "#117354", fontSize: 14, fontWeight: "600", marginTop: 8 },
	divider: { height: 1, backgroundColor: "#D7E5DA", marginBottom: 16 },
	sectionTitle: { color: "#697D70", fontSize: 13, marginBottom: 8 },
	stepRow: {
		minHeight: 40,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderBottomWidth: 1,
		borderBottomColor: "#E0E9E2",
	},
	check: {
		width: 22,
		height: 22,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#117354",
	},
	checkmark: { color: "white", fontSize: 14, fontWeight: "700" },
	stepText: { color: "#365344", fontSize: 13, flex: 1 },
	noSteps: { color: "#697D70", fontSize: 13, paddingVertical: 16 },
	recordFooter: {
		marginHorizontal: -20,
		marginTop: 14,
		paddingVertical: 13,
		alignItems: "center",
		backgroundColor: "#EAF2EC",
	},
	footerText: { color: "#117354", fontSize: 14, fontWeight: "600" },
	message: {
		color: "#117354",
		textAlign: "center",
		fontSize: 13,
		marginTop: 12,
	},
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#117354",
		borderRadius: 16,
		paddingVertical: 16,
		marginTop: 16,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	secondaryButton: {
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 16,
		paddingVertical: 15,
		marginTop: 10,
	},
	secondaryText: { color: "#117354", fontSize: 14, fontWeight: "600" },
	finishButton: { alignItems: "center", paddingVertical: 12, marginTop: 4 },
	disabled: { opacity: 0.65 },
});
