import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { allCategories, allPosts } from "content-collections";
import { z } from "zod";
import {
	type ArchiveData,
	type ArchiveYearGroup,
	type BlogSearch,
	type PostDetail,
	type PostListData,
	type PostSummary,
	parseBlogSearch,
} from "./types.ts";

// Only this callback reads generated content; Start removes it and its imports from the browser.
const getCollections = createServerOnlyFn(() => ({ allCategories, allPosts }));

type SearchablePost = PostSummary & { published: boolean; plainText: string };

const normalizeCategory = (value: string) =>
	value.trim().toLowerCase().replace(/\s+/g, "-");

/** Shared by server-side listing and search; never send the source text to clients. */
export function filterPosts<T extends SearchablePost>(
	posts: readonly T[],
	search: Pick<BlogSearch, "q" | "category"> = {},
) {
	const query = search.q?.trim().toLowerCase();
	const category = search.category && normalizeCategory(search.category);
	return posts
		.filter((post) => {
			if (!post.published) return false;
			const labels = [...post.categories, ...post.tags];
			if (
				category &&
				!labels.some((label) => normalizeCategory(label) === category)
			)
				return false;
			return (
				!query ||
				[post.title, post.excerpt, post.description, ...labels, post.plainText]
					.filter(Boolean)
					.join(" ")
					.toLowerCase()
					.includes(query)
			);
		})
		.sort((a, b) => b.date.localeCompare(a.date));
}

export function getAllPosts() {
	return findPosts();
}

export function findPosts(search: Pick<BlogSearch, "q" | "category"> = {}) {
	return filterPosts(getCollections().allPosts, search);
}

// 相关文章推荐的最大展示数量
const MAX_RELATED_POSTS = 3;

/**
 * 将文章完整记录裁剪为前端列表/卡片所需的摘要对象，
 * 避免将正文 HTML 或纯文本泄露到列表接口中。
 */
function summarize(post: PostSummary): PostSummary {
	const {
		slug,
		title,
		date,
		updated,
		description,
		excerpt,
		tags,
		categories,
		author,
		image,
		wordCount,
		readingTimeMinutes,
	} = post;
	return {
		slug,
		title,
		date,
		updated,
		description,
		excerpt,
		tags,
		categories,
		author,
		image,
		wordCount,
		readingTimeMinutes,
	};
}

/**
 * 基于已按发布时间倒序排列的文章列表，计算当前文章的相关推荐文章。
 * - 共同标签权重为 2，共同分类权重为 1；
 * - 过滤掉完全不相关（得分为 0）的文章与当前文章自身；
 * - 按相关性得分降序排列，得分相同时按发布日期倒序排列，最多返回 limit 篇。
 */
export function getRelatedPosts<T extends PostSummary>(
	sortedPosts: readonly T[],
	slug: string,
	limit = MAX_RELATED_POSTS,
): PostSummary[] {
	const currentPost = sortedPosts.find((entry) => entry.slug === slug);
	if (!currentPost) return [];

	// 将当前文章的标签和分类统一做归一化处理，便于大小写和空格无关的精准匹配
	const currentTags = new Set(currentPost.tags.map(normalizeCategory));
	const currentCategories = new Set(
		currentPost.categories.map(normalizeCategory),
	);

	return sortedPosts
		.filter((candidate) => candidate.slug !== slug)
		.map((candidate) => {
			// 计算标签重合数（权重 2）与分类重合数（权重 1）
			const sharedTags = candidate.tags.filter((tag) =>
				currentTags.has(normalizeCategory(tag)),
			).length;
			const sharedCategories = candidate.categories.filter((category) =>
				currentCategories.has(normalizeCategory(category)),
			).length;
			return {
				post: candidate,
				score: sharedTags * 2 + sharedCategories,
			};
		})
		.filter((item) => item.score > 0)
		.sort((a, b) => {
			// 优先按相关性得分降序；得分相同时按发布日期降序
			if (b.score !== a.score) return b.score - a.score;
			return b.post.date.localeCompare(a.post.date);
		})
		.slice(0, limit)
		.map((item) => summarize(item.post));
}

export function getPostBySlug(slug: string): PostDetail | null {
	const posts = getAllPosts();
	const post = posts.find((entry) => entry.slug === slug);
	if (!post) return null;
	const relatedPosts = getRelatedPosts(posts, slug);
	return {
		...summarize(post),
		html: post.html,
		toc: post.toc,
		relatedPosts,
	};
}

export function getPostList(search: BlogSearch): PostListData {
	const filtered = findPosts(search);
	const totalPages = Math.max(1, Math.ceil(filtered.length / 9));
	const parsedPage = Number.parseInt(String(search.page ?? 1), 10);
	const page = Math.min(
		Math.max(Number.isFinite(parsedPage) ? parsedPage : 1, 1),
		totalPages,
	);
	return {
		posts: filtered.slice((page - 1) * 9, page * 9).map(summarize),
		categories: getCollections()
			.allCategories.map(({ name, slug }) => ({ name, slug }))
			.sort((a, b) => a.name.localeCompare(b.name)),
		page,
		totalPages,
		totalPosts: filtered.length,
	};
}

/**
 * 将已按发布日期倒序排列的文章列表按年份分组，供归档时间轴页面使用。
 * 返回的年份数组与每个年份内的文章均保持时间倒序。
 */
export function groupPostsByYear<T extends PostSummary>(
	sortedPosts: readonly T[],
): ArchiveYearGroup[] {
	const buckets = new Map<string, PostSummary[]>();
	for (const post of sortedPosts) {
		// 日期格式由 schema 保证为 YYYY-MM-DD，前 4 位即为年份
		const year = post.date.slice(0, 4);
		const list = buckets.get(year);
		if (list) {
			list.push(summarize(post));
		} else {
			buckets.set(year, [summarize(post)]);
		}
	}
	return Array.from(buckets.entries())
		.sort(([yearA], [yearB]) => yearB.localeCompare(yearA))
		.map(([year, posts]) => ({ year, posts }));
}

/** 获取归档页面所需的全部已发布文章分组数据 */
export function getArchiveData(): ArchiveData {
	const posts = getAllPosts();
	return {
		groups: groupPostsByYear(posts),
		totalPosts: posts.length,
	};
}

export const loadPostList = createServerFn({ method: "GET" })
	.validator((input: Record<string, unknown>) => parseBlogSearch(input))
	.handler(({ data }) => getPostList(data));

export const loadPost = createServerFn({ method: "GET" })
	.validator(z.string())
	.handler(({ data }) => getPostBySlug(data));

/** 归档页服务端数据加载器 */
export const loadArchives = createServerFn({ method: "GET" }).handler(() =>
	getArchiveData(),
);
