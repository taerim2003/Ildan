import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	type TextProps,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppModal } from "../components/AppModal";
import { AppText as Text } from "../components/Typography";
import { getNickname } from "../lib/db/nickname";
import {
	getFavoriteRecordIds,
	getRecords,
	getRecordTitle,
	setRecordFavorite,
} from "../lib/db/records";
import { ANALYSIS_COPY } from "../lib/plan/analysisCopy";
import { FLOW_COPY, GUIDE_COPY } from "../lib/plan/photoFlowCopy";
import { countSteps, displayCompletionRate } from "../lib/session/progress";
import type { CleanRecord, CleanSession } from "../types/session";

function isSession(record: CleanRecord): record is CleanSession {
	return record.analysis_status === "ok";
}

function dateKey(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function recordDateKey(record: CleanRecord): string {
	return dateKey(new Date(record.captured_at));
}

function ArchiveText(props: TextProps) {
	return <Text {...props} style={[{ fontWeight: "600" }, props.style]} />;
}

export default function SavedRecords() {
	const insets = useSafeAreaInsets();
	const [records, setRecords] = useState<CleanRecord[]>([]);
	const [titles, setTitles] = useState<Record<string, string>>({});
	const [favoriteRecordIds, setFavoriteRecordIds] = useState<string[]>([]);
	const [nickname, setNickname] = useState("");
	const [loading, setLoading] = useState(true);
	const [viewMode, setViewMode] = useState<"calendar" | "cards" | "favorites">(
		"calendar",
	);
	const [monthPickerVisible, setMonthPickerVisible] = useState(false);
	const [pickerYear, setPickerYear] = useState(() => new Date().getFullYear());
	const [pickerMonth, setPickerMonth] = useState(1);
	const [firstRecordYear, setFirstRecordYear] = useState(() =>
		new Date().getFullYear(),
	);
	const [calendarMonth, setCalendarMonth] = useState(() => {
		const now = new Date();
		return new Date(now.getFullYear(), now.getMonth(), 1);
	});
	const [selectedDate, setSelectedDate] = useState<string | null>(null);
	const initialMonthLoaded = useRef(false);
	const contentTopPadding = Math.max(24, insets.top + 12);

	useFocusEffect(
		useCallback(() => {
			let active = true;
			getNickname()
				.then((savedNickname) => active && setNickname(savedNickname ?? ""))
				.catch((error: unknown) => console.error(error));
			getRecords()
				.then(async (saved) => {
					// 미션을 하나라도 완료했으면 마지막 저장 전에 앱을 닫았어도 보여 준다.
					// 하나도 완료하지 않은 기록(0%)과 "저장하지 않고 마치기"로 닫은 기록은 보이지 않는다.
					const archiveRecords = saved.filter(
						(record) =>
							record.analysis_status !== "ok" ||
							(countSteps(record).completed > 0 &&
								(Boolean(record.result_saved_at) ||
									record.c_stage !== "closed")),
					);
					const [pairs, favoriteIds] = await Promise.all([
						Promise.all(
							archiveRecords.map(async (record) => [
								record.record_id,
								(await getRecordTitle(record.record_id)) ??
									FLOW_COPY.logTitleForDate(
										new Date(record.captured_at).getFullYear(),
										new Date(record.captured_at).getMonth() + 1,
										new Date(record.captured_at).getDate(),
									),
							]),
						),
						getFavoriteRecordIds(),
					]);
					if (active) {
						setRecords(archiveRecords);
						setTitles(Object.fromEntries(pairs));
						setFavoriteRecordIds(favoriteIds);
						if (archiveRecords.length > 0) {
							const earliestYear = Math.min(
								...archiveRecords.map((record) =>
									new Date(record.captured_at).getFullYear(),
								),
							);
							setFirstRecordYear(earliestYear);
						}
						if (!initialMonthLoaded.current) {
							if (archiveRecords.length > 0) {
								const latestDate = new Date(archiveRecords[0].captured_at);
								setCalendarMonth(
									new Date(latestDate.getFullYear(), latestDate.getMonth(), 1),
								);
							}
							initialMonthLoaded.current = true;
						}
					}
				})
				.catch((error: unknown) => console.error(error))
				.finally(() => active && setLoading(false));
			return () => {
				active = false;
			};
		}, []),
	);

	const yearOptions = useMemo(() => {
		const currentYear = new Date().getFullYear();
		const earliestYear = Math.min(firstRecordYear, currentYear);
		return Array.from(
			{ length: currentYear - earliestYear + 1 },
			(_, index) => currentYear - index,
		);
	}, [firstRecordYear]);

	const recordsByDate = useMemo(() => {
		const grouped: Record<string, CleanRecord[]> = {};
		for (const record of records) {
			const key = recordDateKey(record);
			grouped[key] ??= [];
			grouped[key].push(record);
		}
		return grouped;
	}, [records]);

	const calendarCells = useMemo(() => {
		const year = calendarMonth.getFullYear();
		const month = calendarMonth.getMonth();
		const leadingBlanks = new Date(year, month, 1).getDay();
		const daysInMonth = new Date(year, month + 1, 0).getDate();
		return Array.from(
			{ length: leadingBlanks + daysInMonth },
			(_, cellIndex) => {
				const date = new Date(year, month, cellIndex - leadingBlanks + 1);
				return {
					key: dateKey(date),
					day: cellIndex < leadingBlanks ? null : date.getDate(),
				};
			},
		);
	}, [calendarMonth]);

	const selectedDateRecords = selectedDate
		? (recordsByDate[selectedDate] ?? [])
		: [];
	const favoriteRecords = records.filter((record) =>
		favoriteRecordIds.includes(record.record_id),
	);

	const changeMonth = (offset: number) => {
		setCalendarMonth(
			(current) =>
				new Date(current.getFullYear(), current.getMonth() + offset, 1),
		);
		setSelectedDate(null);
	};

	const openMonthPicker = () => {
		setPickerYear(calendarMonth.getFullYear());
		setPickerMonth(calendarMonth.getMonth() + 1);
		setMonthPickerVisible(true);
	};

	const applyMonthPicker = () => {
		if (!yearOptions.includes(pickerYear)) return;
		setCalendarMonth(new Date(pickerYear, pickerMonth - 1, 1));
		setSelectedDate(null);
		setMonthPickerVisible(false);
	};

	const openRecord = (record: CleanRecord) =>
		router.push({
			pathname: "/record",
			params: { sessionId: record.record_id, source: "archive" },
		});

	const toggleFavorite = async (recordId: string) => {
		const favorite = !favoriteRecordIds.includes(recordId);
		try {
			setFavoriteRecordIds(await setRecordFavorite(recordId, favorite));
		} catch (error) {
			console.error(error);
		}
	};

	const renderRecordCard = (record: CleanRecord) => {
		const session = isSession(record) ? record : null;
		const counts = session ? countSteps(session) : null;
		const percent = counts ? displayCompletionRate(counts) : null;
		const showTaskSummary = session !== null && !session.after_photo_uri;
		const completedSteps = showTaskSummary
			? (session.plan_snapshot?.core_steps.filter(
					(step) => session.step_states[step.step_id] === "completed",
				) ?? [])
			: [];
		const isFavorite = favoriteRecordIds.includes(record.record_id);
		return (
			<View key={record.record_id} style={styles.card}>
				<Pressable onPress={() => openRecord(record)}>
					<View style={styles.photoPair}>
						<View
							style={showTaskSummary ? styles.summaryBeforePhoto : styles.photo}
						>
							<Image
								source={{ uri: record.before_photo_uri }}
								style={StyleSheet.absoluteFill}
								resizeMode="cover"
							/>
						</View>
						{session?.after_photo_uri ? (
							<Image
								source={{ uri: session.after_photo_uri }}
								style={styles.photo}
								resizeMode="cover"
							/>
						) : showTaskSummary ? (
							<View style={styles.taskSummary}>
								<ArchiveText style={styles.taskSummaryTitle}>
									{FLOW_COPY.todayLog}
								</ArchiveText>
								{completedSteps.map((step) => (
									<View key={step.step_id} style={styles.taskRow}>
										<ArchiveText style={styles.taskCheck}>✓</ArchiveText>
										<ArchiveText style={styles.taskTitle}>
											{step.title}
										</ArchiveText>
									</View>
								))}
								<View style={styles.taskStats}>
									<ArchiveText style={[styles.percent, styles.taskPercent]}>
										{percent === null
											? FLOW_COPY.noApplicableMissions
											: `${percent}%`}
									</ArchiveText>
									<ArchiveText style={[styles.steps, styles.taskSteps]}>
										{counts &&
											GUIDE_COPY.finishedStepCount(
												counts.completed,
												counts.effective,
											)}
									</ArchiveText>
								</View>
							</View>
						) : (
							<View style={[styles.photo, styles.noAfter]} />
						)}
					</View>
					<View style={styles.summary}>
						<View style={styles.copy}>
							<ArchiveText style={styles.logTitle}>
								{titles[record.record_id] ?? FLOW_COPY.recordsTitle}
							</ArchiveText>
							<ArchiveText style={styles.area}>
								🧹 {record.confirmed_area_name}
							</ArchiveText>
							<ArchiveText style={styles.date}>
								{new Date(record.captured_at).toLocaleDateString("ko-KR")}
							</ArchiveText>
						</View>
						{!showTaskSummary && (
							<ArchiveText style={styles.percent}>
								{percent === null
									? FLOW_COPY.noApplicableMissions
									: `${percent}%`}
							</ArchiveText>
						)}
					</View>
					{!showTaskSummary && (
						<ArchiveText style={styles.steps}>
							{counts?.effective === 0
								? FLOW_COPY.noApplicableMissions
								: counts
									? GUIDE_COPY.finishedStepCount(
											counts.completed,
											counts.effective,
										)
									: ANALYSIS_COPY.noTarget}
						</ArchiveText>
					)}
				</Pressable>
				<Pressable
					style={[
						styles.favoriteButton,
						showTaskSummary && styles.favoriteButtonOnBeforePhoto,
					]}
					onPress={() => void toggleFavorite(record.record_id)}
					accessibilityRole="button"
					accessibilityLabel={
						isFavorite
							? FLOW_COPY.removeFavoriteRecord
							: FLOW_COPY.addFavoriteRecord
					}
					accessibilityState={{ selected: isFavorite }}
				>
					<ArchiveText
						style={[
							styles.favoriteHeart,
							isFavorite && styles.favoriteHeartActive,
						]}
					>
						{isFavorite ? "♥" : "♡"}
					</ArchiveText>
				</Pressable>
			</View>
		);
	};

	return (
		<>
			<ScrollView
				contentContainerStyle={[
					styles.container,
					{ paddingTop: contentTopPadding },
				]}
			>
				<View style={styles.backRow}>
					<Pressable
						style={styles.backButton}
						onPress={() => router.back()}
						accessibilityRole="button"
						accessibilityLabel={FLOW_COPY.recordFinishToday}
					>
						<ArchiveText style={styles.backText}>‹</ArchiveText>
					</Pressable>
				</View>
				<View style={styles.titleCard}>
					<View style={styles.titleTopRow}>
						<ArchiveText style={styles.eyebrow}>
							{FLOW_COPY.recordsEyebrowFor(nickname)}
						</ArchiveText>
						<ArchiveText style={styles.headerSparkle}>✦</ArchiveText>
					</View>
					<ArchiveText style={styles.description}>
						{FLOW_COPY.recordsDescription}
					</ArchiveText>
				</View>
				<View style={styles.viewToggle}>
					<Pressable
						style={[
							styles.viewToggleButton,
							viewMode === "calendar" && styles.viewToggleButtonActive,
						]}
						onPress={() => setViewMode("calendar")}
						accessibilityRole="button"
						accessibilityLabel={FLOW_COPY.calendarView}
						accessibilityState={{ selected: viewMode === "calendar" }}
					>
						<ArchiveText
							style={[
								styles.viewToggleEmoji,
								viewMode === "calendar" && styles.viewToggleEmojiActive,
							]}
							accessible={false}
						>
							🗓️
						</ArchiveText>
					</Pressable>
					<Pressable
						style={[
							styles.viewToggleButton,
							viewMode === "cards" && styles.viewToggleButtonActive,
						]}
						onPress={() => setViewMode("cards")}
						accessibilityRole="button"
						accessibilityLabel={FLOW_COPY.cardView}
						accessibilityState={{ selected: viewMode === "cards" }}
					>
						<ArchiveText
							style={[
								styles.viewToggleEmoji,
								viewMode === "cards" && styles.viewToggleEmojiActive,
							]}
							accessible={false}
						>
							🗂️
						</ArchiveText>
					</Pressable>
					<Pressable
						style={[
							styles.viewToggleButton,
							viewMode === "favorites" && styles.viewToggleButtonActive,
						]}
						onPress={() => setViewMode("favorites")}
						accessibilityRole="button"
						accessibilityLabel={FLOW_COPY.favoritesView}
						accessibilityState={{ selected: viewMode === "favorites" }}
					>
						<ArchiveText
							style={[
								styles.viewToggleEmoji,
								viewMode === "favorites" && styles.viewToggleEmojiActive,
							]}
							accessible={false}
						>
							💖
						</ArchiveText>
					</Pressable>
				</View>
				{loading ? (
					<ArchiveText style={styles.emptyText}>
						{FLOW_COPY.loadingRecord}
					</ArchiveText>
				) : records.length === 0 ? (
					<View style={styles.emptyCard}>
						<ArchiveText style={styles.emptyIcon}>🌱</ArchiveText>
						<ArchiveText style={styles.emptyText}>
							{FLOW_COPY.noRecords}
						</ArchiveText>
					</View>
				) : viewMode === "favorites" ? (
					favoriteRecords.length > 0 ? (
						favoriteRecords.map(renderRecordCard)
					) : (
						<View style={styles.emptyCard}>
							<ArchiveText style={styles.favoriteEmptyIcon}>♡</ArchiveText>
							<ArchiveText style={styles.emptyText}>
								{FLOW_COPY.noFavoriteRecords}
							</ArchiveText>
						</View>
					)
				) : viewMode === "calendar" ? (
					<View style={styles.calendarCard}>
						<View style={styles.monthHeader}>
							<Pressable
								style={styles.monthArrow}
								onPress={() => changeMonth(-1)}
								accessibilityRole="button"
								accessibilityLabel="이전 달"
							>
								<ArchiveText style={styles.monthArrowText}>‹</ArchiveText>
							</Pressable>
							<Pressable
								style={styles.monthTitleButton}
								onPress={openMonthPicker}
								accessibilityRole="button"
								accessibilityLabel="연도와 월 선택"
							>
								<ArchiveText style={styles.monthTitle}>
									{calendarMonth.getFullYear()}년 {calendarMonth.getMonth() + 1}
									월
								</ArchiveText>
							</Pressable>
							<Pressable
								style={styles.monthArrow}
								onPress={() => changeMonth(1)}
								accessibilityRole="button"
								accessibilityLabel="다음 달"
							>
								<ArchiveText style={styles.monthArrowText}>›</ArchiveText>
							</Pressable>
						</View>
						<View style={styles.weekdays}>
							{["일", "월", "화", "수", "목", "금", "토"].map((day) => (
								<ArchiveText key={day} style={styles.weekday}>
									{day}
								</ArchiveText>
							))}
						</View>
						<View style={styles.calendarGrid}>
							{calendarCells.map(({ day, key }) => {
								if (day === null) {
									return <View key={key} style={styles.calendarCell} />;
								}
								const dayRecords = recordsByDate[key] ?? [];
								const selected = selectedDate === key;
								const hasFavorite = dayRecords.some((record) =>
									favoriteRecordIds.includes(record.record_id),
								);
								return (
									<Pressable
										key={key}
										style={[
											styles.calendarCell,
											selected && styles.calendarCellSelected,
										]}
										onPress={() => setSelectedDate(key)}
										accessibilityRole="button"
										accessibilityLabel={`${calendarMonth.getMonth() + 1}월 ${day}일${dayRecords.length ? `, 기록 ${dayRecords.length}개` : ""}`}
									>
										{dayRecords[0] ? (
											<Image
												source={{ uri: dayRecords[0].before_photo_uri }}
												style={styles.calendarPhoto}
												resizeMode="cover"
											/>
										) : null}
										<ArchiveText
											style={[
												styles.calendarDay,
												dayRecords.length > 0 && styles.calendarDayWithPhoto,
											]}
										>
											{day}
										</ArchiveText>
										{dayRecords.length > 1 ? (
											<View style={styles.dayCount}>
												<ArchiveText style={styles.dayCountText}>
													+{dayRecords.length - 1}
												</ArchiveText>
											</View>
										) : null}
										{hasFavorite ? (
											<ArchiveText style={styles.calendarFavorite}>
												♥
											</ArchiveText>
										) : null}
									</Pressable>
								);
							})}
						</View>
						<View style={styles.selectedDateSection}>
							{selectedDate ? (
								<>
									<ArchiveText style={styles.selectedDateTitle}>
										{new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
											"ko-KR",
											{ month: "long", day: "numeric" },
										)}
									</ArchiveText>
									{selectedDateRecords.length > 0 ? (
										selectedDateRecords.map(renderRecordCard)
									) : (
										<ArchiveText style={styles.selectedDateEmpty}>
											선택한 날짜에 저장된 기록이 없어요
										</ArchiveText>
									)}
								</>
							) : (
								<ArchiveText style={styles.selectedDatePrompt}>
									날짜를 선택해 기록을 살펴보세요
								</ArchiveText>
							)}
						</View>
					</View>
				) : (
					records.map(renderRecordCard)
				)}
			</ScrollView>
			<AppModal
				visible={monthPickerVisible}
				transparent
				animationType="fade"
				onRequestClose={() => setMonthPickerVisible(false)}
			>
				<View style={styles.pickerOverlay}>
					<Pressable
						style={styles.pickerBackdrop}
						onPress={() => setMonthPickerVisible(false)}
						accessibilityRole="button"
						accessibilityLabel="선택 창 닫기"
					/>
					<View style={styles.pickerCard}>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.yearPickerContent}
							style={styles.yearPickerScroll}
						>
							{yearOptions.map((year) => (
								<Pressable
									key={year}
									style={[
										styles.yearChoice,
										pickerYear === year && styles.yearChoiceSelected,
									]}
									onPress={() => setPickerYear(year)}
									accessibilityRole="button"
									accessibilityState={{ selected: pickerYear === year }}
								>
									<ArchiveText
										style={[
											styles.yearChoiceText,
											pickerYear === year && styles.yearChoiceTextSelected,
										]}
									>
										{year}년
									</ArchiveText>
								</Pressable>
							))}
						</ScrollView>
						<View style={styles.monthPickerGrid}>
							{Array.from({ length: 12 }, (_, index) => index + 1).map(
								(month) => (
									<Pressable
										key={month}
										style={[
											styles.monthChoice,
											pickerMonth === month && styles.monthChoiceSelected,
										]}
										onPress={() => setPickerMonth(month)}
										accessibilityRole="button"
										accessibilityState={{ selected: pickerMonth === month }}
									>
										<ArchiveText
											style={[
												styles.monthChoiceText,
												pickerMonth === month && styles.monthChoiceTextSelected,
											]}
										>
											{month}월
										</ArchiveText>
									</Pressable>
								),
							)}
						</View>
						<View style={styles.pickerActions}>
							<Pressable
								style={styles.pickerCancel}
								onPress={() => setMonthPickerVisible(false)}
							>
								<ArchiveText style={styles.pickerCancelText}>취소</ArchiveText>
							</Pressable>
							<Pressable style={styles.pickerApply} onPress={applyMonthPicker}>
								<ArchiveText style={styles.pickerApplyText}>이동</ArchiveText>
							</Pressable>
						</View>
					</View>
				</View>
			</AppModal>
		</>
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
		fontSize: 17,
		fontWeight: "700",
	},
	headerSparkle: { color: "#E5A94D", fontSize: 22, marginRight: 2 },
	description: {
		color: "#6E806F",
		fontSize: 13,
		lineHeight: 20,
		marginTop: 4,
	},
	viewToggle: {
		flexDirection: "row",
		gap: 6,
		padding: 5,
		borderRadius: 999,
		backgroundColor: "#E7F0E1",
		marginBottom: 14,
	},
	viewToggleButton: {
		flex: 1,
		minHeight: 46,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 999,
	},
	viewToggleButtonActive: {
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#D6E5D1",
	},
	viewToggleEmoji: { fontSize: 23, opacity: 0.7 },
	viewToggleEmojiActive: { opacity: 1, transform: [{ scale: 1.08 }] },
	calendarCard: {
		padding: 14,
		borderRadius: 26,
		borderWidth: 1,
		borderColor: "#E2EBD9",
		backgroundColor: "#F2F8E8",
		marginBottom: 14,
	},
	monthHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 12,
	},
	monthArrow: {
		width: 36,
		height: 36,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 18,
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#DDE8D8",
	},
	monthArrowText: { color: "#40805A", fontSize: 27, lineHeight: 31 },
	monthTitleButton: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 16,
	},
	monthTitle: { color: "#117354", fontSize: 20, fontWeight: "700" },
	weekdays: { flexDirection: "row", marginBottom: 4 },
	weekday: {
		width: "14.2857%",
		color: "#718078",
		fontSize: 13,
		fontWeight: "700",
		textAlign: "center",
		paddingVertical: 7,
	},
	calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
	calendarCell: {
		width: "14.2857%",
		aspectRatio: 1,
		alignItems: "center",
		justifyContent: "center",
		position: "relative",
		borderRadius: 999,
		borderWidth: 2,
		borderColor: "transparent",
	},
	calendarCellSelected: { borderColor: "#55A96D" },
	calendarPhoto: {
		position: "absolute",
		width: "86%",
		height: "86%",
		borderRadius: 999,
	},
	calendarDay: { color: "#89968D", fontSize: 15, fontWeight: "700" },
	calendarDayWithPhoto: {
		color: "#FFFFFF",
		fontSize: 17,
		textShadowColor: "rgba(0,0,0,0.55)",
		textShadowOffset: { width: 0, height: 1 },
		textShadowRadius: 3,
	},
	dayCount: {
		position: "absolute",
		right: 0,
		bottom: 0,
		minWidth: 16,
		height: 16,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 8,
		backgroundColor: "#55A96D",
		paddingHorizontal: 3,
	},
	dayCountText: { color: "#FFFFFF", fontSize: 9, fontWeight: "700" },
	calendarFavorite: {
		position: "absolute",
		left: 1,
		bottom: 0,
		color: "#E85B78",
		fontSize: 12,
		fontWeight: "800",
		textShadowColor: "#FFFFFF",
		textShadowRadius: 2,
	},
	selectedDateSection: {
		marginTop: 14,
		paddingTop: 14,
		borderTopWidth: 1,
		borderTopColor: "#DDE8D8",
	},
	selectedDateTitle: {
		color: "#117354",
		fontSize: 16,
		fontWeight: "700",
		marginBottom: 10,
	},
	selectedDateEmpty: { color: "#78877D", fontSize: 13, paddingVertical: 6 },
	selectedDatePrompt: { color: "#78877D", fontSize: 13, paddingVertical: 6 },
	pickerOverlay: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 24,
	},
	pickerBackdrop: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		backgroundColor: "rgba(16,32,23,0.38)",
	},
	pickerCard: {
		width: "100%",
		maxWidth: 360,
		padding: 20,
		borderRadius: 28,
		backgroundColor: "#FFF9F0",
		borderWidth: 1,
		borderColor: "#E2EBD9",
	},
	yearPickerScroll: { maxHeight: 52, marginBottom: 12 },
	yearPickerContent: { alignItems: "center", gap: 8 },
	yearChoice: {
		minWidth: 76,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 15,
		borderWidth: 1,
		borderColor: "#DDE8D8",
		backgroundColor: "#FFFFFF",
	},
	yearChoiceSelected: { backgroundColor: "#E5F1DC", borderColor: "#BFD5B7" },
	yearChoiceText: { color: "#687B6F", fontSize: 14, fontWeight: "600" },
	yearChoiceTextSelected: { color: "#117354", fontWeight: "800" },
	monthPickerGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
	monthChoice: {
		width: "25%",
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 10,
		borderRadius: 14,
	},
	monthChoiceSelected: { backgroundColor: "#E5F1DC" },
	monthChoiceText: { color: "#687B6F", fontSize: 14, fontWeight: "600" },
	monthChoiceTextSelected: { color: "#117354", fontWeight: "800" },
	pickerActions: { flexDirection: "row", gap: 10, marginTop: 20 },
	pickerCancel: {
		flex: 1,
		alignItems: "center",
		paddingVertical: 13,
		borderRadius: 18,
		backgroundColor: "#EDF2E9",
	},
	pickerCancelText: { color: "#617366", fontSize: 15, fontWeight: "700" },
	pickerApply: {
		flex: 1,
		alignItems: "center",
		paddingVertical: 13,
		borderRadius: 18,
		backgroundColor: "#55A96D",
	},
	pickerApplyText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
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
		position: "relative",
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
	favoriteButton: {
		position: "absolute",
		top: 20,
		right: 20,
		width: 40,
		height: 40,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 20,
		backgroundColor: "rgba(255,255,255,0.94)",
		borderWidth: 1,
		borderColor: "#F2DCE0",
		zIndex: 1,
	},
	favoriteButtonOnBeforePhoto: { left: 20, right: undefined },
	favoriteHeart: { color: "#8D9A91", fontSize: 24, lineHeight: 29 },
	favoriteHeartActive: { color: "#E85B78" },
	favoriteEmptyIcon: {
		color: "#E85B78",
		fontSize: 34,
		marginBottom: 8,
	},
	photoPair: {
		flexDirection: "row",
		gap: 8,
		borderRadius: 19,
		overflow: "hidden",
	},
	photo: { flex: 1, height: 138 },
	summaryBeforePhoto: { flex: 1, minHeight: 138 },
	noAfter: { backgroundColor: "#DDEBE1" },
	taskSummary: {
		flex: 1,
		minWidth: 0,
		padding: 12,
		borderRadius: 19,
		backgroundColor: "#EAF3DC",
	},
	taskSummaryTitle: {
		color: "#117354",
		fontSize: 14,
		fontWeight: "700",
		marginBottom: 8,
	},
	taskRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 6,
		paddingVertical: 7,
		borderBottomWidth: 1,
		borderBottomColor: "#D6E5CC",
	},
	taskCheck: {
		width: 18,
		height: 18,
		borderRadius: 9,
		overflow: "hidden",
		backgroundColor: "#117354",
		color: "#FFFFFF",
		fontSize: 12,
		lineHeight: 18,
		textAlign: "center",
	},
	taskTitle: { flex: 1, minWidth: 0, color: "#365344", fontSize: 13 },
	taskStats: { alignItems: "stretch", gap: 6, marginTop: 10 },
	taskPercent: { textAlign: "center" },
	taskSteps: { alignSelf: "stretch", marginTop: 0, textAlign: "center" },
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
