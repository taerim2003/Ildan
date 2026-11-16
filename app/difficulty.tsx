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

export default function Difficulty() {
	const params = useLocalSearchParams<{
		area?: string | string[];
		steps?: string | string[];
		amount?: string | string[];
		before?: string | string[];
	}>();
	const area = param(params.area) as Area;
	const amount = param(params.amount) as Amount;
	const before = param(params.before);
	const steps = param(params.steps);
	const areaName = GUIDE_COPY.areas[area] ?? GUIDE_COPY.areas.other;
	const difficulty =
		FLOW_COPY.difficulty[amount] ?? FLOW_COPY.difficulty.medium;
	const estimate =
		FLOW_COPY.estimatedMinutes[amount] ?? FLOW_COPY.estimatedMinutes.medium;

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
					<View style={styles.headingCopy}>
						<Text style={styles.eyebrow}>{FLOW_COPY.todayArea}</Text>
						<Text style={styles.areaName}>{areaName}</Text>
					</View>
				</View>
				<View style={styles.metadata}>
					<View style={styles.badge} accessible accessibilityLabel={difficulty}>
						<View style={styles.difficultyBars} accessibilityElementsHidden>
							{[8, 13, 18].map((height, index) => (
								<View
									key={height}
									style={[
										styles.difficultyBar,
										{ height },
										index < (amount === "low" ? 1 : amount === "high" ? 3 : 2)
											? styles.difficultyBarActive
											: styles.difficultyBarInactive,
									]}
								/>
							))}
						</View>
						<Text style={styles.badgeText}>{difficulty}</Text>
					</View>
					<Text style={styles.estimate}>◷ {estimate}</Text>
				</View>
				<Pressable
					style={styles.primaryButton}
					onPress={() =>
						router.replace({
							pathname: "/guide",
							params: { area, steps, before, startedAt: String(Date.now()) },
						})
					}
				>
					<Text style={styles.primaryText}>{FLOW_COPY.startNow}</Text>
				</Pressable>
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
	photo: { width: "100%", height: 380 },
	card: {
		width: "100%",
		borderRadius: 24,
		padding: 20,
		backgroundColor: "#EAF2EC",
	},
	headingRow: { flexDirection: "row", alignItems: "center" },
	headingCopy: { flex: 1 },
	eyebrow: { color: "#697D70", fontSize: 13, marginBottom: 6 },
	areaName: { color: "#116F50", fontSize: 21, fontWeight: "700" },
	metadata: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		marginTop: 24,
		marginBottom: 16,
	},
	badge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		backgroundColor: "#D7E9DD",
		paddingVertical: 8,
		paddingHorizontal: 12,
		borderRadius: 20,
	},
	difficultyBars: {
		height: 18,
		flexDirection: "row",
		alignItems: "flex-end",
		gap: 3,
	},
	difficultyBar: { width: 4, borderRadius: 2 },
	difficultyBarActive: { backgroundColor: "#116F50" },
	difficultyBarInactive: { backgroundColor: "#A8C5B3" },
	badgeText: { color: "#116F50", fontSize: 14, fontWeight: "600" },
	estimate: { color: "#697D70", fontSize: 13, flexShrink: 1 },
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#117354",
		borderRadius: 16,
		paddingVertical: 17,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
});
