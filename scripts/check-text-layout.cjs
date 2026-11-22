const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const project = path.resolve(__dirname, "..");
function load(file, dependencies = {}, intl = Intl) {
	const module = { exports: {} };
	const code = ts.transpileModule(
		fs.readFileSync(path.join(project, file), "utf8"),
		{
			compilerOptions: {
				target: ts.ScriptTarget.ES2022,
				module: ts.ModuleKind.CommonJS,
				jsx: ts.JsxEmit.ReactJSX,
			},
		},
	).outputText;
	new Function("exports", "require", "module", "Intl", code)(
		module.exports,
		(name) =>
			Object.hasOwn(dependencies, name) ? dependencies[name] : require(name),
		module,
		intl,
	);
	return module.exports;
}
const textLayout = load("lib/ui/textLayout.ts");
const unprotect = (value) => value.replaceAll("\u2060", "");
const samples = [
	"오늘 목표의 대부분을 해냈어요.",
	"오늘의 공간에 큰 변화를 만들었네요. 멋져요!",
	"안녕하세요 👨‍👩‍👧‍👦 👩🏽‍💻 🇰🇷 e\u0301",
	"123/456단계 완료!",
];
assert.equal(
	textLayout.plainTextFromChildren(["완료 ", 2, "/", 3, false, null]),
	"완료 2/3",
);
assert.equal(textLayout.plainTextFromChildren({ type: "styled child" }), null);
assert.equal(
	textLayout.normalizeDisplayText("한 문장\r\n  이어서\n다음 말"),
	"한 문장 이어서 다음 말",
);
for (const sample of samples) {
	const protectedText = textLayout.protectNativeWords(sample);
	assert.equal(unprotect(protectedText), sample);
	assert.equal(textLayout.protectNativeWords(protectedText), protectedText);
	assert.deepEqual(protectedText.match(/\s+/gu), sample.match(/\s+/gu));
}
const emojiSample = "👨‍👩‍👧‍👦 👩🏽‍💻 🇰🇷 e\u0301";
assert.equal(textLayout.protectNativeWords(emojiSample), emojiSample);
const fallback = load("lib/ui/textLayout.ts", {}, { Segmenter: undefined });
assert.equal(
	fallback.protectNativeWords(emojiSample),
	emojiSample.normalize("NFC"),
);
assert.equal(unprotect(fallback.protectNativeWords("한글 단어")), "한글 단어");
assert.equal(textLayout.wordFitScale(300, 90, 20), 1);
assert.equal(textLayout.wordFitScale(0, 90, 20), 1);
assert.ok(textLayout.wordFitScale(120, 240, 20) * 240 < 100);
assert.equal(
	textLayout.horizontalTextInsets({
		padding: 10,
		paddingLeft: 20,
		borderWidth: 1,
	}),
	32,
);
console.log(
	"PASS: plain content, whitespace, Hangul/emoji graphemes, fallback, and longest-word fitting.",
);

const flat = (value) =>
	Object.assign(
		{},
		...[value]
			.flat(Infinity)
			.filter((part) => part && typeof part === "object"),
	);
function nodes(element) {
	if (Array.isArray(element)) return element.flatMap(nodes);
	if (!element || typeof element !== "object") return [];
	return [element, ...nodes(element.props?.children)];
}
function harness(os) {
	const cells = [];
	let cursor = 0;
	const window = { width: 390, height: 844, fontScale: 1, scale: 2 };
	const react = {
		forwardRef: (render) => render,
		useState(initial) {
			const index = cursor++;
			if (!(index in cells)) cells[index] = initial;
			return [
				cells[index],
				(next) => {
					cells[index] = typeof next === "function" ? next(cells[index]) : next;
				},
			];
		},
		useRef(initial) {
			const index = cursor++;
			if (!(index in cells)) cells[index] = { current: initial };
			return cells[index];
		},
	};
	const native = {
		Text: "NativeText",
		TextInput: "NativeInput",
		View: "View",
		Platform: { OS: os, select: (options) => options[os] ?? options.default },
		StyleSheet: { create: (styles) => styles, flatten: flat },
		useWindowDimensions: () => window,
	};
	const { TYPOGRAPHY } = load("lib/ui/typography.ts", {
		"react-native": native,
	});
	const { AppText, AppTextInput } = load("components/Typography.tsx", {
		react,
		"react-native": native,
		"../lib/ui/typography": { TYPOGRAPHY },
		"../lib/ui/textLayout": textLayout,
	});
	const ref = { current: null };
	return {
		window,
		ref,
		TYPOGRAPHY,
		AppTextInput,
		render(props) {
			cursor = 0;
			const all = nodes(AppText(props, ref));
			const texts = all.filter((node) => node.type === "NativeText");
			return {
				visible: texts[0],
				measure: texts[1],
				clip: all.find((node) => node.props?.accessibilityElementsHidden),
			};
		},
	};
}
const event = (width) => ({
	nativeEvent: { layout: { x: 0, y: 0, width, height: 30 } },
});
for (const os of ["web", "ios", "android"]) {
	const h = harness(os);
	let forwardedWidth = 0;
	const onPress = () => {};
	const props = {
		variant: "encouragement",
		style: {
			fontFamily: "serif",
			fontSize: 24,
			fontWeight: "800",
			paddingHorizontal: 10,
		},
		children: "한 문장\n길면 띄어쓰기에서 내려요",
		numberOfLines: 1,
		adjustsFontSizeToFit: true,
		onPress,
		onLayout: (value) => {
			forwardedWidth = value.nativeEvent.layout.width;
		},
	};
	let result = h.render(props);
	assert.equal(
		unprotect(result.visible.props.children),
		"한 문장 길면 띄어쓰기에서 내려요",
	);
	assert.equal(
		result.visible.props.accessibilityLabel,
		"한 문장 길면 띄어쓰기에서 내려요",
	);
	assert.equal(result.visible.props.ref, h.ref);
	assert.equal(result.visible.props.onPress, onPress);
	assert.equal(result.visible.props.numberOfLines, 0);
	assert.equal(result.visible.props.adjustsFontSizeToFit, false);
	assert.equal(
		flat(result.visible.props.style).fontFamily,
		h.TYPOGRAPHY.fontFamily,
	);
	assert.equal(flat(result.visible.props.style).fontWeight, "700");
	if (os === "web")
		assert.equal(flat(result.visible.props.style).wordBreak, "keep-all");
	else assert.ok(result.visible.props.children.includes("\u2060"));
	assert.equal(
		result.clip.props.importantForAccessibility,
		"no-hide-descendants",
	);
	assert.deepEqual(
		[flat(result.clip.props.style).width, flat(result.clip.props.style).height],
		[0, 0],
	);
	result.visible.props.onLayout(event(300));
	result.measure.props.onLayout(event(90));
	result = h.render(props);
	assert.equal(forwardedWidth, 300);
	assert.equal(
		flat(result.visible.props.style).fontSize,
		24,
		"A long sentence with short words must wrap, not shrink",
	);
	const old = result;
	const long = { ...props, children: "공백없는아주긴닉네임" };
	result = h.render(long);
	result.visible.props.onLayout(event(200));
	result.measure.props.onLayout(event(400));
	result = h.render(long);
	const fitted = flat(result.visible.props.style);
	assert.equal(fitted.width, 200);
	assert.ok(fitted.fontSize < 24 && fitted.fontSize > 0);
	for (let i = 0; i < 8; i++) {
		result.visible.props.onLayout(event(200));
		result.measure.props.onLayout(event(400));
		result = h.render(long);
		assert.equal(
			flat(result.visible.props.style).fontSize,
			fitted.fontSize,
			"Font fitting must not repeatedly shrink",
		);
	}
	old.visible.props.onLayout(event(1));
	old.measure.props.onLayout(event(999));
	assert.equal(
		flat(h.render(long).visible.props.style).fontSize,
		fitted.fontSize,
		"Stale measurements must not affect new text",
	);
	h.window.width = 768;
	result = h.render(long);
	assert.equal(
		flat(result.visible.props.style).fontSize,
		24,
		"Resizing must remeasure available width",
	);
	result.visible.props.onLayout(event(500));
	result.measure.props.onLayout(event(400));
	assert.equal(flat(h.render(long).visible.props.style).fontSize, 24);
	const onChangeText = () => {};
	const input = h.AppTextInput(
		{ value: "원래\n입력값", onChangeText, style: { fontFamily: "serif" } },
		h.ref,
	);
	assert.equal(input.props.value, "원래\n입력값");
	assert.equal(input.props.onChangeText, onChangeText);
	assert.equal(input.props.ref, h.ref);
	assert.equal(flat(input.props.style).fontFamily, h.TYPOGRAPHY.fontFamily);
}
console.log(
	"PASS: web/iOS/Android wrapping, original accessibility labels, font/ref/events, stable fitting, resizing, and unchanged input values.",
);

const completion = load("lib/plan/completionCopy.ts");
for (const screen of ["afterPhoto", "compare", "result"]) {
	for (const rate of [0, 50, 80, 100]) {
		for (let i = 0; i < 5; i++) {
			assert.ok(
				!completion
					.getCompletionMessage("테스트", rate, `session-${i}`, screen)
					.includes("\n"),
			);
		}
	}
}
const oldProps = new Set([
	"numberOfLines",
	"adjustsFontSizeToFit",
	"minimumFontScale",
	"lineBreakStrategyIOS",
	"textBreakStrategy",
]);
const files = fs
	.readdirSync(path.join(project, "app"))
	.filter((file) => file.endsWith(".tsx"))
	.map((file) => `app/${file}`)
	.concat("components/StepHighlight.tsx");
for (const file of files) {
	const source = fs.readFileSync(path.join(project, file), "utf8");
	const parsed = ts.createSourceFile(
		file,
		source,
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TSX,
	);
	const visit = (node) => {
		if (
			(ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
			node.tagName.getText(parsed) === "Text"
		) {
			for (const prop of node.attributes.properties) {
				assert.ok(
					!oldProps.has(prop.name?.getText(parsed)),
					`${file}: per-screen line cap or break override`,
				);
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(parsed);
}
console.log(
	"PASS: completion messages have no forced character-count breaks; all UI text uses the common wrapping policy.",
);
