import { CameraView, useCameraPermissions } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Image,
	Linking,
	Platform,
	Pressable,
	StyleSheet,
	View,
} from "react-native";
import { useAppViewport } from "../components/AppViewport";
import { AppText as Text } from "../components/Typography";
import { AnalyzeError, analyzePhoto } from "../lib/ai/analyzePhoto";
import { PROMPT_VERSION } from "../lib/ai/prompt";
import { cancelCurrentRequest, runGuarded } from "../lib/ai/requestGuard";
import { saveRecordAfterPhoto } from "../lib/db/recordAfterPhoto";
import { newRecordId } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY, ANALYZE_ERROR_COPY } from "../lib/plan/analysisCopy";
import { FLOW_COPY, PHOTO_FLOW_COPY } from "../lib/plan/photoFlowCopy";

type AnalysisProblem = { message: string; canRetry: boolean };

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

async function cropToCenterSquare(
	uri: string,
	width: number,
	height: number,
): Promise<{ uri: string; width: number; height: number }> {
	if (width <= 0 || height <= 0) return { uri, width, height };
	const side = Math.floor(Math.min(width, height));
	const originX = Math.floor((width - side) / 2);
	const originY = Math.floor((height - side) / 2);
	const image = await ImageManipulator.manipulate(uri)
		.crop({ originX, originY, width: side, height: side })
		.renderAsync();
	const saved = await image.saveAsync({
		compress: 0.85,
		format: SaveFormat.JPEG,
	});
	return { uri: saved.uri, width: saved.width, height: saved.height };
}

export default function CameraScreen() {
	const params = useLocalSearchParams<{
		mode?: string | string[];
		sessionId?: string | string[];
		pausedFinish?: string | string[];
		returnTo?: string | string[];
		recordSource?: string | string[];
	}>();
	const isAfterPhoto = param(params.mode) === "after";
	const sessionId = param(params.sessionId);
	const returnToRecord = isAfterPhoto && param(params.returnTo) === "record";
	const recordSource =
		param(params.recordSource) === "archive" ? "archive" : "completion";
	const { width: windowWidth } = useAppViewport();
	const cameraRef = useRef<CameraView | null>(null);
	const recordIdRef = useRef<string | null>(null);
	const recordPhotoSaveBusy = useRef(false);
	const [permission, requestPermission] = useCameraPermissions();
	const [photoUri, setPhotoUri] = useState<string | null>(null);
	const [framedPhotoUri, setFramedPhotoUri] = useState<string | null>(null);
	const [photoSize, setPhotoSize] = useState({ width: 0, height: 0 });
	const [cameraReady, setCameraReady] = useState(false);
	const [isTakingPicture, setIsTakingPicture] = useState(false);
	const [captureFailed, setCaptureFailed] = useState(false);
	const [analyzing, setAnalyzing] = useState(false);
	const [problem, setProblem] = useState<AnalysisProblem | null>(null);

	useEffect(() => () => cancelCurrentRequest(), []);

	const handleBack = () => {
		if (recordPhotoSaveBusy.current || (returnToRecord && analyzing)) return;
		if (returnToRecord) {
			router.replace({
				pathname: "/record",
				params: { sessionId, source: recordSource },
			});
			return;
		}
		if (isAfterPhoto && sessionId) {
			router.replace({
				pathname: "/guide",
				params: {
					sessionId,
					pausedFinish: param(params.pausedFinish) === "1" ? "1" : undefined,
				},
			});
			return;
		}
		router.back();
	};

	const handleAnalyze = async () => {
		if (!photoUri || analyzing || recordPhotoSaveBusy.current) return;
		const selectedPhotoUri = framedPhotoUri ?? photoUri;
		if (returnToRecord) {
			recordPhotoSaveBusy.current = true;
			setAnalyzing(true);
			setProblem(null);
			try {
				await saveRecordAfterPhoto(sessionId, selectedPhotoUri);
				devLog("record_after_photo_saved", { session_id: sessionId });
				router.replace({
					pathname: "/record",
					params: { sessionId, source: recordSource },
				});
			} catch (error) {
				console.error(error);
				setProblem({ message: FLOW_COPY.saveFailed, canRetry: true });
			} finally {
				recordPhotoSaveBusy.current = false;
				setAnalyzing(false);
			}
			return;
		}
		if (isAfterPhoto) {
			router.replace({
				pathname: "/compare",
				params: { sessionId, after: selectedPhotoUri },
			});
			return;
		}

		setAnalyzing(true);
		setProblem(null);
		const startedAt = Date.now();
		devLog("analysis_requested");
		const analysisUri = selectedPhotoUri;
		try {
			const run = await runGuarded(() => analyzePhoto(analysisUri));
			if (run.status === "stale") {
				devLog("analysis_stale", { elapsed_ms: Date.now() - startedAt });
				return;
			}
			const analysis = run.value;
			devLog("analysis_result", {
				request_id: run.requestId,
				elapsed_ms: Date.now() - startedAt,
				analysis,
			});
			if (analysis.status === "unreadable") {
				setProblem({ message: ANALYSIS_COPY.unreadable, canRetry: false });
				return;
			}
			recordIdRef.current ??= newRecordId();
			router.replace({
				pathname: "/confirm",
				params: {
					recordId: recordIdRef.current,
					before: analysisUri,
					analysis: JSON.stringify(analysis),
					analysisRequestId: run.requestId,
					promptVersion: PROMPT_VERSION,
					photoWidth: String(photoSize.width),
					photoHeight: String(photoSize.height),
					capturedAt: new Date().toISOString(),
				},
			});
		} catch (error) {
			console.error(error);
			const reason = error instanceof AnalyzeError ? error.reason : "server";
			devLog("analysis_error", { reason, elapsed_ms: Date.now() - startedAt });
			setProblem({
				message: ANALYZE_ERROR_COPY[reason],
				canRetry: reason !== "image",
			});
		} finally {
			setAnalyzing(false);
		}
	};

	const handleRetake = () => {
		if (recordPhotoSaveBusy.current) return;
		devLog("retake");
		cancelCurrentRequest();
		setAnalyzing(false);
		setProblem(null);
		setPhotoUri(null);
		setFramedPhotoUri(null);
		setPhotoSize({ width: 0, height: 0 });
		setCameraReady(false);
		setCaptureFailed(false);
	};

	const handlePermissionAction = () => {
		if (permission?.canAskAgain) void requestPermission();
		else if (Platform.OS !== "web") void Linking.openSettings();
	};

	const handleTakePicture = async () => {
		if (!cameraRef.current || !cameraReady || isTakingPicture) return;
		setIsTakingPicture(true);
		setCaptureFailed(false);
		try {
			const picture = await cameraRef.current.takePictureAsync({
				quality: 0.85,
			});
			if (picture?.uri) {
				const squarePhoto = await cropToCenterSquare(
					picture.uri,
					picture.width ?? 0,
					picture.height ?? 0,
				);
				setPhotoUri(picture.uri);
				setFramedPhotoUri(squarePhoto.uri);
				setPhotoSize({ width: squarePhoto.width, height: squarePhoto.height });
				devLog("photo_captured", {
					width: picture.width,
					height: picture.height,
				});
			}
		} catch {
			devLog("photo_capture_failed");
			setCaptureFailed(true);
		} finally {
			setIsTakingPicture(false);
		}
	};

	if (!permission) {
		return (
			<View style={styles.permissionScreen}>
				<Text style={styles.permissionTitle}>
					{PHOTO_FLOW_COPY.permissionLoading}
				</Text>
			</View>
		);
	}
	if (!permission.granted) {
		return (
			<View style={styles.permissionScreen}>
				<Text style={styles.permissionTitle}>
					{PHOTO_FLOW_COPY.permissionTitle}
				</Text>
				<Text style={styles.permissionDescription}>
					{PHOTO_FLOW_COPY.permissionDescription}
					{!permission.canAskAgain && Platform.OS === "web"
						? ` ${PHOTO_FLOW_COPY.webPermissionHint}`
						: ""}
				</Text>
				{(permission.canAskAgain || Platform.OS !== "web") && (
					<Pressable
						style={styles.permissionButton}
						onPress={handlePermissionAction}
					>
						<Text style={styles.permissionButtonText}>
							{permission.canAskAgain
								? PHOTO_FLOW_COPY.permissionAction
								: PHOTO_FLOW_COPY.permissionSettings}
						</Text>
					</Pressable>
				)}
				<Pressable style={styles.backButton} onPress={handleBack}>
					<Text style={styles.backButtonText}>
						{returnToRecord
							? FLOW_COPY.recordFinishToday
							: PHOTO_FLOW_COPY.permissionBack}
					</Text>
				</Pressable>
			</View>
		);
	}

	return (
		<View style={styles.cameraScreen}>
			{photoUri ? (
				<Image
					source={{ uri: photoUri }}
					style={StyleSheet.absoluteFill}
					resizeMode="cover"
				/>
			) : (
				<CameraView
					ref={cameraRef}
					style={StyleSheet.absoluteFill}
					facing="back"
					mode="picture"
					onCameraReady={() => setCameraReady(true)}
				/>
			)}
			<View style={styles.overlay}>
				<View style={styles.header}>
					<Pressable
						style={styles.backCircle}
						onPress={handleBack}
						accessibilityRole="button"
						accessibilityLabel={
							returnToRecord
								? FLOW_COPY.recordFinishToday
								: PHOTO_FLOW_COPY.backAccessibilityLabel
						}
					>
						<Text style={styles.backArrow}>‹</Text>
					</Pressable>
					<View style={styles.headerText}>
						<Text style={styles.title}>
							{photoUri
								? isAfterPhoto
									? PHOTO_FLOW_COPY.afterPreviewTitle
									: PHOTO_FLOW_COPY.previewTitle
								: isAfterPhoto
									? PHOTO_FLOW_COPY.afterCaptureScreenTitle
									: PHOTO_FLOW_COPY.captureTitle}
						</Text>
						<Text style={styles.subtitle}>
							{photoUri
								? PHOTO_FLOW_COPY.previewSubtitle
								: isAfterPhoto
									? PHOTO_FLOW_COPY.afterPhotoSubtitle
									: PHOTO_FLOW_COPY.captureSubtitle}
						</Text>
					</View>
					<View style={styles.headerSpacer} />
				</View>
				<View pointerEvents="none" style={styles.frameArea}>
					<View
						style={[
							styles.squareFrame,
							{ width: Math.max(0, Math.min(windowWidth - 40, 350)) },
						]}
					/>
				</View>
				<View style={styles.bottomArea}>
					{captureFailed ? (
						<Text style={styles.errorText}>
							{PHOTO_FLOW_COPY.captureFailed}
						</Text>
					) : null}
					{problem ? (
						<Text style={styles.errorText}>{problem.message}</Text>
					) : null}
					<Text style={[styles.hint, photoUri && styles.previewHint]}>
						{photoUri
							? PHOTO_FLOW_COPY.previewHint
							: isAfterPhoto
								? PHOTO_FLOW_COPY.afterCaptureHint
								: PHOTO_FLOW_COPY.captureHint}
					</Text>
					{photoUri && analyzing ? (
						<View style={styles.previewActions}>
							<ActivityIndicator color="#FFFFFF" size="large" />
							<Text style={styles.hint}>
								{returnToRecord
									? FLOW_COPY.savingRecord
									: ANALYSIS_COPY.analyzing}
							</Text>
						</View>
					) : photoUri ? (
						<View style={styles.previewActions}>
							{(!problem || problem.canRetry) && (
								<Pressable
									style={[styles.previewButton, styles.continueButton]}
									onPress={() => void handleAnalyze()}
								>
									<Text style={styles.continueButtonText}>
										{returnToRecord
											? PHOTO_FLOW_COPY.saveAfterPhotoButton
											: isAfterPhoto
												? PHOTO_FLOW_COPY.afterPhotoContinueButton
												: problem
													? ANALYSIS_COPY.retry
													: PHOTO_FLOW_COPY.continueButton}
									</Text>
								</Pressable>
							)}
							<Pressable
								style={[styles.previewButton, styles.retakeButton]}
								onPress={handleRetake}
							>
								<Text style={styles.retakeButtonText}>
									{PHOTO_FLOW_COPY.retakeButton}
								</Text>
							</Pressable>
						</View>
					) : (
						<Pressable
							style={[
								styles.shutterButton,
								(!cameraReady || isTakingPicture) && styles.shutterDisabled,
							]}
							onPress={() => void handleTakePicture()}
							disabled={!cameraReady || isTakingPicture}
							accessibilityRole="button"
							accessibilityLabel={PHOTO_FLOW_COPY.captureAccessibilityLabel}
						>
							<View style={styles.shutterInner} />
						</Pressable>
					)}
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	permissionScreen: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 28,
		backgroundColor: "#F4FAF6",
	},
	permissionTitle: {
		color: "#1E2A22",
		fontSize: 22,
		fontWeight: "700",
		textAlign: "center",
	},
	permissionDescription: {
		color: "#4A5A50",
		fontSize: 16,
		lineHeight: 24,
		textAlign: "center",
		marginTop: 12,
		marginBottom: 24,
	},
	permissionButton: {
		backgroundColor: "#2E9E5B",
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 28,
	},
	permissionButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
	backButton: { padding: 14, marginTop: 8 },
	backButtonText: { color: "#2E9E5B", fontSize: 15, fontWeight: "600" },
	cameraScreen: { flex: 1, backgroundColor: "#101810" },
	overlay: { flex: 1, justifyContent: "space-between", paddingHorizontal: 20 },
	frameArea: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		alignItems: "center",
		justifyContent: "center",
	},
	squareFrame: {
		aspectRatio: 1,
		transform: [{ translateY: -24 }],
		borderWidth: 2,
		borderColor: "#FFFFFF",
		borderRadius: 22,
		backgroundColor: "rgba(255,255,255,0.025)",
	},
	header: { flexDirection: "row", alignItems: "center", paddingTop: 14 },
	backCircle: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(0,0,0,0.42)",
	},
	backArrow: { color: "#FFFFFF", fontSize: 36, lineHeight: 40, marginTop: -4 },
	headerText: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		marginHorizontal: 8,
		paddingHorizontal: 8,
		paddingVertical: 10,
		minHeight: 58,
		borderRadius: 20,
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.22)",
		backgroundColor: "rgba(22,48,34,0.62)",
	},
	title: {
		color: "#FFFFFF",
		fontSize: 16,
		lineHeight: 23,
		fontWeight: "700",
		textAlign: "center",
	},
	subtitle: {
		color: "#E6EEE8",
		fontSize: 13,
		marginTop: 4,
		textAlign: "center",
	},
	headerSpacer: { width: 44 },
	bottomArea: { alignItems: "center", paddingBottom: 12 },
	hint: {
		color: "#FFFFFF",
		fontSize: 14,
		textAlign: "center",
		paddingVertical: 10,
		paddingHorizontal: 16,
		borderRadius: 20,
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.2)",
		overflow: "hidden",
		backgroundColor: "rgba(0,0,0,0.42)",
		marginBottom: 24,
	},
	previewHint: {
		alignSelf: "stretch",
		fontSize: 11,
		paddingHorizontal: 10,
	},
	errorText: {
		color: "#FFE0D8",
		fontSize: 14,
		marginBottom: 12,
		textAlign: "center",
	},
	shutterButton: {
		width: 86,
		height: 86,
		borderRadius: 43,
		borderWidth: 5,
		borderColor: "#FFFFFF",
		backgroundColor: "rgba(255,255,255,0.18)",
		alignItems: "center",
		justifyContent: "center",
	},
	shutterDisabled: { opacity: 0.45 },
	shutterInner: {
		width: 64,
		height: 64,
		borderRadius: 32,
		backgroundColor: "#F4FFD7",
	},
	retakeButton: {
		backgroundColor: "rgba(34,63,43,0.72)",
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.8)",
	},
	retakeButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
	previewActions: { alignItems: "center", gap: 12 },
	previewButton: {
		width: 220,
		alignItems: "center",
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 28,
	},
	continueButton: {
		backgroundColor: "#2E9E5B",
	},
	continueButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
