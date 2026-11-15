import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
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
	const { width: screenWidth } = useWindowDimensions();
	const cameraRef = useRef<CameraView | null>(null);
	const [permission, requestPermission] = useCameraPermissions();
	const [photoUri, setPhotoUri] = useState<string | null>(null);
	const [cameraReady, setCameraReady] = useState(false);
	const [isTakingPicture, setIsTakingPicture] = useState(false);
	const [isAnalyzing, setIsAnalyzing] = useState(false);
	const [analysisError, setAnalysisError] = useState<string | null>(null);
	const [captureFailed, setCaptureFailed] = useState(false);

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

		setIsAnalyzing(true);
		setAnalysisError(null);
		try {
			const analysis = await analyzePhoto(photoUri);
			const plan = buildPlan(analysis);
			router.replace({
				pathname: "/guide",
				params: {
					area: plan.area,
					steps: JSON.stringify(plan.steps),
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
				<Text style={styles.permissionTitle}>카메라를 준비하고 있어요</Text>
			</View>
		);
	}

	if (!permission.granted) {
		return (
			<View style={styles.permissionScreen}>
				<Text style={styles.permissionTitle}>카메라 권한이 필요해요</Text>
				<Text style={styles.permissionDescription}>
					치우고 싶은 구역을 촬영하려면 카메라 접근을 허용해 주세요.
					{!permission.canAskAgain && Platform.OS === "web"
						? " 브라우저 주소창의 사이트 설정에서 카메라를 허용한 뒤 다시 열어주세요."
						: ""}
				</Text>
				{(permission.canAskAgain || Platform.OS !== "web") && (
					<Pressable
						style={styles.permissionButton}
						onPress={handlePermissionAction}
					>
						<Text style={styles.permissionButtonText}>
							{permission.canAskAgain ? "카메라 사용 허용" : "설정 열기"}
						</Text>
					</Pressable>
				)}
				<Pressable style={styles.backButton} onPress={() => router.back()}>
					<Text style={styles.backButtonText}>처음 화면으로</Text>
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
					resizeMode="contain"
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

			<SafeAreaView style={styles.overlay} edges={["top", "bottom"]}>
				<View style={styles.header}>
					<Pressable
						style={styles.backCircle}
						onPress={() => router.back()}
						accessibilityRole="button"
						accessibilityLabel="처음 화면으로 돌아가기"
					>
						<Text style={styles.backArrow}>‹</Text>
					</Pressable>
					<View style={styles.headerText}>
						<Text style={styles.title}>
							{photoUri ? "사진 미리보기" : "구역 촬영"}
						</Text>
						<Text style={styles.subtitle}>
							{photoUri
								? "촬영한 사진을 확인해 주세요"
								: "치우고 싶은 곳이 잘 보이게 찍어주세요"}
						</Text>
					</View>
					<View style={styles.headerSpacer} />
				</View>

				<View style={styles.bottomArea}>
					{captureFailed && (
						<Text style={styles.errorText}>
							사진을 찍지 못했어요. 다시 시도해 주세요.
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
								: "사진이 흐리거나 구역이 잘리지 않았는지 확인해 주세요."
							: "한 구역이 화면에 다 보이도록 촬영해 주세요."}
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
								<Text style={styles.retakeButtonText}>다시 촬영</Text>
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
							accessibilityLabel="사진 찍기"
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
	cameraScreen: { flex: 1, backgroundColor: "#101810" },
	overlay: {
		flex: 1,
		justifyContent: "space-between",
		paddingHorizontal: 20,
		backgroundColor: "transparent",
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingTop: 8,
	},
	backCircle: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(0,0,0,0.42)",
	},
	backArrow: { color: "#FFFFFF", fontSize: 36, lineHeight: 40, marginTop: -4 },
	headerText: { flex: 1, alignItems: "center", marginHorizontal: 8 },
	title: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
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
		borderRadius: 12,
		overflow: "hidden",
		backgroundColor: "rgba(0,0,0,0.42)",
		marginBottom: 24,
	},
	previewHint: {
		width: "100%",
		paddingHorizontal: 0,
	},
	errorText: {
		color: "#FFE0D8",
		fontSize: 14,
		marginBottom: 12,
		textAlign: "center",
	},
	shutterButton: {
		width: 78,
		height: 78,
		borderRadius: 39,
		borderWidth: 4,
		borderColor: "#FFFFFF",
		alignItems: "center",
		justifyContent: "center",
	},
	shutterDisabled: { opacity: 0.45 },
	actionDisabled: { opacity: 0.6 },
	shutterInner: {
		width: 62,
		height: 62,
		borderRadius: 31,
		backgroundColor: "#FFFFFF",
	},
	retakeButton: {
		minWidth: 190,
		alignItems: "center",
		backgroundColor: "rgba(0,0,0,0.42)",
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.8)",
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 28,
	},
	retakeButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
	previewActions: { alignItems: "center", gap: 12 },
	continueButton: {
		minWidth: 220,
		alignItems: "center",
		backgroundColor: "#2E9E5B",
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 28,
	},
	continueButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
