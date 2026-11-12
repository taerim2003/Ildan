// VLM에게 보내는 프롬프트. 중계 서버(server/)가 import해서 쓴다.
// 선택지 키는 types/analysis.ts에서 가져온다. 여기서는 모델이 이해할 영어 설명만 붙인다.

import { AREAS_BY_ROOM, type Area, type RoomType } from "../../types/analysis";

const ROOM_NAMES: Record<RoomType, string> = {
  bedroom: "bedroom",
  living_room: "living room",
  kitchen: "kitchen",
  workspace: "workspace (desk area)",
};

const AREA_DESCRIPTIONS: Record<Area, string> = {
  bed: "on top of the bed",
  floor_by_bed: "the floor next to the bed",
  desk: "on top of a desk",
  wardrobe_front: "in front of a wardrobe or closet",
  sofa: "on the sofa",
  coffee_table: "on the coffee table",
  floor: "the floor",
  tv_area: "around the TV or TV stand",
  sink: "in or around the sink",
  countertop: "on the kitchen counter",
  dining_table: "on the dining table",
  desk_surface: "on top of the desk",
  under_desk: "under the desk",
  shelf: "on a shelf",
  chair: "on a chair",
};

export function buildPrompt(roomType: RoomType): string {
  const areaLines = AREAS_BY_ROOM[roomType]
    .map((area) => `  - ${area}: ${AREA_DESCRIPTIONS[area]}`)
    .join("\n");

  return `This photo shows one spot in a messy ${ROOM_NAMES[roomType]}. It was taken by someone who finds it hard to start cleaning.
Judge only what is clearly visible and answer with JSON.

- area: the spot the photo mainly shows. Pick the closest one:
${areaLines}
- objects: every item that is out of place and should be tidied up, including small items near the edges of the photo.
  - name: a short, specific English noun phrase (e.g. "crumpled tissue", "plastic water bottle", "poker chips").
  - nameKo: the same item as a short Korean noun phrase (e.g. "구겨진 휴지", "플라스틱 물병", "포커 칩"). A noun only, never a sentence.
  List each kind of item once, even if there are several. Do not count them.
  Do not include furniture, people, or things that belong where they are.
  Use an empty list if nothing is out of place.
- amount: how much is out of place overall:
  - low: a few items
  - medium: a noticeable pile or several groups of items
  - high: items cover most of the visible surface`;
}
