import { createFileRoute } from "@tanstack/react-router";
import { ArchiveTimeline } from "@/components/blog/archive-timeline";
import { absoluteSiteUrl, pageHead, shareImage } from "@/lib/seo";
import { loadArchives } from "@/modules/post/functions";
import { m } from "@/paraglide/messages.js";

/**
 * 文章归档时间轴路由（/archives）。
 * 通过服务端函数加载全站按年份分组的文章摘要，并生成对应的 CollectionPage SEO 结构化数据。
 */
export const Route = createFileRoute("/(marketing)/archives/")({
	loader: () => loadArchives(),
	head: ({ loaderData }) =>
		pageHead({
			path: "/archives",
			title: m["seo.archives.title"](),
			description: m["seo.archives.description"](),
			image: shareImage(),
			keywords: ["archives", "文章归档", "时间轴", "blog"],
			jsonLd: {
				"@type": "CollectionPage",
				name: m["seo.archives.title"](),
				url: absoluteSiteUrl("/archives"),
				description: m["seo.archives.description"](),
				numberOfItems: loaderData?.totalPosts ?? 0,
			},
		}),
	component: ArchivesPage,
});

function ArchivesPage() {
	return <ArchiveTimeline data={Route.useLoaderData()} />;
}
