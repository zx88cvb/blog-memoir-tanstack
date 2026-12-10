import { createServerFn } from "@tanstack/react-start";
import { getArchiveData, getPostBySlug, getPostList } from "./service";
import { parseBlogSearch } from "./types";

/**
 * 文章模块 RPC 传输层（TanStack Start Server Functions）。
 * - 路由组件（Client + Server 同构）仅从本文件导入数据加载函数；
 * - `.handler()` 内部转发至纯服务端 `service.ts`，编译时会自动从浏览器产物中剥离；
 * - 使用轻量原生入参校验，避免将 `zod` 等重型依赖打入客户端包体。
 */

/** 加载首页/博客分页文章列表与分类筛选结果 */
export const loadPostList = createServerFn({ method: "GET" })
	.validator((input: Record<string, unknown>) => parseBlogSearch(input))
	.handler(({ data }) => getPostList(data));

/** 按 slug 加载单篇文章详情与相关推荐 */
export const loadPost = createServerFn({ method: "GET" })
	.validator((input: unknown) => {
		if (typeof input !== "string" || input.trim().length === 0) {
			throw new Error("Invalid post slug");
		}
		return input;
	})
	.handler(({ data }) => getPostBySlug(data));

/** 加载全站按年份分组的归档时间轴数据 */
export const loadArchives = createServerFn({ method: "GET" }).handler(() =>
	getArchiveData(),
);
