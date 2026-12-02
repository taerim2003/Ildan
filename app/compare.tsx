import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AnimatedMascot } from "../components/AnimatedMascot";
import { AppModal } from "../components/AppModal";
import { StepHighlight } from "../components/StepHighlight";
import { AppText as Text } from "../components/Typography";
import { getNickname } from "../lib/db/nickname";
import { getRecord, keepPhoto, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { getCompletionMessage } from "../lib/plan/completionCopy";
import { FLOW_COPY, PHOTO_FLOW_COPY } from "../lib/plan/photoFlowCopy";
import { countSteps, displayCompletionRate } from "../lib/session/progress";
import { getComparisonHighlightBoxes } from "../lib/ui/sessionHighlights";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function ComparePhotos() {
	const params = useLocalSearchParams<{
		sessionId?: string | string[];
		after?: string | string[];
	}>();
	const sessionId = param(params.sessionId);
	const after = param(params.after);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [nickname, setNickname] = useState("");
	const [copyPreferencesLoaded, setCopyPreferencesLoaded] = useState(false);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [expandedPhoto, setExpandedPhoto] = useState<{
		uri: string;
		label: string;
		showHighlights: boolean;
	} | null>(null);

	useEffect(() => {
		let active = true;
		getRecord(sessionId)
			.then(async (record) => {
				if (!active || record?.analysis_status !== "ok") return;
				if (!after) {
					setSession(record);
					return;
				}
				const storedUri = await keepPhoto(after, record.record_id, "after");
				const updated = await updateSession(record.session_id, (current) => ({
					...current,
					after_photo_uri: storedUri,
					after_captured_at: new Date().toISOString(),
					after_photo_status: "captured",
					c_stage: "comparison",
				}));
				if (active) setSession(updated);
			})
			.catch((error: unknown) => {
				console.error(error);
				if (active) setMessage(FLOW_COPY.saveFailed);
			});
		return () => {
			active = false;
		};
	}, [sessionId, after]);

	useEffect(() => {
		let active = true;
		getNickname()
			.then((savedNickname) => {
				if (!active) return;
				setNickname(savedNickname ?? "");
			})
			.catch((error: unknown) => console.error(error))
			.finally(() => active && setCopyPreferencesLoaded(true));
		return () => {
			active = false;
		};
	}, []);

	const completionRate = session
		? displayCompletionRate(countSteps(session))
		: null;

	const openResult = async () => {
		if (!session || busy || !session.after_photo_uri) return;
		setBusy(true);
		try {
			await updateSession(session.session_id, (current) => ({
				...current,
				c_stage: "result",
			}));
			devLog("comparison_confirmed", { session_id: session.session_id });
			router.replace({ pathname: "/result", params: { sessionId } });
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.saveFailed);
		} finally {
			setBusy(false);
		}
	};

	if (!session || !copyPreferencesLoaded) {
		return (
			<View style={styles.loading}>
				<View style={styles.loadingContent}>
					<AnimatedMascot
						pose="sweep"
						style={styles.loadingMascot}
						accessible={false}
					/>
					<Text style={styles.loadingMessage}>
						{message || FLOW_COPY.loadingRecord}
					</Text>
				</View>
			</View>
		);
	}
	const completionMessage = getCompletionMessage(
		nickname,
		completionRate,
		session.session_id,
		"compare",
	);
	const comparisonBoxes = getComparisonHighlightBoxes(session);

	return (
		<>
			<ScrollView contentContainerStyle={styles.container}>
				<Text variant="encouragement" style={styles.title}>
					{completionMessage}
				</Text>
				<Text style={styles.description}>{FLOW_COPY.compareDescription}</Text>
				<View style={styles.comparisonCard}>
					<View style={styles.imageColumn}>
						<View style={[styles.labelPill, styles.beforePill]}>
							<Text style={styles.label}>☁ {FLOW_COPY.before}</Text>
						</View>
						<Pressable
							style={({ pressed }) => [
								styles.imageButton,
								pressed && styles.imagePressed,
							]}
							onPress={() =>
								setExpandedPhoto({
									uri: session.before_photo_uri,
									label: FLOW_COPY.before,
									showHighlights: true,
								})
							}
							accessibilityRole="button"
							accessibilityLabel={`${FLOW_COPY.before} 사진 크게 보기`}
						>
							<View style={styles.image} pointerEvents="none">
								<Image
									source={{ uri: session.before_photo_uri }}
									style={styles.image}
									resizeMode="contain"
								/>
								<StepHighlight
									boxes={comparisonBoxes}
									photoWidth={session.photo_width}
									photoHeight={session.photo_height}
									resizeMode="contain"
									variant="outline"
								/>
							</View>
						</Pressable>
					</View>
					<View style={styles.imageColumn}>
						<View style={[styles.labelPill, styles.afterPill]}>
							<Text style={styles.label}>✨ {FLOW_COPY.after}</Text>
						</View>
						{session.after_photo_uri ? (
							<Pressable
								style={({ pressed }) => [
									styles.imageButton,
									pressed && styles.imagePressed,
								]}
								onPress={() =>
									setExpandedPhoto({
										uri: session.after_photo_uri ?? "",
										label: FLOW_COPY.after,
										showHighlights: false,
									})
								}
								accessibilityRole="button"
								accessibilityLabel={`${FLOW_COPY.after} 사진 크게 보기`}
							>
								<Image
									source={{ uri: session.after_photo_uri }}
									style={styles.image}
									resizeMode="contain"
								/>
							</Pressable>
						) : (
							<View style={styles.imagePlaceholder} />
						)}
					</View>
				</View>
				{message ? <Text style={styles.message}>{message}</Text> : null}
				<Pressable
					style={styles.primaryButton}
					onPress={() => void openResult()}
					disabled={busy}
				>
					<Text style={styles.primaryText}>
						{busy ? FLOW_COPY.savingRecord : FLOW_COPY.saveRecord}
					</Text>
				</Pressable>
				<Pressable
					style={styles.secondaryButton}
					onPress={() =>
						router.replace({
							pathname: "/camera",
							params: { mode: "after", sessionId },
						})
					}
				>
					<Text style={styles.secondaryText}>
						{PHOTO_FLOW_COPY.retakeAfterButton}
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
						<View style={styles.expandedImage} pointerEvents="none">
							<Image
								source={{ uri: expandedPhoto.uri }}
								style={styles.expandedImage}
								resizeMode="contain"
							/>
							{expandedPhoto.showHighlights ? (
								<StepHighlight
									boxes={comparisonBoxes}
									photoWidth={session.photo_width}
									photoHeight={session.photo_height}
									resizeMode="contain"
									variant="outline"
								/>
							) : null}
						</View>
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
	loading: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#FFF9F0",
		padding: 24,
	},
	loadingContent: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		maxWidth: 320,
	},
	loadingMascot: { width: 42, height: 52 },
	loadingMessage: {
		flexShrink: 1,
		color: "#117354",
		fontSize: 15,
		lineHeight: 22,
		fontWeight: "600",
	},
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 107,
		backgroundColor: "#FFF9F0",
	},
	title: {
		fontSize: 24,
		lineHeight: 34,
		color: "#246B49",
		textAlign: "center",
	},
	description: {
		fontSize: 14,
		color: "#718078",
		textAlign: "center",
		marginTop: 10,
		marginBottom: 24,
	},
	comparisonCard: {
		flexDirection: "row",
		gap: 12,
		padding: 14,
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E6EBDD",
		backgroundColor: "#FFFFFF",
	},
	imageColumn: { flex: 1, alignItems: "center" },
	labelPill: {
		paddingHorizontal: 11,
		paddingVertical: 6,
		borderRadius: 999,
		marginBottom: 8,
	},
	beforePill: { backgroundColor: "#EEF3F4" },
	afterPill: { backgroundColor: "#F0F8DF" },
	label: {
		fontSize: 15,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 2,
	},
	imageButton: {
		width: "100%",
		height: 210,
		overflow: "hidden",
		borderRadius: 18,
		borderWidth: 2,
		borderColor: "#FFFFFF",
		backgroundColor: "#F0F4EC",
	},
	imagePressed: { opacity: 0.82 },
	image: { width: "100%", height: "100%" },
	imagePlaceholder: {
		width: "100%",
		height: 210,
		backgroundColor: "#F0F4EC",
		borderRadius: 18,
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
	message: {
		color: "#B54738",
		fontSize: 13,
		textAlign: "center",
		marginTop: 10,
	},
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#55A96D",
		borderRadius: 24,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
		paddingVertical: 15,
		marginTop: 10,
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
		marginTop: 5,
	},
	secondaryText: { color: "#56805E", fontSize: 14, fontWeight: "600" },
});
