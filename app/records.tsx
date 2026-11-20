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
import { getNickname } from "../lib/db/nickname";
import { getRecords, getRecordTitle } from "../lib/db/records";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import { countSteps, displayCompletionRate } from "../lib/session/progress";
import type { CleanRecord, CleanSession } from "../types/session";

function isSession(record: CleanRecord): record is CleanSession {
	return record.analysis_status === "ok";
}

export default function SavedRecords() {
	const [records, setRecords] = useState<CleanRecord[]>([]);
	const [titles, setTitles] = useState<Record<string, string>>({});
	const [nickname, setNickname] = useState("");
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let active = true;
		getRecords()
			.then(async (saved) => {
				const pairs = await Promise.all(
					saved.map(async (record) => [
						record.record_id,
						(await getRecordTitle(record.record_id)) ??
							FLOW_COPY.logTitleForDate(
								new Date(record.captured_at).getFullYear(),
								new Date(record.captured_at).getMonth() + 1,
								new Date(record.captured_at).getDate(),
							),
					]),
				);
				if (active) {
					setRecords(saved);
					setTitles(Object.fromEntries(pairs));
				}
			})
			.catch((error: unknown) => console.error(error))
			.finally(() => active && setLoading(false));
		getNickname()
			.then((savedNickname) => active && setNickname(savedNickname ?? ""))
			.catch((error: unknown) => console.error(error));
		return () => {
			active = false;
		};
	}, []);

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<View style={styles.backRow}>
				<Pressable
					style={styles.backButton}
					onPress={() => router.back()}
					accessibilityRole="button"
					accessibilityLabel={FLOW_COPY.recordFinishToday}
				>
					<Text style={styles.backText}>‹</Text>
				</Pressable>
			</View>
			<View style={styles.titleCard}>
				<View style={styles.titleTopRow}>
					<Text style={styles.eyebrow}>{FLOW_COPY.recordsEyebrow}</Text>
					<Text style={styles.headerSparkle}>✦</Text>
				</View>
				<Text style={styles.title}>{FLOW_COPY.recordsTitleFor(nickname)}</Text>
				<Text style={styles.description}>{FLOW_COPY.recordsDescription}</Text>
			</View>
			{loading ? (
				<Text style={styles.emptyText}>{FLOW_COPY.loadingRecord}</Text>
			) : records.length === 0 ? (
				<View style={styles.emptyCard}>
					<Text style={styles.emptyIcon}>🌱</Text>
					<Text style={styles.emptyText}>{FLOW_COPY.noRecords}</Text>
				</View>
			) : (
				records.map((record) => {
					const session = isSession(record) ? record : null;
					const counts = session ? countSteps(session) : null;
					const percent = counts ? displayCompletionRate(counts) : null;
					return (
						<Pressable
							key={record.record_id}
							style={styles.card}
							onPress={() =>
								router.push({
									pathname: "/record",
									params: { sessionId: record.record_id, source: "archive" },
								})
							}
						>
							<View style={styles.photoPair}>
								<Image
									source={{ uri: record.before_photo_uri }}
									style={styles.photo}
									resizeMode="cover"
								/>
								{session?.after_photo_uri ? (
									<Image
										source={{ uri: session.after_photo_uri }}
										style={styles.photo}
										resizeMode="cover"
									/>
								) : (
									<View style={[styles.photo, styles.noAfter]} />
								)}
							</View>
							<View style={styles.summary}>
								<View style={styles.copy}>
									<Text style={styles.logTitle}>
										{titles[record.record_id] ?? FLOW_COPY.recordsTitle}
									</Text>
									<Text style={styles.area}>
										🧹 {record.confirmed_area_name}
									</Text>
									<Text style={styles.date}>
										{new Date(record.captured_at).toLocaleDateString("ko-KR")}
									</Text>
								</View>
								<Text style={styles.percent}>
									{percent === null
										? FLOW_COPY.noApplicableMissions
										: `${percent}%`}
								</Text>
							</View>
							<Text style={styles.steps}>
								{counts?.effective === 0
									? FLOW_COPY.noApplicableMissions
									: counts
										? GUIDE_COPY.finishedStepCount(
												counts.completed,
												counts.effective,
											)
										: ANALYSIS_COPY.noTarget}
							</Text>
						</Pressable>
					);
				})
			)}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 24,
		backgroundColor: "#FFF9F0",
	},
	backRow: { marginBottom: 8 },
	titleCard: {
		padding: 16,
		borderRadius: 28,
		borderWidth: 1,
		borderColor: "#E5EBD8",
		backgroundColor: "#F2F8E8",
		marginBottom: 16,
		shadowColor: "#9DAE8D",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.12,
		shadowRadius: 8,
		elevation: 3,
	},
	titleTopRow: {
		flexDirection: "row",
		alignItems: "center",
		marginBottom: 10,
	},
	eyebrow: {
		flex: 1,
		alignSelf: "flex-start",
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: 999,
		backgroundColor: "#FFF0D6",
		color: "#8C6B2E",
		fontSize: 12,
		fontWeight: "700",
	},
	headerSparkle: { color: "#E5A94D", fontSize: 22, marginRight: 2 },
	title: {
		color: "#117354",
		fontSize: 25,
		lineHeight: 33,
		fontWeight: "700",
	},
	description: {
		color: "#6E806F",
		fontSize: 13,
		lineHeight: 20,
		marginTop: 4,
	},
	emptyCard: {
		alignItems: "center",
		paddingHorizontal: 20,
		paddingVertical: 30,
		borderRadius: 24,
		backgroundColor: "#FFF0D6",
	},
	emptyIcon: { fontSize: 32, marginBottom: 8 },
	emptyText: {
		color: "#697D70",
		fontSize: 15,
		textAlign: "center",
		lineHeight: 23,
	},
	card: {
		borderRadius: 26,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#F2F8E8",
		padding: 14,
		marginBottom: 14,
		shadowColor: "#A4B493",
		shadowOffset: { width: 0, height: 3 },
		shadowOpacity: 0.1,
		shadowRadius: 6,
		elevation: 2,
	},
	photoPair: {
		flexDirection: "row",
		gap: 8,
		borderRadius: 19,
		overflow: "hidden",
	},
	photo: { flex: 1, height: 138 },
	noAfter: { backgroundColor: "#DDEBE1" },
	summary: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginTop: 12,
	},
	copy: { flex: 1, gap: 4, paddingRight: 8 },
	logTitle: { color: "#117354", fontSize: 15, fontWeight: "700" },
	area: { color: "#365344", fontSize: 14 },
	date: { color: "#697D70", fontSize: 12 },
	percent: {
		color: "#117354",
		fontSize: 17,
		fontWeight: "800",
		backgroundColor: "#FFF0D6",
		borderRadius: 999,
		paddingHorizontal: 12,
		paddingVertical: 7,
		overflow: "hidden",
	},
	steps: {
		alignSelf: "flex-start",
		color: "#56805E",
		fontSize: 12,
		fontWeight: "700",
		marginTop: 10,
		paddingHorizontal: 11,
		paddingVertical: 6,
		borderRadius: 999,
		backgroundColor: "#FFFFFF",
		overflow: "hidden",
	},
	backButton: {
		width: 42,
		height: 42,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 21,
		backgroundColor: "#F2F8E8",
		borderWidth: 1,
		borderColor: "#E2EBD9",
	},
	backText: { color: "#117354", fontSize: 32, lineHeight: 36 },
});
