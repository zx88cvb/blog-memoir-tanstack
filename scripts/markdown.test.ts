import assert from "node:assert/strict";
import { test } from "node:test";
import { compileMarkdown, countWordsAndReadingTime } from "./markdown.ts";

test("Chinese and repeated headings use stable GitHub anchors", async () => {
	const result = await compileMarkdown(
		"## 前言\n\n## 前言\n\n### Use `code` & links\n",
	);
	assert.deepEqual(
		result.toc.map((item) => item.url),
		["#前言", "#前言-1", "#use-code--links"],
	);
	assert.ok(result.html.includes('id="前言-1"'));
});

test("Markdown tables, deletion, figures, code and unknown languages render", async () => {
	const result = await compileMarkdown(
		'| A | B |\n| - | - |\n| 一 | 二 |\n\n~~删除~~\n\n<figure class="test"><img src="/logo.png" alt="image"><figcaption>Caption</figcaption></figure>\n\n```js\nconst value = "<tag>";\n```\n\n```not-a-known-language\n<script>alert(1)</script>\n```',
	);
	assert.ok(result.html.includes("<table>"));
	assert.ok(result.html.includes("<s>删除</s>"));
	assert.ok(result.html.includes('<figure class="test">'));
	assert.ok(result.html.includes('class="shiki'));
	assert.ok(result.html.includes("&lt;script&gt;"));
	assert.ok(result.plainText.includes("Caption"));
	assert.ok(result.plainText.includes('const value = "<tag>"'));
});

test("中英文混排字数统计与预计阅读时间计算准确", async () => {
	// 短文本最少返回 1 分钟
	const shortStats = countWordsAndReadingTime("你好 world!");
	assert.equal(shortStats.wordCount, 3);
	assert.equal(shortStats.readingTimeMinutes, 1);

	// 600 个中文字符（约 2 分钟）+ 200 个英文单词（约 1 分钟）=> 总字数 800，预计 3 分钟
	const longText = `${"测".repeat(600)} ${"word ".repeat(200)}`;
	const longStats = countWordsAndReadingTime(longText);
	assert.equal(longStats.wordCount, 800);
	assert.equal(longStats.readingTimeMinutes, 3);

	// compileMarkdown 应同时输出 wordCount 与 readingTimeMinutes
	const compiled = await compileMarkdown(
		"# 标题\n\n这是一段用于测试的 TanStack Start 正文。",
	);
	assert.ok(compiled.wordCount > 0);
	assert.equal(compiled.readingTimeMinutes, 1);
});
