export interface TocItem {
	title: string;
	url: string;
	depth: number;
}

export interface PostSummary {
	slug: string;
	title: string;
	date: string;
	updated?: string;
	description?: string;
	excerpt?: string;
	tags: string[];
	categories: string[];
	author: string;
	image?: string;
	/** 文章正文字数（中文字数 + 英文词数） */
	wordCount: number;
	/** 预计阅读时间（单位：分钟，最少 1 分钟） */
	readingTimeMinutes: number;
}

export interface PostDetail extends PostSummary {
	html: string;
	toc: TocItem[];
	/** 基于共同标签与分类权重计算的相关文章推荐列表 */
	relatedPosts: PostSummary[];
}

export interface BlogSearch {
	category?: string;
	q?: string;
	page?: number | string;
}

export function parseBlogSearch(search: Record<string, unknown>): BlogSearch {
	const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
	const category = first(search.category);
	const q = first(search.q);
	const page = first(search.page);
	return {
		category: typeof category === "string" ? category : undefined,
		q: typeof q === "string" ? q : undefined,
		page:
			typeof page === "string" || typeof page === "number" ? page : undefined,
	};
}

export function formatDate(value: string) {
	return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", {
		year: "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
}

export interface PostListData {
	posts: PostSummary[];
	categories: { name: string; slug: string }[];
	page: number;
	totalPages: number;
	totalPosts: number;
}

/** 归档页面按年份分组的数据结构 */
export interface ArchiveYearGroup {
	/** 四位年份字符串，例如 "2026" */
	year: string;
	/** 该年份下按发布日期倒序排列的文章摘要列表 */
	posts: PostSummary[];
}

/** 归档页面服务端加载返回的完整数据 */
export interface ArchiveData {
	/** 按年份倒序排列的文章分组列表 */
	groups: ArchiveYearGroup[];
	/** 全站已发布文章总数 */
	totalPosts: number;
}
