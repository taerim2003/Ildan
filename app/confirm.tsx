import { router, useLocalSearchParams } from "expo-router";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import type { Amount, Area } from "../types/analysis";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function ConfirmArea() {
	const params = useLocalSearchParams<{
		area?: string | string[];
		steps?: string | string[];
		amount?: string | string[];
		before?: string | string[];
	}>();
	const area = param(params.area) as Area;
	const steps = param(params.steps);
	const amount = param(params.amount) as Amount;
	const before = param(params.before);
	const areaName = GUIDE_COPY.areas[area] ?? GUIDE_COPY.areas.other;

	const retake = () => router.replace("/camera");
	const continueFlow = () =>
		router.push({
			pathname: "/difficulty",
			params: { area, steps, amount, before },
		});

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
						<Text style={styles.eyebrow}>{FLOW_COPY.detectedArea}</Text>
						<Text style={styles.areaName}>{areaName}</Text>
					</View>
				</View>
				<Text style={styles.prompt}>{FLOW_COPY.areaPrompt}</Text>
				<View style={styles.actions}>
					<Pressable style={styles.secondaryButton} onPress={retake}>
						<Text style={styles.secondaryText}>{FLOW_COPY.retake}</Text>
					</Pressable>
					<Pressable style={styles.primaryButton} onPress={continueFlow}>
						<Text style={styles.primaryText}>{FLOW_COPY.confirmArea}</Text>
					</Pressable>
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
		backgroundColor: "#F7FAF7",
		gap: 24,
	},
	photo: { width: "100%", height: 380, borderRadius: 2 },
	card: {
		width: "100%",
		borderRadius: 24,
		padding: 20,
		backgroundColor: "#EAF2EC",
	},
	headingRow: { flexDirection: "row", alignItems: "center", gap: 14 },
	thumbnail: { width: 76, height: 76, borderRadius: 16 },
	headingCopy: { flex: 1 },
	eyebrow: { color: "#697D70", fontSize: 13, marginBottom: 6 },
	areaName: { color: "#116F50", fontSize: 21, fontWeight: "700" },
	prompt: { color: "#687B6F", fontSize: 14, marginTop: 18, marginBottom: 20 },
	actions: { flexDirection: "row", gap: 12 },
	primaryButton: {
		flex: 1.6,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#117354",
		borderRadius: 16,
		paddingVertical: 16,
	},
	secondaryButton: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 16,
		paddingVertical: 15,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	secondaryText: { color: "#117354", fontSize: 15, fontWeight: "600" },
});
