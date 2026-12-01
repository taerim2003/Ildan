import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import {
	AppText as Text,
	AppTextInput as TextInput,
} from "../components/Typography";
import { getCleaningMotivation } from "../lib/db/cleaningMotivation";
import { confirmRecord } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { buildPlan } from "../lib/plan/buildPlan";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";
import type { AnalysisResult } from "../types/analysis";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseAnalysis(raw: string): AnalysisResult | null {
	try {
		const value = JSON.parse(raw) as AnalysisResult;
		return value && ["ok", "no_target", "unreadable"].includes(value.status)
			? value
			: null;
	} catch (error) {
		console.error(error);
		return null;
	}
}

export default function ConfirmArea() {
	const params = useLocalSearchParams<{
		recordId?: string | string[];
		before?: string | string[];
		analysis?: string | string[];
		analysisRequestId?: string | string[];
		promptVersion?: string | string[];
		photoWidth?: string | string[];
		photoHeight?: string | string[];
		capturedAt?: string | string[];
	}>();
	const recordId = param(params.recordId);
	const before = param(params.before);
	const analysis = parseAnalysis(param(params.analysis));
	const [areaName, setAreaName] = useState(analysis?.area ?? "");
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [noTargetHandled, setNoTargetHandled] = useState(false);

	const retake = () => router.replace("/camera");
	const continueFlow = async () => {
		if (busy || noTargetHandled) return;
		const confirmedArea = areaName.trim();
		if (!confirmedArea || confirmedArea.length > 30) {
			setMessage(FLOW_COPY.areaInputHint);
			return;
		}
		if (!analysis || !recordId || !before) {
			setMessage(ANALYSIS_COPY.planFailed);
			return;
		}
		setBusy(true);
		setMessage("");
		try {
			if (analysis.status === "no_target") {
				setNoTargetHandled(true);
				setMessage(FLOW_COPY.noTargetNotSaved);
				return;
			}
			if (analysis.status !== "ok") {
				setMessage(ANALYSIS_COPY.unreadable);
				return;
			}
			const now = new Date().toISOString();
			const common = {
				record_id: recordId,
				before_photo_uri: before,
				photo_width: Number(param(params.photoWidth)) || 0,
				photo_height: Number(param(params.photoHeight)) || 0,
				ai_area_name: analysis.area ?? "",
				confirmed_area_name: confirmedArea,
				captured_at: param(params.capturedAt) || now,
				confirmed_at: now,
				analysis_request_id: param(params.analysisRequestId),
				prompt_version: param(params.promptVersion),
			};
			// 청소 레벨은 트랙 판정에만 쓰므로, 못 읽으면 중간(medium)으로 보고 계속한다.
			const motivation = await getCleaningMotivation().catch((error) => {
				console.error(error);
				return null;
			});
			const built = buildPlan({
				session_id: recordId,
				confirmed_area_name: confirmedArea,
				severity: analysis.severity,
				motivation_level: motivation?.level ?? "medium",
				targets: analysis.targets,
				analysis_request_id: param(params.analysisRequestId),
			});
			if (!built.ok) {
				devLog("plan_failed", { error: built.error });
				setMessage(
					built.error === "no_applicable_targets"
						? ANALYSIS_COPY.noTarget
						: ANALYSIS_COPY.planFailed,
				);
				return;
			}
			devLog("plan_built", { plan: built.plan });
			const session: CleanSession = {
				...common,
				analysis_status: "ok",
				session_id: recordId,
				targets: analysis.targets,
				plan_snapshot: built.plan,
				state: "ready",
				started_at: null,
				current_step_id: null,
				step_states: {},
				activity_intervals: [],
				active_elapsed_seconds: 0,
				paused_at: null,
				finish_type: null,
				finished_at: null,
				original_core_step_count: null,
				excluded_core_step_count: null,
				effective_core_step_count: null,
				completed_core_step_count: null,
				completed_step_ids: null,
				excluded_step_ids: null,
				deferred_step_ids: null,
				completion_rate: null,
				c_stage: null,
				after_photo_uri: null,
				after_captured_at: null,
				after_photo_status: null,
				result_saved_at: null,
			};
			await confirmRecord(session);
			router.replace({
				pathname: "/difficulty",
				params: { sessionId: recordId },
			});
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.saveFailed);
		} finally {
			setBusy(false);
		}
	};

	return (
		<ScrollView contentContainerStyle={styles.container}>
			{before ? (
				<Image
					source={{ uri: before }}
					style={styles.photo}
					resizeMode="cover"
				/>
			) : null}
			<View style={styles.card}>
				<View style={styles.headingRow}>
					{before ? (
						<Image source={{ uri: before }} style={styles.thumbnail} />
					) : null}
					<View style={styles.headingCopy}>
						<Text style={styles.eyebrow}>{FLOW_COPY.areaInputLabel}</Text>
						<TextInput
							accessibilityLabel={FLOW_COPY.areaInputLabel}
							value={areaName}
							onChangeText={setAreaName}
							maxLength={30}
							placeholder={FLOW_COPY.areaInputHint}
							style={styles.areaInput}
						/>
					</View>
				</View>
				<Text style={[styles.prompt, noTargetHandled && styles.noTargetPrompt]}>
					{FLOW_COPY.areaPrompt}
				</Text>
				{message ? (
					<Text
						style={[styles.message, noTargetHandled && styles.noTargetMessage]}
					>
						{message}
					</Text>
				) : null}
				<View style={styles.actions}>
					{noTargetHandled ? (
						<Pressable
							style={styles.primaryButton}
							onPress={() => router.replace("/")}
						>
							<Text style={styles.primaryText}>{FLOW_COPY.finishToday}</Text>
						</Pressable>
					) : (
						<>
							<Pressable style={styles.secondaryButton} onPress={retake}>
								<Text style={styles.secondaryText}>{FLOW_COPY.retake}</Text>
							</Pressable>
							<Pressable
								style={[styles.primaryButton, busy && styles.disabled]}
								onPress={() => void continueFlow()}
								disabled={busy}
							>
								<Text style={styles.primaryText}>
									{busy ? FLOW_COPY.savingRecord : FLOW_COPY.confirmArea}
								</Text>
							</Pressable>
						</>
					)}
				</View>
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 72,
		backgroundColor: "#FFF9F0",
		gap: 24,
	},
	photo: { width: "100%", height: 380, borderRadius: 22 },
	card: {
		width: "100%",
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		padding: 20,
		backgroundColor: "#F2F8E8",
	},
	headingRow: { flexDirection: "row", alignItems: "center", gap: 14 },
	thumbnail: { width: 76, height: 76, borderRadius: 16 },
	headingCopy: { flex: 1 },
	eyebrow: { color: "#697D70", fontSize: 13, marginBottom: 6 },
	areaInput: { color: "#116F50", fontSize: 21, fontWeight: "700", padding: 0 },
	prompt: { color: "#687B6F", fontSize: 14, marginTop: 18, marginBottom: 20 },
	message: { color: "#116F50", fontSize: 14, marginTop: 4 },
	noTargetPrompt: { marginBottom: 8 },
	noTargetMessage: { marginTop: 0, marginBottom: 20 },
	actions: { flexDirection: "row", gap: 12 },
	primaryButton: {
		flex: 1.6,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#55A96D",
		borderRadius: 24,
		borderBottomWidth: 4,
		borderBottomColor: "#388655",
		paddingVertical: 16,
	},
	secondaryButton: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#D8E5CE",
		borderRadius: 22,
		borderBottomWidth: 4,
		borderBottomColor: "#C7DACB",
		paddingVertical: 15,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	secondaryText: { color: "#56805E", fontSize: 15, fontWeight: "600" },
	disabled: { opacity: 0.6 },
});
