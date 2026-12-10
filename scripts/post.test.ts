import assert from "node:assert/strict";
import { test } from "node:test";
import { loadPostService } from "./load-post-service.ts";

const { filterPosts, getRelatedPosts, groupPostsByYear } =
	await loadPostService();

import { postSchema } from "./post-schema.ts";

const base = { title: "示例", date: "2026-01-01", content: "正文" };

test("updated is optional, accepts real dates and cannot precede publication", () => {
	assert.equal(postSchema.parse(base).updated, undefined);
	for (const updated of ["2026-01-01", "2026-10-28"])
		assert.equal(postSchema.parse({ ...base, updated }).updated, updated);
	for (const updated of [
		"2025-12-31",
		"2026-02-30",
		"2026-13-01",
		"invalid",
		"2026-1-2",
		"",
	])
		assert.equal(
			postSchema.safeParse({ ...base, updated }).success,
			false,
			updated,
		);
});

const posts = Array.from({ length: 12 }, (_, index) => ({
	slug: `post-${index}`,
	title: `示例 ${index}`,
	date: `2026-01-${String(index + 1).padStart(2, "0")}`,
	excerpt: "摘要词",
	description: "描述词",
	tags: ["TagOnly"],
	categories: ["Special Category"],
	author: "Author",
	wordCount: 500,
	readingTimeMinutes: 2,
	published: true,
	plainText: "仅正文关键词 MiXeDCaSe",
}));

test("shared search matches all fields, Chinese, case and surrounding whitespace", () => {
	for (const q of [
		"示例",
		"摘要词",
		"描述词",
		"tagonly",
		"special category",
		"仅正文关键词",
		"  mixedCASE  ",
	])
		assert.equal(filterPosts(posts, { q }).length, 12, q);
	assert.equal(filterPosts(posts, { q: "missing" }).length, 0);
	assert.deepEqual(filterPosts(posts, { q: "  " }), filterPosts(posts));
});

test("published filtering, category normalization and chronological order are shared", () => {
	const source = [...posts, { ...posts[0], slug: "draft", published: false }];
	const result = filterPosts(source, {
		q: "仅正文关键词",
		category: " SPECIAL-CATEGORY ",
	});
	assert.equal(result.length, 12);
	assert.deepEqual(
		result.map((post) => post.slug),
		posts
			.slice()
			.reverse()
			.map((post) => post.slug),
	);
	assert.equal(filterPosts(source, { category: "tagonly" }).length, 12);
	assert.equal(filterPosts(source, { category: "other" }).length, 0);
	assert.equal(source[0].slug, "post-0", "source order must remain unchanged");
});

test("相关文章推荐按标签与分类权重排序并排除无关文章", () => {
	// 按发布日期倒序排列（最新文章在前）
	const timeline = [
		{
			slug: "newest",
			title: "最新文章",
			date: "2026-03-05",
			tags: ["React", "TanStack"],
			categories: ["Frontend"],
			author: "Hayden",
			wordCount: 900,
			readingTimeMinutes: 3,
		},
		{
			slug: "middle",
			title: "中间文章",
			date: "2026-03-04",
			tags: ["React"],
			categories: ["Frontend"],
			author: "Hayden",
			wordCount: 600,
			readingTimeMinutes: 2,
		},
		{
			slug: "older-same-cat",
			title: "同分类旧文章",
			date: "2026-03-03",
			tags: ["CSS"],
			categories: ["Frontend"],
			author: "Hayden",
			wordCount: 400,
			readingTimeMinutes: 2,
		},
		{
			slug: "oldest-unrelated",
			title: "无关文章",
			date: "2026-03-01",
			tags: ["Travel"],
			categories: ["Life"],
			author: "Hayden",
			wordCount: 300,
			readingTimeMinutes: 1,
		},
	];

	// 相关文章按权重排序：middle(tag+cat=3) > older-same-cat(cat=1)，排除自身与无关文章
	const newestRelated = getRelatedPosts(timeline, "newest");
	assert.deepEqual(
		newestRelated.map((p) => p.slug),
		["middle", "older-same-cat"],
	);

	// 无共同标签与分类时返回空数组
	assert.equal(getRelatedPosts(timeline, "oldest-unrelated").length, 0);
	// 不存在的 slug 返回空数组
	assert.equal(getRelatedPosts(timeline, "non-existent").length, 0);
});

test("归档页面按年份倒序分组并保留组内时间顺序", () => {
	const archiveSource = [
		{
			slug: "p-2026-03",
			title: "2026 年 3 月文章",
			date: "2026-03-10",
			tags: ["Tech"],
			categories: ["AI"],
			author: "Hayden",
			wordCount: 800,
			readingTimeMinutes: 3,
		},
		{
			slug: "p-2026-01",
			title: "2026 年 1 月文章",
			date: "2026-01-05",
			tags: ["Tech"],
			categories: ["AI"],
			author: "Hayden",
			wordCount: 600,
			readingTimeMinutes: 2,
		},
		{
			slug: "p-2025-12",
			title: "2025 年终总结",
			date: "2025-12-30",
			tags: ["Summary"],
			categories: ["Life"],
			author: "Hayden",
			wordCount: 1500,
			readingTimeMinutes: 5,
		},
	];

	const groups = groupPostsByYear(archiveSource);
	assert.deepEqual(
		groups.map((g) => g.year),
		["2026", "2025"],
	);
	assert.deepEqual(
		groups[0].posts.map((p) => p.slug),
		["p-2026-03", "p-2026-01"],
	);
	assert.deepEqual(
		groups[1].posts.map((p) => p.slug),
		["p-2025-12"],
	);
});
