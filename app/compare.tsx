import { router, useLocalSearchParams } from "expo-router";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { FLOW_COPY } from "../lib/plan/photoFlowCopy";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function ComparePhotos() {
	const params = useLocalSearchParams<{
		before?: string | string[];
		after?: string | string[];
		steps?: string | string[];
		completed?: string | string[];
		elapsedSeconds?: string | string[];
		area?: string | string[];
	}>();
	const before = param(params.before);
	const after = param(params.after);
	const commonParams = {
		before,
		after,
		steps: param(params.steps),
		completed: param(params.completed),
		elapsedSeconds: param(params.elapsedSeconds),
		area: param(params.area),
	};

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>{FLOW_COPY.compareTitle}</Text>
			<Text style={styles.description}>{FLOW_COPY.compareDescription}</Text>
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
						<View style={styles.imagePlaceholder} />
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
						<View style={styles.imagePlaceholder} />
					)}
				</View>
			</View>
			<Pressable
				style={styles.secondaryButton}
				onPress={() =>
					router.replace({
						pathname: "/camera",
						params: { ...commonParams, mode: "after" },
					})
				}
			>
				<Text style={styles.secondaryText}>{FLOW_COPY.retakeAfter}</Text>
			</Pressable>
			<Pressable
				style={styles.primaryButton}
				onPress={() =>
					router.replace({ pathname: "/result", params: commonParams })
				}
			>
				<Text style={styles.primaryText}>{FLOW_COPY.saveRecord}</Text>
			</Pressable>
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
	image: { width: "100%", height: 220 },
	imagePlaceholder: { width: "100%", height: 220, backgroundColor: "#DDEBE1" },
	secondaryButton: {
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 16,
		paddingVertical: 15,
		marginTop: 48,
	},
	secondaryText: { color: "#117354", fontSize: 15, fontWeight: "600" },
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#117354",
		borderRadius: 16,
		paddingVertical: 16,
		marginTop: 12,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
});
