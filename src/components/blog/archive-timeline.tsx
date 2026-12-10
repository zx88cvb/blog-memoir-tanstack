import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ArchiveData } from "@/modules/post/types";
import { m } from "@/paraglide/messages.js";

/** 从 YYYY-MM-DD 格式日期中截取 MM-DD，用于时间轴行内展示 */
function formatMonthDay(date: string) {
	return date.slice(5, 10);
}

/**
 * 文章归档时间轴视图组件。
 * 采用编辑排版风格的“左年份 + 右时间轴”双栏布局，支持通过顶部分段标签按年份快速筛选，
 * 避免多层嵌套卡片边框，让读者能够以极低视觉噪音高效浏览全站历史文章。
 */
export function ArchiveTimeline({ data }: { data: ArchiveData }) {
	// 当前选中的年份筛选条件，"all" 表示展示全部年份
	const [selectedYear, setSelectedYear] = useState<string>("all");

	const visibleGroups =
		selectedYear === "all"
			? data.groups
			: data.groups.filter((group) => group.year === selectedYear);

	return (
		<div className="page-container max-w-4xl py-12">
			{/* 页头直接以主标题开篇，避免多余眉标或装饰徽章 */}
			<header className="mb-8 space-y-3">
				<h1 className="font-serif text-4xl font-medium tracking-tight text-primary sm:text-5xl">
					{m["blog.archives.title"]()}
				</h1>
				<p className="max-w-[65ch] text-base leading-relaxed text-muted-foreground">
					{m["blog.archives.subtitle"]({ count: data.totalPosts })}
				</p>
			</header>

			{/* 年份筛选标签栏：仅在存在多个年份时展示，使用连贯下划线标签样式 */}
			{data.groups.length > 1 && (
				<div
					role="tablist"
					aria-label={m["blog.archives.year_filter_label"]()}
					className="mb-10 flex items-center gap-6 overflow-x-auto border-b border-border text-sm"
				>
					<button
						type="button"
						role="tab"
						aria-selected={selectedYear === "all"}
						onClick={() => setSelectedYear("all")}
						className={cn(
							"relative -mb-px whitespace-nowrap border-b-2 pb-3 font-medium transition-colors duration-200",
							selectedYear === "all"
								? "border-primary text-primary"
								: "border-transparent text-muted-foreground hover:text-foreground",
						)}
					>
						{m["blog.archives.all_years"]()}
					</button>
					{data.groups.map((group) => {
						const active = selectedYear === group.year;
						return (
							<button
								key={group.year}
								type="button"
								role="tab"
								aria-selected={active}
								onClick={() => setSelectedYear(group.year)}
								className={cn(
									"relative -mb-px whitespace-nowrap border-b-2 pb-3 font-medium tabular-nums transition-colors duration-200",
									active
										? "border-primary text-primary"
										: "border-transparent text-muted-foreground hover:text-foreground",
								)}
							>
								{group.year}
								<span className="ml-1.5 font-normal text-muted-foreground">
									({group.posts.length})
								</span>
							</button>
						);
					})}
				</div>
			)}

			{visibleGroups.length === 0 ? (
				<p className="py-12 text-base text-muted-foreground">
					{m["blog.archives.empty"]()}
				</p>
			) : (
				<div className="space-y-12">
					{visibleGroups.map((group) => (
						<section
							key={group.year}
							aria-labelledby={`archive-year-${group.year}`}
							className="grid grid-cols-1 gap-4 md:grid-cols-[120px_minmax(0,1fr)] md:gap-8"
						>
							{/* 左侧年份锚点列：桌面端吸顶跟随，方便长列表定位 */}
							<div className="flex items-baseline gap-2.5 md:sticky md:top-24 md:block md:self-start">
								<h2
									id={`archive-year-${group.year}`}
									className="font-serif text-2xl font-medium tracking-tight text-primary tabular-nums"
								>
									{group.year}
								</h2>
								<p className="text-sm text-muted-foreground tabular-nums md:mt-1">
									{m["blog.archives.year_count"]({ count: group.posts.length })}
								</p>
							</div>

							{/* 右侧时间轴文章列表：使用细竖线与行间分割线保持轻量通透 */}
							<ol className="relative border-l border-border pl-6">
								{group.posts.map((post) => {
									// 优先展示首个分类，其次回退到首个标签作为纯文本元信息
									const primaryLabel = post.categories[0] ?? post.tags[0];
									return (
										<li
											key={post.slug}
											className="group relative border-b border-border/60 last:border-b-0"
										>
											{/* 时间轴节点圆点：悬停行时高亮为主色 */}
											<span
												aria-hidden="true"
												className="absolute -left-[29px] top-6 size-2 rounded-full border border-border bg-background transition-colors duration-200 group-hover:border-primary group-hover:bg-primary"
											/>
											<Link
												to="/posts/$slug"
												params={{ slug: post.slug }}
												className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
											>
												<div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
													<time
														dateTime={post.date}
														className="shrink-0 text-sm text-muted-foreground tabular-nums"
													>
														{formatMonthDay(post.date)}
													</time>
													{/* 使用 h3 与页面 h1、年份 h2 构成标准文档大纲，提升 SEO 与无障碍语义 */}
													<h3 className="text-base font-medium leading-snug text-primary group-hover:underline">
														{post.title}
													</h3>
												</div>

												{/* 右侧纯文本元信息（分类/标签 + 阅读时间 + 箭头） */}
												<div className="flex shrink-0 items-center gap-3 text-sm text-muted-foreground">
													{primaryLabel && (
														<span className="max-w-28 truncate">
															{primaryLabel}
														</span>
													)}
													{primaryLabel && <span aria-hidden="true">·</span>}
													<span className="whitespace-nowrap tabular-nums">
														{m["blog.article.reading_time"]({
															minutes: post.readingTimeMinutes,
														})}
													</span>
													<ArrowRight
														aria-hidden="true"
														className="hidden size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-primary sm:inline-block"
													/>
												</div>
											</Link>
										</li>
									);
								})}
							</ol>
						</section>
					))}
				</div>
			)}
		</div>
	);
}
