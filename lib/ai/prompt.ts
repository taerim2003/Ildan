// 사진에서 구역·정리 대상만 판별한다. 청소 단계는 lib/plan/buildPlan.ts에서 만든다.

export function buildPrompt(): string {
	return `You are analyzing one cluttered area so a person who feels overwhelmed can start with a small, safe action.
Look only at clearly visible items that are out of place. Do not infer objects outside the image. Return JSON only.

- area: choose exactly one key for the main visible spot: bed, floor, desk, wardrobe, sofa, table, sink, counter, shelf, chair, entryway, bathroom, other. Use other only when none fits. Return the key exactly as written, never a Korean sentence.
- objects: distinct visible kinds of out-of-place items. Include each kind once, with a specific short English noun phrase in name and a short Korean noun in nameKo. Do not include furniture or items that clearly belong in place. Use an empty array if nothing is clearly out of place.
  - category must be one of: trash, recycling, dishware, laundry, belongings, hazard.
  - trash: clearly disposable wrappers, used tissues, empty packaging.
  - recycling: bottles, cans, and packaging that should be sorted rather than thrown away as mixed trash.
  - dishware: reusable cups, plates, bowls, or utensils.
  - laundry: clothing, towels, and washable fabric.
  - belongings: personal, valuable, important, or uncertain items that should be kept and put away, never assumed disposable.
  - hazard: clearly visible sharp, hot, leaking, moldy, or potentially hazardous items that must not be handled casually.
- amount: the overall amount of clutter. Use low for a few items, medium for several items or groups, and high when clutter covers much of the visible surface.

Safety and uncertainty rules:
- If you cannot tell whether an item is trash or a personal/important item, classify it as belongings.
- Never recommend discarding documents, medication, electronics, valuables, or an item whose owner is unclear as trash.
- Do not identify people or infer private information from the image.
- Do not ask the person to handle sharp, hot, leaking, moldy, or hazardous objects. If one is clearly visible, classify it as hazard so the app can tell the person not to touch it and get appropriate help.
- Do not infer cleanliness or hygiene from the image beyond what is clearly visible.`;
}
