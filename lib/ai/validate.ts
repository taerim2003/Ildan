// VLM 출력 검사 (MVP A 명세 v0.3, 3절 "앱 검증"). 중계 서버와 앱이 함께 쓴다. VLM 출력은 믿지 않는다.
// - 형식이 틀리면 응답 전체를 무효(null)로 본다. 무효 응답을 no_target으로 바꾸지 않는다.
// - bbox만 누락·범위 오류이면 그 대상의 bbox를 null로 두고 나머지는 유지한다.
// - target_id 중복은 형식 오류다. 좌표가 겹친다는 이유로 대상을 합치지 않는다.
// - severity·action이 정해진 값이 아니면 형식 오류다. 물체 이름·목적지·문장만 틀리면 그 값만 버린다
//   (이름은 품목 이름으로, 문장은 null로 두어 앱이 행동별 기본 문구를 쓴다).

import {
  ACTIONS,
  ANALYSIS_STATUSES,
  AREA_MAX_LENGTH,
  AREA_MIN_LENGTH,
  type AnalysisResult,
  type Bbox,
  CATEGORY_CODES,
  CATEGORY_NAMES,
  CONTENT_STATES,
  DESTINATION_MAX_LENGTH,
  IMPACTS,
  INSTRUCTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  QUANTITIES,
  SEVERITIES,
  type Target,
} from "../../types/analysis";

function isOneOf<T extends string>(
  list: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 앞뒤 공백을 지운 1~30자 구역명이면 돌려주고, 아니면 null */
function cleanArea(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const area = value.trim();
  if (area.length < AREA_MIN_LENGTH || area.length > AREA_MAX_LENGTH) {
    return null;
  }
  return area;
}

/** 앞뒤 공백을 지운 한 줄 문자열이 1~max자면 돌려주고, 아니면 null */
function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text.length === 0 || text.length > max || /[\r\n]/.test(text)) return null;
  return text;
}

/** 0 ≤ x1 < x2 ≤ 1, 0 ≤ y1 < y2 ≤ 1인 숫자 4개면 돌려주고, 아니면 null */
function cleanBbox(value: unknown): Bbox | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  if (!value.every((n) => typeof n === "number" && Number.isFinite(n))) {
    return null;
  }
  const [x1, y1, x2, y2] = value as Bbox;
  if (!(0 <= x1 && x1 < x2 && x2 <= 1 && 0 <= y1 && y1 < y2 && y2 <= 1)) {
    return null;
  }
  return [x1, y1, x2, y2];
}

/** 대상 하나를 검사한다. 필수 키·코드가 틀리면 null (응답 전체 무효) */
function parseTarget(value: unknown): Target | null {
  if (!isRecord(value)) return null;
  const { target_id, category_code, quantity, contents, bbox } = value;
  const { name, action, destination, instruction, impact } = value;
  const cleanedInstruction = cleanText(instruction, INSTRUCTION_MAX_LENGTH)
    ?.replace(/\./g, "")
    .trim();

  if (typeof target_id !== "string" || target_id.trim() === "") return null;
  if (!isOneOf(CATEGORY_CODES, category_code)) return null;
  if (!isOneOf(QUANTITIES, quantity)) return null;
  if (!isRecord(contents)) return null;
  const { liquid, food } = contents;
  if (!isOneOf(CONTENT_STATES, liquid) || !isOneOf(CONTENT_STATES, food)) {
    return null;
  }
  if (!isOneOf(ACTIONS, action)) return null;

  return {
    target_id: target_id.trim(),
    category_code,
    quantity,
    contents: { liquid, food },
    bbox: cleanBbox(bbox),
    name: cleanText(name, NAME_MAX_LENGTH) ?? CATEGORY_NAMES[category_code],
    action,
    destination: cleanText(destination, DESTINATION_MAX_LENGTH),
    instruction: cleanedInstruction || null,
    // 트랙2의 할 일 고르기에만 쓰는 보조 값이라, 틀려도 대상을 버리지 않고 medium으로 본다.
    impact: isOneOf(IMPACTS, impact) ? impact : "medium",
  };
}

/** 정해진 키·선택지와 status·배열의 일관성을 검사한다. 하나라도 틀리면 null */
export function parseAnalysisResult(value: unknown): AnalysisResult | null {
  if (!isRecord(value)) return null;
  const { status, area, severity, targets } = value;

  if (!isOneOf(ANALYSIS_STATUSES, status)) return null;
  if (!Array.isArray(targets)) return null;

  if (status === "unreadable") {
    if (area !== null || targets.length > 0) return null;
    return { status, area: null, severity: null, targets: [] };
  }

  const cleanedArea = cleanArea(area);
  if (cleanedArea === null) return null;
  if (!isOneOf(SEVERITIES, severity)) return null;

  if (status === "no_target") {
    if (targets.length > 0) return null;
    return { status, area: cleanedArea, severity, targets: [] };
  }

  // status === "ok": 대상이 1개 이상이고 모두 유효해야 한다
  if (targets.length === 0) return null;
  const parsed: Target[] = [];
  const seenIds = new Set<string>();
  for (const item of targets) {
    const target = parseTarget(item);
    if (!target || seenIds.has(target.target_id)) return null;
    seenIds.add(target.target_id);
    parsed.push(target);
  }
  return { status, area: cleanedArea, severity, targets: parsed };
}
