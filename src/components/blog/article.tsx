import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { absoluteSiteUrl } from "@/lib/seo";
import {
	formatDate,
	type PostDetail,
	type PostSummary,
	type TocItem,
} from "@/modules/post/types";
import { m } from "@/paraglide/messages.js";
import { ImageLightbox } from "./image-lightbox";
import { ReadingProgress } from "./reading-progress";
import { ShareMenu } from "./share-menu";
import { WalineComments } from "./waline-comments";

function TableOfContents({ toc }: { toc: TocItem[] }) {
	const [active, setActive] = useState("");
	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries)
					if (entry.isIntersecting) setActive(`#${entry.target.id}`);
			},
			{ rootMargin: "0px 0px -70% 0px" },
		);
		for (const item of toc) {
			const element = document.getElementById(item.url.slice(1));
			if (element) observer.observe(element);
		}
		return () => observer.disconnect();
	}, [toc]);
	return (
		<nav
			aria-label={m["blog.article.toc_title"]()}
			className="sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto text-sm"
		>
			<h2 className="mb-4 font-semibold">{m["blog.article.toc_title"]()}</h2>
			<ul className="space-y-2">
				{toc.map((item) => (
					<li
						key={item.url}
						style={{ paddingLeft: `${Math.max(0, item.depth - 2) * 12}px` }}
					>
						<a
							href={item.url}
							aria-current={active === item.url ? "location" : undefined}
							className={
								active === item.url
									? "font-medium text-foreground"
									: "text-muted-foreground hover:text-foreground"
							}
						>
							{item.title}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}

/**
 * 文末“相关文章推荐”区块。
 * 展示与当前文章具有共同标签或分类的文章卡片（最多 3 篇）。
 */
function RelatedPostsSection({ posts }: { posts: PostSummary[] }) {
	if (posts.length === 0) return null;

	return (
		<section
			aria-labelledby="related-posts-heading"
			className="mb-12 border-t border-border pt-8"
		>
			<h2
				id="related-posts-heading"
				className="mb-5 font-serif text-xl font-medium tracking-tight text-primary"
			>
				{m["blog.article.related_posts"]()}
			</h2>
			<div className="grid gap-4 sm:grid-cols-3">
				{posts.map((item) => (
					<Link
						key={item.slug}
						to="/posts/$slug"
						params={{ slug: item.slug }}
						className="soft-surface group flex flex-col justify-between gap-3 rounded-2xl p-4 transition-shadow hover:shadow-md dark:hover:shadow-none"
					>
						<h3 className="line-clamp-2 text-sm font-semibold leading-snug text-primary group-hover:underline">
							{item.title}
						</h3>
						<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
							<time dateTime={item.date}>{formatDate(item.date)}</time>
							<span aria-hidden="true">·</span>
							<span>
								{m["blog.article.reading_time"]({
									minutes: item.readingTimeMinutes,
								})}
							</span>
						</div>
					</Link>
				))}
			</div>
		</section>
	);
}

export function Article({ post }: { post: PostDetail }) {
	const body = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const root = body.current;
		if (!root || !post.html) return;
		const buttons: HTMLButtonElement[] = [];
		const timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();
		// 统一从 Paraglide 读取代码块复制按钮的多语言文案
		const copyLabel = m["blog.article.copy_code"]();
		const copiedLabel = m["blog.article.copied_code"]();
		const copyFailedLabel = m["blog.article.copy_failed"]();
		for (const pre of root.querySelectorAll("pre")) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "code-copy";
			button.textContent = copyLabel;
			button.setAttribute("aria-label", copyLabel);
			button.onclick = async () => {
				clearTimeout(timers.get(button));
				try {
					await navigator.clipboard.writeText(
						pre.querySelector("code")?.textContent ?? "",
					);
					button.textContent = copiedLabel;
					button.setAttribute("aria-label", copiedLabel);
				} catch {
					button.textContent = copyFailedLabel;
				}
				timers.set(
					button,
					setTimeout(() => {
						button.textContent = copyLabel;
						button.setAttribute("aria-label", copyLabel);
					}, 2000),
				);
			};
			pre.appendChild(button);
			buttons.push(button);
		}
		return () => {
			for (const timer of timers.values()) clearTimeout(timer);
			for (const button of buttons) button.remove();
		};
	}, [post.html]);
	const url = absoluteSiteUrl(`/posts/${post.slug}`);
	return (
		<>
			{/* 固定在视口顶部的阅读进度条，随正文滚动实时推进 */}
			<ReadingProgress targetRef={body} />
			<div className="page-container py-10" data-post-page>
				<div className="mb-10">
					<div className="mb-6 flex flex-wrap items-center justify-between gap-4">
						<Link
							to="/"
							className="inline-flex items-center gap-2 text-sm text-muted-foreground"
						>
							<ArrowLeft className="size-4" />
							{m["blog.article.back"]()}
						</Link>
						{/* 文章元信息分行排版：第一行为日期与作者，第二行为字数与预计阅读时间，若有更新日期则置于第三行 */}
						<div className="space-y-1 text-right text-xs text-muted-foreground">
							<p>
								<time dateTime={post.date}>{formatDate(post.date)}</time> ·{" "}
								{post.author}
							</p>
							<p>
								{m["blog.article.word_count"]({
									count: post.wordCount.toLocaleString(),
								})}{" "}
								·{" "}
								{m["blog.article.reading_time"]({
									minutes: post.readingTimeMinutes,
								})}
							</p>
							{post.updated && (
								<p>
									{m["common.pages.last_updated"]()} ·{" "}
									<time dateTime={post.updated}>
										{formatDate(post.updated)}
									</time>
								</p>
							)}
						</div>
					</div>
					{/* Keep Share at the content edge, below the fixed theme control on desktop. */}
					<div className="mb-4 flex items-end justify-between gap-3 md:min-h-12">
						{/* 可点击标签列表：点击后跳转到首页并按当前标签筛选文章 */}
						<div className="flex min-w-0 flex-wrap items-center gap-2">
							{post.tags.map((tag) => (
								<Link
									key={tag}
									to="/"
									search={{ category: tag }}
									aria-label={m["blog.article.filter_by_tag"]({ tag })}
									className="interactive rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
								>
									#{tag}
								</Link>
							))}
						</div>
						<ShareMenu
							canonicalUrl={url}
							shareText={post.title}
							className="relative ml-auto z-20 shrink-0"
						/>
					</div>
					<h1 className="mb-6 break-words font-serif text-4xl font-medium leading-tight tracking-tight text-primary sm:text-5xl">
						{post.title}
					</h1>
					{post.image && (
						<img
							src={post.image}
							alt={post.title}
							width="1200"
							height="630"
							fetchPriority="high"
							className="aspect-video w-full rounded-2xl object-cover md:aspect-[21/9]"
						/>
					)}
				</div>
				{post.toc.length > 0 && (
					<details className="mb-8 rounded-xl border border-border p-4 lg:hidden">
						<summary className="cursor-pointer text-sm">
							{m["blog.article.toc_title"]()}
						</summary>
						<ul className="mt-4 space-y-2 text-sm">
							{post.toc.map((item) => (
								<li key={item.url}>
									<a href={item.url}>{item.title}</a>
								</li>
							))}
						</ul>
					</details>
				)}
				<div className="grid min-w-0 grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
					<div className="min-w-0">
						<article
							ref={body}
							className="prose prose-neutral mb-12 max-w-none dark:prose-invert"
							// biome-ignore lint/security/noDangerouslySetInnerHtml: HTML is compiled from trusted repository Markdown.
							dangerouslySetInnerHTML={{ __html: post.html }}
						/>
						{/* 正文图片灯箱：支持点击文章内图片全屏放大预览 */}
						<ImageLightbox containerRef={body} html={post.html} />
						{/* 基于共同标签与分类的相关文章推荐 */}
						<RelatedPostsSection posts={post.relatedPosts} />
						<WalineComments path={`/posts/${post.slug}`} />
					</div>
					<aside className="hidden lg:block lg:pl-4">
						<TableOfContents toc={post.toc} />
					</aside>
				</div>
			</div>
		</>
	);
}
