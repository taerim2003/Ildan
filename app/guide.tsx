import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

// 임시 화면: 개발 환경 확인용 가짜 단계
const STEPS = [
  "눈에 보이는 쓰레기를 봉투에 담기",
  "컵과 그릇을 싱크대로 옮기기",
  "옷을 빨래통에 넣기",
];

export default function Guide() {
  const [current, setCurrent] = useState(0);
  const done = current >= STEPS.length;

  return (
    <View style={styles.container}>
      <Text style={styles.progress}>
        {done ? "완료!" : `${current + 1} / ${STEPS.length} 단계`}
      </Text>
      <Text style={styles.step}>
        {done ? "일단 움직였어요. 잘했어요!" : STEPS[current]}
      </Text>
      <Pressable
        style={styles.button}
        onPress={() => (done ? router.back() : setCurrent(current + 1))}
      >
        <Text style={styles.buttonText}>
          {done ? "처음으로" : "완료했어요"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4FAF6",
    padding: 24,
  },
  progress: { fontSize: 15, color: "#2E9E5B", fontWeight: "600" },
  step: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1E2A22",
    textAlign: "center",
    marginTop: 12,
    marginBottom: 40,
  },
  button: {
    backgroundColor: "#2E9E5B",
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 14,
  },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
});
