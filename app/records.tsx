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
		return () => {
			active = false;
		};
	}, []);

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>{FLOW_COPY.recordsTitle}</Text>
			{loading ? (
				<Text style={styles.emptyText}>{FLOW_COPY.loadingRecord}</Text>
			) : records.length === 0 ? (
				<Text style={styles.emptyText}>{FLOW_COPY.noRecords}</Text>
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
									params: { sessionId: record.record_id },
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
									<Text style={styles.area}>{record.confirmed_area_name}</Text>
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
			<Pressable
				style={styles.backButton}
				onPress={() =>
					router.replace({ pathname: "/", params: { skipIntro: "1" } })
				}
			>
				<Text style={styles.backText}>{FLOW_COPY.recordFinishToday}</Text>
			</Pressable>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		padding: 24,
		paddingTop: 64,
		backgroundColor: "#FFF9F0",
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
		borderRadius: 26,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#F2F8E8",
		padding: 14,
		marginBottom: 14,
	},
	photoPair: { flexDirection: "row", gap: 8 },
	photo: { flex: 1, height: 130 },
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
	percent: { color: "#117354", fontSize: 20, fontWeight: "700" },
	steps: { color: "#697D70", fontSize: 12, marginTop: 8 },
	backButton: { alignItems: "center", padding: 15, marginTop: 8 },
	backText: { color: "#117354", fontSize: 14, fontWeight: "600" },
});
