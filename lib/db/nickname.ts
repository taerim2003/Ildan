import AsyncStorage from "@react-native-async-storage/async-storage";

const NICKNAME_STORAGE_KEY = "ildan.nickname";

export async function getNickname(): Promise<string | null> {
	return AsyncStorage.getItem(NICKNAME_STORAGE_KEY);
}

export async function saveNickname(nickname: string): Promise<void> {
	await AsyncStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
}
