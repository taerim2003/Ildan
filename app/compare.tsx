import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { getRecord, keepPhoto, updateSession } from "../lib/db/records";
import { devLog } from "../lib/dev/devLog";
import { FLOW_COPY, PHOTO_FLOW_COPY } from "../lib/plan/photoFlowCopy";
import type { CleanSession } from "../types/session";

function param(value: string | string[] | undefined): string {
	return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function ComparePhotos() {
	const params = useLocalSearchParams<{
		sessionId?: string | string[];
		after?: string | string[];
	}>();
	const sessionId = param(params.sessionId);
	const after = param(params.after);
	const [session, setSession] = useState<CleanSession | null>(null);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");

	useEffect(() => {
		let active = true;
		getRecord(sessionId)
			.then(async (record) => {
				if (!active || record?.analysis_status !== "ok") return;
				if (!after) {
					setSession(record);
					return;
				}
				const storedUri = await keepPhoto(after, record.record_id, "after");
				const updated = await updateSession(record.session_id, (current) => ({
					...current,
					after_photo_uri: storedUri,
					after_captured_at: new Date().toISOString(),
					after_photo_status: "captured",
					c_stage: "comparison",
				}));
				if (active) setSession(updated);
			})
			.catch((error: unknown) => {
				console.error(error);
				if (active) setMessage(FLOW_COPY.saveFailed);
			});
		return () => {
			active = false;
		};
	}, [sessionId, after]);

	const openResult = async () => {
		if (!session || busy || !session.after_photo_uri) return;
		setBusy(true);
		try {
			await updateSession(session.session_id, (current) => ({
				...current,
				c_stage: "result",
			}));
			devLog("comparison_confirmed", { session_id: session.session_id });
			router.replace({ pathname: "/result", params: { sessionId } });
		} catch (error) {
			console.error(error);
			setMessage(FLOW_COPY.saveFailed);
		} finally {
			setBusy(false);
		}
	};

	if (!session) {
		return (
			<View style={styles.loading}>
				<Text style={styles.message}>{message || FLOW_COPY.loadingRecord}</Text>
			</View>
		);
	}

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>{FLOW_COPY.compareTitle}</Text>
			<Text style={styles.description}>{FLOW_COPY.compareDescription}</Text>
			<View style={styles.comparisonCard}>
				<View style={styles.imageColumn}>
					<Text style={styles.label}>{FLOW_COPY.before}</Text>
					<Image
						source={{ uri: session.before_photo_uri }}
						style={styles.image}
						resizeMode="cover"
					/>
				</View>
				<View style={styles.imageColumn}>
					<Text style={styles.label}>{FLOW_COPY.after}</Text>
					{session.after_photo_uri ? (
						<Image
							source={{ uri: session.after_photo_uri }}
							style={styles.image}
							resizeMode="cover"
						/>
					) : (
						<View style={styles.imagePlaceholder} />
					)}
				</View>
			</View>
			{message ? <Text style={styles.message}>{message}</Text> : null}
			<Pressable
				style={styles.primaryButton}
				onPress={() => void openResult()}
				disabled={busy}
			>
				<Text style={styles.primaryText}>
					{busy ? FLOW_COPY.savingRecord : FLOW_COPY.saveRecord}
				</Text>
			</Pressable>
			<Pressable
				style={styles.secondaryButton}
				onPress={() =>
					router.replace({
						pathname: "/camera",
						params: { mode: "after", sessionId },
					})
				}
			>
				<Text style={styles.secondaryText}>
					{PHOTO_FLOW_COPY.retakeAfterButton}
				</Text>
			</Pressable>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	loading: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#F7FAF7",
		padding: 24,
	},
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
		marginBottom: 24,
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
		marginBottom: 10,
	},
	image: { width: "100%", height: 210 },
	imagePlaceholder: { width: "100%", height: 210, backgroundColor: "#DDEBE1" },
	message: {
		color: "#B54738",
		fontSize: 13,
		textAlign: "center",
		marginTop: 10,
	},
	primaryButton: {
		alignItems: "center",
		backgroundColor: "#117354",
		borderRadius: 16,
		paddingVertical: 15,
		marginTop: 10,
	},
	primaryText: { color: "white", fontSize: 15, fontWeight: "600" },
	secondaryButton: {
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#117354",
		borderRadius: 16,
		paddingVertical: 14,
		marginTop: 5,
	},
	secondaryText: { color: "#117354", fontSize: 14, fontWeight: "600" },
});
