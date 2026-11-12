// VLM 출력 검사. 중계 서버와 앱이 함께 쓴다. VLM 출력은 믿지 않는다.

import {
  AMOUNTS,
  type AnalysisResult,
  AREAS_BY_ROOM,
  type Amount,
  type Area,
  type DetectedObject,
  MAX_OBJECT_NAME_LENGTH,
  MAX_OBJECTS,
  ROOM_TYPES,
  type RoomType,
} from "../../types/analysis";

function isOneOf<T extends string>(
  list: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

export function isRoomType(value: unknown): value is RoomType {
  return isOneOf(ROOM_TYPES, value);
}

/** 앞뒤 공백을 지운 짧은 이름이면 돌려주고, 아니면 null */
function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (name.length === 0 || name.length > MAX_OBJECT_NAME_LENGTH) return null;
  return name;
}

/** 이름이 비었거나 너무 긴 물체는 버리고, 영어 이름이 겹치면 하나만 남긴다. */
function cleanObjects(list: unknown[]): DetectedObject[] {
  const seen = new Set<string>();
  const result: DetectedObject[] = [];
  for (const item of list) {
    if (typeof item !== "object" || item === null) continue;
    const { name, nameKo } = item as Record<string, unknown>;
    const en = cleanName(name);
    const ko = cleanName(nameKo);
    if (!en || !ko || seen.has(en.toLowerCase())) continue;
    seen.add(en.toLowerCase());
    result.push({ name: en, nameKo: ko });
    if (result.length === MAX_OBJECTS) break;
  }
  return result;
}

/**
 * 정해진 키·선택지인지 검사한다.
 * area가 그 방의 선택지가 아니거나 amount가 틀리거나 objects가 배열이 아니면 null.
 * objects 안의 잘못된 항목은 버린다.
 */
export function parseAnalysisResult(
  value: unknown,
  roomType: RoomType,
): AnalysisResult | null {
  if (typeof value !== "object" || value === null) return null;
  const { area, objects, amount } = value as Record<string, unknown>;

  if (!isOneOf<Area>(AREAS_BY_ROOM[roomType], area)) return null;
  if (!isOneOf<Amount>(AMOUNTS, amount)) return null;
  if (!Array.isArray(objects)) return null;

  return { area, objects: cleanObjects(objects), amount };
}
