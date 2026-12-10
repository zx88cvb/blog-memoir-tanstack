import { type RefObject, useEffect, useState } from "react";
import { m } from "@/paraglide/messages.js";

/**
 * 顶部阅读进度条组件。
 * 根据文章正文容器（targetRef）在当前视口中的滚动位置，实时计算阅读进度（0 ~ 100），
 * 并以固定在页面最顶部的细线形式展示。
 */
export function ReadingProgress({
	targetRef,
}: {
	targetRef: RefObject<HTMLElement | null>;
}) {
	// 当前阅读进度百分比，范围 0 ~ 100
	const [progress, setProgress] = useState(0);

	useEffect(() => {
		let frameId = 0;

		/** 计算正文容器的阅读进度并更新状态 */
		const updateProgress = () => {
			frameId = 0;
			const target = targetRef.current;
			if (!target) {
				setProgress(0);
				return;
			}

			const rect = target.getBoundingClientRect();
			const viewportHeight = window.innerHeight;
			// 正文顶部相对于文档顶部的绝对偏移量
			const articleTop = rect.top + window.scrollY;
			// 需要滚动的总距离：正文高度减去一屏可视高度，保证阅读到正文末尾时正好达到 100%
			const scrollableDistance = Math.max(rect.height - viewportHeight, 0);

			if (scrollableDistance <= 0) {
				// 当文章内容不足一屏时，只要进入正文区域即视为 100%
				setProgress(window.scrollY >= articleTop ? 100 : 0);
				return;
			}

			const scrolled = window.scrollY - articleTop;
			const ratio = Math.min(Math.max(scrolled / scrollableDistance, 0), 1);
			setProgress(Math.round(ratio * 100));
		};

		/** 使用 requestAnimationFrame 合并高频滚动事件，避免不必要的重排与重绘 */
		const scheduleUpdate = () => {
			if (frameId !== 0) return;
			frameId = window.requestAnimationFrame(updateProgress);
		};

		// 组件挂载后立即计算一次初始进度（兼容刷新后浏览器记住滚动位置的场景）
		updateProgress();
		window.addEventListener("scroll", scheduleUpdate, { passive: true });
		window.addEventListener("resize", scheduleUpdate, { passive: true });

		return () => {
			if (frameId !== 0) window.cancelAnimationFrame(frameId);
			window.removeEventListener("scroll", scheduleUpdate);
			window.removeEventListener("resize", scheduleUpdate);
		};
	}, [targetRef]);

	return (
		<div
			role="progressbar"
			aria-label={m["blog.article.reading_progress"]()}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={progress}
			className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-transparent"
		>
			<div
				className="h-full bg-primary transition-[width] duration-75 motion-reduce:transition-none"
				style={{ width: `${progress}%` }}
			/>
		</div>
	);
}
