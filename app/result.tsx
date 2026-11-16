import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { saveCleanSession } from "../lib/db/sessions";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";
import { AREAS, type Area, type CleaningStep } from "../types/analysis";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseSteps(value: string): CleaningStep[] {
	try {
		const parsed: unknown = JSON.parse(value);
		return Array.isArray(parsed) ? (parsed as CleaningStep[]).slice(0, 4) : [];
	} catch {
		return [];
	}
}

export default function Achievement() {
	const params = useLocalSearchParams<{
		before?: string | string[];
		after?: string | string[];
		steps?: string | string[];
		completed?: string | string[];
		area?: string | string[];
		elapsedSeconds?: string | string[];
	}>();
	const before = param(params.before);
	const after = param(params.after);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState("");
	const steps = parseSteps(param(params.steps));
	const completed = Math.max(
		0,
		Math.min(steps.length, Number(param(params.completed)) || 0),
	);
	const percent = steps.length
		? Math.round((completed / steps.length) * 100)
		: 0;
	const handleSaveRecord = async () => {
		if (saving || !before || !after) return;
		setSaving(true);
		setSaveError("");
		try {
			const requestedArea = param(params.area);
			const session = await saveCleanSession({
				area: AREAS.includes(requestedArea as Area)
					? (requestedArea as Area)
					: "other",
				beforePhotoUri: before,
				afterPhotoUri: after,
				completedStepTitles: steps
					.slice(0, completed)
					.map((step) => step.title),
				totalSteps: steps.length,
				elapsedSeconds: Math.max(0, Number(param(params.elapsedSeconds)) || 0),
			});
			router.replace({ pathname: "/record", params: { id: session.id } });
		} catch (error) {
			console.error(error);
			setSaveError(FLOW_COPY.saveFailed);
		} finally {
			setSaving(false);
		}
	};

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>{FLOW_COPY.achievementTitle}</Text>
			<Text style={styles.description}>{FLOW_COPY.achievementDescription}</Text>
			<View style={styles.comparisonCard}>
				<View style={styles.imageColumn}>
					<Text style={styles.label}>{FLOW_COPY.before}</Text>
					{before ? (
						<Image
							source={{ uri: before }}
							style={styles.image}
							resizeMode="cover"
						/>
					) : (
						<View style={styles.placeholder} />
					)}
				</View>
				<View style={styles.imageColumn}>
					<Text style={styles.label}>{FLOW_COPY.after}</Text>
					{after ? (
						<Image
							source={{ uri: after }}
							style={styles.image}
							resizeMode="cover"
						/>
					) : (
						<View style={styles.placeholder} />
					)}
				</View>
			</View>
			<View style={styles.statsRow}>
				<View style={styles.percentCircle}>
					<Text style={styles.percent}>{percent}%</Text>
					<Text style={styles.percentCaption}>{FLOW_COPY.completionRate}</Text>
				</View>
				<View style={styles.statsText}>
					<Text style={styles.stepCount}>
						{FLOW_COPY.stepCount(completed, steps.length)}
					</Text>
					<Text style={styles.caption}>{FLOW_COPY.completed}</Text>
					<Text style={styles.checks}>{"✓  ".repeat(completed)}</Text>
				</View>
			</View>
			<View style={styles.actions}>
				<Pressable
					style={styles.secondaryButton}
					onPress={() => void handleSaveRecord()}
					disabled={saving}
				>
					<Text style={styles.secondaryText}>
						{saving ? FLOW_COPY.savingRecord : FLOW_COPY.saveRecord}
					</Text>
				</Pressable>
				<Pressable
					style={styles.primaryButton}
					onPress={() => router.replace("/")}
				>
					<Text style={styles.primaryText}>{FLOW_COPY.finishToday}</Text>
				</Pressable>
			</View>
			{saveError ? <Text style={styles.error}>{saveError}</Text> : null}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 76,
		backgroundColor: "#F7FAF7",
	},
	title: { fontSize: 24, lineHeight: 33, fontWeight: "700", color: "#117354" },
	description: {
		fontSize: 14,
		color: "#697D70",
		marginTop: 10,
		marginBottom: 36,
	},
	comparisonCard: {
		flexDirection: "row",
		gap: 12,
		padding: 14,
		borderRadius: 24,
		backgroundColor: "#EAF2EC",
	},
	imageColumn: { flex: 1, alignItems: "center" },
	label: {
		fontSize: 15,
		fontWeight: "700",
		color: "#117354",
		marginBottom: 14,
	},
	image: { width: "100%", height: 190 },
	placeholder: { width: "100%", height: 190, backgroundColor: "#DDEBE1" },
	statsRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 36,
		marginTop: 38,
		marginBottom: 30,
	},
	percentCircle: {
		width: 100,
		height: 100,
		borderRadius: 50,
		borderWidth: 7,
		borderColor: "#117354",
		alignItems: "center",
		justifyContent: "center",
	},
	percent: { color: "#117354", fontSize: 22, fontWeight: "700" },
	percentCaption: { color: "#697D70", fontSize: 11, marginTop: 2 },
	statsText: { minWidth: 130 },
	stepCount: { color: "#117354", fontSize: 23, fontWeight: "700" },
	caption: { color: "#697D70", fontSize: 13, marginTop: 5 },
	checks: { color: "#117354", fontSize: 20, marginTop: 6 },
	actions: { flexDirection: "row", gap: 12, marginTop: 8 },
	secondaryButton: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 16,
		paddingVertical: 15,
	},
	secondaryText: { color: "#117354", fontSize: 14, fontWeight: "600" },
	primaryButton: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#117354",
		borderRadius: 16,
		paddingVertical: 15,
	},
	primaryText: { color: "white", fontSize: 14, fontWeight: "600" },
	error: { color: "#B54738", fontSize: 13, textAlign: "center", marginTop: 12 },
});
