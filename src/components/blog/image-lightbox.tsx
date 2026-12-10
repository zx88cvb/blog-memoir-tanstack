import { X } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages.js";

/** 灯箱当前预览的图片数据 */
interface LightboxImage {
	src: string;
	alt: string;
	caption: string;
}

/**
 * Markdown 正文图片灯箱组件。
 * 通过事件委托监听文章正文容器（containerRef）中所有图片的点击事件，
 * 点击后使用原生 HTML `<dialog>` 模态层全屏放大预览图片，
 * 支持点击遮罩关闭、右上角按钮关闭与按 ESC 键关闭。
 */
export function ImageLightbox({
	containerRef,
	html,
}: {
	containerRef: RefObject<HTMLElement | null>;
	/** 文章编译后的 HTML，用于文章切换时重新标记可放大图片 */
	html: string;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const [activeImage, setActiveImage] = useState<LightboxImage | null>(null);

	// 1. 为正文内非链接包裹的图片添加可点击放大标记，并绑定点击事件委托
	useEffect(() => {
		const root = containerRef.current;
		if (!root || !html) return;

		const zoomHint = m["blog.article.zoom_image"]();
		const images = root.querySelectorAll("img");
		for (const img of images) {
			// 如果图片本身被 <a> 链接包裹，保留原链接跳转行为，不接管为灯箱
			if (img.closest("a")) continue;
			img.dataset.lightbox = "true";
			if (!img.title) img.title = zoomHint;
		}

		/** 正文容器点击委托：仅响应带有 data-lightbox 标记的图片 */
		const handleClick = (event: MouseEvent) => {
			const target = event.target;
			if (!(target instanceof HTMLImageElement)) return;
			if (target.dataset.lightbox !== "true") return;

			const src = target.currentSrc || target.src;
			if (!src) return;

			// 优先读取外层 <figure> 的 <figcaption> 作为图注，其次回退到 alt 文本
			const figcaption = target
				.closest("figure")
				?.querySelector("figcaption")
				?.textContent?.trim();
			const alt = target.alt?.trim() ?? "";

			setActiveImage({
				src,
				alt,
				caption: figcaption || alt,
			});
		};

		root.addEventListener("click", handleClick);
		return () => {
			root.removeEventListener("click", handleClick);
		};
	}, [containerRef, html]);

	// 2. 当 activeImage 变化时，同步打开或关闭原生 <dialog> 模态层
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;

		if (activeImage && !dialog.open) {
			dialog.showModal();
		} else if (!activeImage && dialog.open) {
			dialog.close();
		}
	}, [activeImage]);

	// 3. 监听 <dialog> 的原生 close 事件（如按 ESC 键）与点击遮罩关闭行为
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;

		const handleClose = () => setActiveImage(null);
		/** 点击 dialog 背景遮罩区域（即点击目标为 dialog 自身而非内部图片）时关闭灯箱 */
		const handleBackdropClick = (event: MouseEvent) => {
			if (event.target === dialog) {
				dialog.close();
			}
		};

		dialog.addEventListener("close", handleClose);
		dialog.addEventListener("click", handleBackdropClick);
		return () => {
			dialog.removeEventListener("close", handleClose);
			dialog.removeEventListener("click", handleBackdropClick);
		};
	}, []);

	return (
		<dialog
			ref={dialogRef}
			aria-label={activeImage?.caption || m["blog.article.zoom_image"]()}
			className="image-lightbox m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-4 sm:p-8"
		>
			{activeImage && (
				<div className="pointer-events-none flex size-full flex-col items-center justify-center gap-4">
					{/* 右上角关闭按钮 */}
					<button
						type="button"
						onClick={() => dialogRef.current?.close()}
						aria-label={m["blog.article.close_lightbox"]()}
						className="pointer-events-auto fixed right-4 top-4 inline-flex size-10 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 sm:right-6 sm:top-6"
					>
						<X className="size-5" aria-hidden="true" />
					</button>

					{/* 居中放大的图片主体 */}
					<img
						src={activeImage.src}
						alt={activeImage.alt}
						className="pointer-events-auto max-h-[82svh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
					/>

					{/* 可选图注说明 */}
					{activeImage.caption && (
						<p className="pointer-events-auto max-w-2xl rounded-full bg-black/60 px-4 py-1.5 text-center text-xs text-white/90">
							{activeImage.caption}
						</p>
					)}
				</div>
			)}
		</dialog>
	);
}
