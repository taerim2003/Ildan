import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { REMINDER_COPY } from "../plan/reminderCopy";

const CHANNEL_ID = "daily-reminder";
const REMINDER_HOUR = 20;
const REMINDER_MINUTE = 0;

if (Platform.OS !== "web") {
	// 앱을 보고 있을 때 알림이 와도 배너로 보여 준다.
	Notifications.setNotificationHandler({
		handleNotification: async () => ({
			shouldShowBanner: true,
			shouldShowList: true,
			shouldPlaySound: false,
			shouldSetBadge: false,
		}),
	});
}

// 알림 허락을 묻고, 허락하면 매일 저녁 8시 알림을 하나만 예약한다.
// 웹은 로컬 예약 알림이 없어 아무것도 하지 않는다. 실패해도 앱 흐름을 막지 않는다.
export async function enableDailyReminder(): Promise<void> {
	if (Platform.OS === "web") return;
	try {
		if (Platform.OS === "android") {
			// 안드로이드 13+는 채널이 있어야 허락 창이 뜬다.
			await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
				name: REMINDER_COPY.channelName,
				importance: Notifications.AndroidImportance.DEFAULT,
			});
		}
		const { granted } = await Notifications.requestPermissionsAsync();
		if (!granted) return;

		await Notifications.cancelAllScheduledNotificationsAsync();
		await Notifications.scheduleNotificationAsync({
			content: { title: REMINDER_COPY.title, body: REMINDER_COPY.body },
			trigger: {
				type: Notifications.SchedulableTriggerInputTypes.DAILY,
				hour: REMINDER_HOUR,
				minute: REMINDER_MINUTE,
				channelId: CHANNEL_ID,
			},
		});
	} catch (error) {
		console.error(error);
	}
}
