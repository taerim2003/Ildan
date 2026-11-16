import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { getCleanSessions } from "../lib/db/sessions";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import type { CleanSession } from "../types/cleanSession";

export default function SavedRecords() {
	const [sessions, setSessions] = useState<CleanSession[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		getCleanSessions()
			.then(setSessions)
			.catch((error: unknown) => console.error(error))
			.finally(() => setLoading(false));
	}, []);

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>{FLOW_COPY.recordsTitle}</Text>
			{loading ? (
				<Text style={styles.emptyText}>{FLOW_COPY.loadingRecord}</Text>
			) : sessions.length === 0 ? (
				<Text style={styles.emptyText}>{FLOW_COPY.noRecords}</Text>
			) : (
				sessions.map((session) => {
					const percent = session.totalSteps
						? Math.round(
								(session.completedStepTitles.length / session.totalSteps) * 100,
							)
						: 0;
					return (
						<Pressable
							key={session.id}
							style={styles.card}
							onPress={() =>
								router.push({ pathname: "/record", params: { id: session.id } })
							}
						>
							<View style={styles.photoPair}>
								<Image
									source={{ uri: session.beforePhotoUri }}
									style={styles.photo}
									resizeMode="cover"
								/>
								<Image
									source={{ uri: session.afterPhotoUri }}
									style={styles.photo}
									resizeMode="cover"
								/>
							</View>
							<View style={styles.summary}>
								<View style={styles.copy}>
									<Text style={styles.area}>
										{GUIDE_COPY.areas[session.area]}
									</Text>
									<Text style={styles.date}>
										{new Date(session.createdAt).toLocaleDateString("ko-KR", {
											month: "long",
											day: "numeric",
										})}
									</Text>
								</View>
								<Text style={styles.percent}>{percent}%</Text>
							</View>
							<Text style={styles.steps}>
								{FLOW_COPY.finishedStepCount(
									session.completedStepTitles.length,
									session.totalSteps,
								)}
							</Text>
						</Pressable>
					);
				})
			)}
			<Pressable style={styles.backButton} onPress={() => router.replace("/")}>
				<Text style={styles.backText}>{FLOW_COPY.finishToday}</Text>
			</Pressable>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 64,
		backgroundColor: "#F7FAF7",
	},
	title: {
		color: "#117354",
		fontSize: 24,
		fontWeight: "700",
		marginBottom: 22,
	},
	emptyText: {
		color: "#697D70",
		fontSize: 15,
		textAlign: "center",
		marginTop: 40,
	},
	card: {
		borderRadius: 20,
		backgroundColor: "#EAF2EC",
		padding: 14,
		marginBottom: 14,
	},
	photoPair: { flexDirection: "row", gap: 8 },
	photo: { flex: 1, height: 130 },
	summary: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginTop: 12,
	},
	copy: { gap: 4 },
	area: { color: "#117354", fontSize: 16, fontWeight: "700" },
	date: { color: "#697D70", fontSize: 12 },
	percent: { color: "#117354", fontSize: 22, fontWeight: "700" },
	steps: { color: "#697D70", fontSize: 13, marginTop: 8 },
	backButton: { alignItems: "center", padding: 15, marginTop: 8 },
	backText: { color: "#117354", fontSize: 14, fontWeight: "600" },
});
