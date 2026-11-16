import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Image,
	Linking,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnalyzeError, analyzePhoto } from "../lib/ai/analyzePhoto";
import { devLog } from "../lib/dev/devLog";
import { cancelCurrentRequest, runGuarded } from "../lib/ai/requestGuard";
import { ANALYSIS_COPY, ANALYZE_ERROR_COPY } from "../lib/plan/analysisCopy";
import { buildPlan } from "../lib/plan/buildPlan";

/** 분석 실패 안내. canRetry가 false면 같은 사진 재시도 없이 다시 촬영만 제공한다. */
type AnalysisProblem = { message: string; canRetry: boolean };

export default function CameraScreen() {
	const cameraRef = useRef<CameraView | null>(null);
	const [permission, requestPermission] = useCameraPermissions();
	const [photoUri, setPhotoUri] = useState<string | null>(null);
	const [cameraReady, setCameraReady] = useState(false);
	const [isTakingPicture, setIsTakingPicture] = useState(false);
	const [captureFailed, setCaptureFailed] = useState(false);
	const [analyzing, setAnalyzing] = useState(false);
	const [problem, setProblem] = useState<AnalysisProblem | null>(null);

	// 화면을 나가면 진행 중인 분석 요청을 무효로 한다 (늦게 온 결과로 이동하지 않게).
	useEffect(() => () => cancelCurrentRequest(), []);

	// 이 사진으로 분석 → 계획 생성 → 미션 화면. 늦게 온 이전 요청의 결과는 버린다.
	const handleAnalyze = async () => {
		if (!photoUri || analyzing) return;
		setAnalyzing(true);
		setProblem(null);
		const startedAt = Date.now();
		devLog("analysis_requested");
		try {
			const run = await runGuarded(() => analyzePhoto(photoUri));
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
			if (analysis.status === "no_target") {
				setProblem({ message: ANALYSIS_COPY.noTarget, canRetry: false });
				return;
			}
			const built = buildPlan({
				session_id: run.requestId,
				confirmed_area_name: analysis.area,
				severity: analysis.severity,
				targets: analysis.targets,
				analysis_request_id: run.requestId,
			});
			if (!built.ok) {
				devLog("plan_failed", { error: built.error });
				console.error("계획 생성 실패:", built.error);
				setProblem({
					message:
						built.error === "no_applicable_targets"
							? ANALYSIS_COPY.noTarget
							: ANALYSIS_COPY.planFailed,
					canRetry: built.error !== "no_applicable_targets",
				});
				return;
			}
			devLog("plan_built", { plan: built.plan });
			router.replace({
				pathname: "/guide",
				params: {
					area: analysis.area,
					plan: JSON.stringify(built.plan),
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
		devLog("retake");
		cancelCurrentRequest();
		setAnalyzing(false);
		setProblem(null);
		setPhotoUri(null);
		setCameraReady(false);
		setCaptureFailed(false);
	};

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
		try {
			const picture = await cameraRef.current.takePictureAsync({
				quality: 0.85,
			});
			if (picture?.uri) {
				setPhotoUri(picture.uri);
				devLog("photo_captured", { width: picture.width, height: picture.height });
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
					<Text style={styles.hint}>
						{photoUri
							? "사진이 흐리거나 구역이 잘리지 않았는지 확인해 주세요."
							: "한 구역이 화면에 다 보이도록 촬영해 주세요."}
					</Text>
					{photoUri && analyzing ? (
						<View style={styles.previewActions}>
							<ActivityIndicator color="#FFFFFF" size="large" />
							<Text style={styles.hint}>{ANALYSIS_COPY.analyzing}</Text>
						</View>
					) : photoUri && problem ? (
						<View style={styles.previewActions}>
							<Text style={styles.errorText}>{problem.message}</Text>
							{problem.canRetry && (
								<Pressable style={styles.continueButton} onPress={handleAnalyze}>
									<Text style={styles.continueButtonText}>{ANALYSIS_COPY.retry}</Text>
								</Pressable>
							)}
							<Pressable style={styles.retakeButton} onPress={handleRetake}>
								<Text style={styles.retakeButtonText}>{ANALYSIS_COPY.retake}</Text>
							</Pressable>
						</View>
					) : photoUri ? (
						<View style={styles.previewActions}>
							<Pressable
								style={styles.continueButton}
								onPress={handleAnalyze}
							>
								<Text style={styles.continueButtonText}>이 사진으로 진행</Text>
							</Pressable>
							<Pressable
								style={styles.retakeButton}
								onPress={handleRetake}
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
