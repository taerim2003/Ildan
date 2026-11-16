import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
	Image,
	Linking,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnalyzeError, analyzePhoto } from "../lib/ai/analyzePhoto";
import { buildPlan } from "../lib/plan/buildPlan";
import { PHOTO_FLOW_COPY } from "../lib/plan/photoFlowCopy";

export default function CameraScreen() {
	const params = useLocalSearchParams<{
		mode?: string;
		before?: string;
		steps?: string;
		completed?: string;
		elapsedSeconds?: string;
		area?: string;
	}>();
	const isAfterPhoto = params.mode === "after";
	const beforePhoto = typeof params.before === "string" ? params.before : "";
	const { width: screenWidth } = useWindowDimensions();
	const cameraRef = useRef<CameraView | null>(null);
	const [permission, requestPermission] = useCameraPermissions();
	const [photoUri, setPhotoUri] = useState<string | null>(null);
	const [cameraReady, setCameraReady] = useState(false);
	const [isTakingPicture, setIsTakingPicture] = useState(false);
	const [isAnalyzing, setIsAnalyzing] = useState(false);
	const [analysisError, setAnalysisError] = useState<string | null>(null);
	const [captureFailed, setCaptureFailed] = useState(false);
	const stepsParam = typeof params.steps === "string" ? params.steps : "";
	const completedParam =
		typeof params.completed === "string" ? params.completed : "0";
	const elapsedParam =
		typeof params.elapsedSeconds === "string" ? params.elapsedSeconds : "0";
	const areaParam = typeof params.area === "string" ? params.area : "";

	const handlePermissionAction = () => {
		if (permission?.canAskAgain) {
			void requestPermission();
		} else if (Platform.OS !== "web") {
			void Linking.openSettings();
		}
	};

	const handleTakePicture = async () => {
		if (!cameraRef.current || !cameraReady || isTakingPicture) return;

		setIsTakingPicture(true);
		setCaptureFailed(false);
		setAnalysisError(null);
		try {
			const picture = await cameraRef.current.takePictureAsync({
				quality: 0.85,
			});
			if (picture?.uri) setPhotoUri(picture.uri);
		} catch {
			setCaptureFailed(true);
		} finally {
			setIsTakingPicture(false);
		}
	};

	const handleAnalyzePhoto = async () => {
		if (!photoUri || isAnalyzing) return;
		if (isAfterPhoto) {
			router.replace({
				pathname: "/compare",
				params: {
					before: beforePhoto,
					after: photoUri,
					steps: stepsParam,
					completed: completedParam,
					elapsedSeconds: elapsedParam,
					area: areaParam,
				},
			});
			return;
		}

		setIsAnalyzing(true);
		setAnalysisError(null);
		try {
			const analysis = await analyzePhoto(photoUri);
			const plan = buildPlan(analysis);
			router.replace({
				pathname: "/confirm",
				params: {
					area: plan.area,
					steps: JSON.stringify(plan.steps),
					amount: analysis.amount,
					before: photoUri,
				},
			});
		} catch (error) {
			setAnalysisError(
				error instanceof AnalyzeError
					? PHOTO_FLOW_COPY.analysisErrors[error.reason]
					: PHOTO_FLOW_COPY.unknownError,
			);
		} finally {
			setIsAnalyzing(false);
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
				<Pressable style={styles.backButton} onPress={() => router.back()}>
					<Text style={styles.backButtonText}>
						{PHOTO_FLOW_COPY.permissionBack}
					</Text>
				</Pressable>
			</View>
		);
	}

	return (
		<View style={styles.cameraScreen}>
			<SafeAreaView style={styles.overlay} edges={["top", "bottom"]}>
				<View style={styles.header}>
					<View style={styles.headerText}>
						<Text
							style={styles.title}
							numberOfLines={photoUri || isAfterPhoto ? undefined : 1}
							adjustsFontSizeToFit={!photoUri && !isAfterPhoto}
							minimumFontScale={0.8}
						>
							{photoUri
								? isAfterPhoto
									? PHOTO_FLOW_COPY.afterPreviewTitle
									: PHOTO_FLOW_COPY.previewTitle
								: isAfterPhoto
									? PHOTO_FLOW_COPY.afterCaptureTitle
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
					<Pressable
						style={styles.backCircle}
						onPress={() => router.back()}
						accessibilityRole="button"
						accessibilityLabel={PHOTO_FLOW_COPY.backAccessibilityLabel}
					>
						<Text style={styles.backArrow}>‹</Text>
					</Pressable>
				</View>
				<View style={styles.cameraViewport}>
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
					{!photoUri ? (
						<View pointerEvents="none" style={styles.cameraFrame} />
					) : null}
				</View>

				<View style={styles.bottomArea}>
					{captureFailed && (
						<Text style={styles.errorText}>
							{PHOTO_FLOW_COPY.captureFailed}
						</Text>
					)}
					{analysisError && (
						<Text style={styles.errorText}>{analysisError}</Text>
					)}
					<Text
						style={[
							styles.hint,
							photoUri && styles.previewHint,
							photoUri && {
								fontSize: Math.min(14, Math.max(8, (screenWidth - 40) / 30)),
							},
						]}
						numberOfLines={photoUri ? 1 : undefined}
						adjustsFontSizeToFit={Boolean(photoUri)}
						minimumFontScale={0.7}
					>
						{photoUri
							? isAnalyzing
								? PHOTO_FLOW_COPY.analyzingHint
								: PHOTO_FLOW_COPY.previewHint
							: isAfterPhoto
								? PHOTO_FLOW_COPY.afterCaptureHint
								: PHOTO_FLOW_COPY.captureHint}
					</Text>
					{photoUri ? (
						<View style={styles.previewActions}>
							<Pressable
								style={[
									styles.continueButton,
									isAnalyzing && styles.actionDisabled,
								]}
								onPress={() => void handleAnalyzePhoto()}
								disabled={isAnalyzing}
							>
								<Text style={styles.continueButtonText}>
									{isAnalyzing
										? PHOTO_FLOW_COPY.analyzingButton
										: isAfterPhoto
											? PHOTO_FLOW_COPY.afterPhotoContinueButton
											: PHOTO_FLOW_COPY.continueButton}
								</Text>
							</Pressable>
							<Pressable
								style={[
									styles.retakeButton,
									isAnalyzing && styles.actionDisabled,
								]}
								disabled={isAnalyzing}
								onPress={() => {
									setPhotoUri(null);
									setCameraReady(false);
									setCaptureFailed(false);
									setAnalysisError(null);
								}}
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
							onPress={handleTakePicture}
							disabled={!cameraReady || isTakingPicture}
							accessibilityRole="button"
							accessibilityLabel={PHOTO_FLOW_COPY.captureAccessibilityLabel}
						>
							<View style={styles.shutterInner} />
						</Pressable>
					)}
				</View>
			</SafeAreaView>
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
	cameraScreen: { flex: 1, backgroundColor: "#F7FAF7" },
	overlay: {
		flex: 1,
		justifyContent: "space-between",
		paddingHorizontal: 24,
		backgroundColor: "#F7FAF7",
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingTop: 4,
		marginBottom: 24,
	},
	backCircle: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#EAF2EC",
	},
	backArrow: {
		width: 44,
		height: 44,
		color: "#117354",
		fontSize: 32,
		lineHeight: 44,
		textAlign: "center",
		textAlignVertical: "center",
		includeFontPadding: false,
	},
	headerText: {
		flex: 1,
		minWidth: 0,
		alignItems: "flex-start",
		marginRight: 8,
	},
	title: {
		color: "#117354",
		fontSize: 20,
		lineHeight: 27,
		fontWeight: "700",
		flexShrink: 1,
	},
	subtitle: {
		color: "#697D70",
		fontSize: 13,
		marginTop: 4,
		textAlign: "left",
	},
	cameraViewport: {
		width: "100%",
		flex: 1,
		maxHeight: 520,
		minHeight: 280,
		backgroundColor: "#EAF2EC",
		overflow: "hidden",
	},
	cameraFrame: {
		...StyleSheet.absoluteFill,
		borderWidth: 2,
		borderColor: "rgba(255,255,255,0.88)",
		margin: 24,
	},
	bottomArea: { alignItems: "center", paddingTop: 20, paddingBottom: 16 },
	hint: {
		color: "#697D70",
		fontSize: 14,
		textAlign: "center",
		paddingVertical: 10,
		paddingHorizontal: 16,
		borderRadius: 12,
		overflow: "hidden",
		backgroundColor: "transparent",
		marginBottom: 24,
	},
	previewHint: {
		width: "100%",
		paddingHorizontal: 0,
	},
	errorText: {
		color: "#B54738",
		fontSize: 14,
		marginBottom: 12,
		textAlign: "center",
	},
	shutterButton: {
		width: 78,
		height: 78,
		borderRadius: 39,
		borderWidth: 4,
		borderColor: "#117354",
		alignItems: "center",
		justifyContent: "center",
	},
	shutterDisabled: { opacity: 0.45 },
	actionDisabled: { opacity: 0.6 },
	shutterInner: {
		width: 62,
		height: 62,
		borderRadius: 31,
		backgroundColor: "#117354",
	},
	retakeButton: {
		minWidth: 190,
		alignItems: "center",
		backgroundColor: "transparent",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 28,
	},
	retakeButtonText: { color: "#117354", fontSize: 16, fontWeight: "700" },
	previewActions: { alignItems: "center", gap: 12 },
	continueButton: {
		minWidth: 220,
		alignItems: "center",
		backgroundColor: "#117354",
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 28,
	},
	continueButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
