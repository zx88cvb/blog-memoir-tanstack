import { envConfigs } from "@/config";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

// 将 Paraglide 语言标识映射为 Open Graph 标准的 og:locale 格式
const OG_LOCALE_MAP = {
	"zh-cn": "zh_CN",
	en: "en_US",
	ja: "ja_JP",
} as const;

export function siteOrigin() {
	return envConfigs.app_url.replace(/\/$/, "");
}

export function absoluteSiteUrl(path: string) {
	return new URL(path, `${siteOrigin()}/`).toString();
}

export function shareImage() {
	return "/og.png";
}

type JsonLd = Record<string, unknown>;
interface PageHeadOptions {
	path: string;
	title: string;
	description?: string;
	image?: string;
	keywords?: string[];
	socialTitle?: string;
	type?: "website" | "article" | "profile";
	publishedTime?: string;
	modifiedTime?: string;
	jsonLd?: JsonLd;
}

export function pageHead({
	path,
	title,
	description = m["seo.home.description"](),
	image = "/logo.png",
	keywords,
	socialTitle = title,
	type = "website",
	publishedTime,
	modifiedTime,
	jsonLd,
}: PageHeadOptions) {
	const url = absoluteSiteUrl(path);
	const imageUrl = absoluteSiteUrl(image);
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			...(keywords?.length
				? [{ name: "keywords", content: keywords.join(", ") }]
				: []),
			{ property: "og:type", content: type },
			{ property: "og:title", content: socialTitle },
			{ property: "og:description", content: description },
			{ property: "og:url", content: url },
			{ property: "og:site_name", content: m["seo.home.title"]() },
			// 根据当前语言动态输出 og:locale，与 <html lang> 保持一致
			{
				property: "og:locale",
				content: OG_LOCALE_MAP[getLocale()] ?? "zh_CN",
			},
			{ property: "og:image", content: imageUrl },
			...(publishedTime
				? [{ property: "article:published_time", content: publishedTime }]
				: []),
			{ name: "twitter:card", content: "summary_large_image" },
			...(modifiedTime
				? [{ property: "article:modified_time", content: modifiedTime }]
				: []),
			{ name: "twitter:title", content: socialTitle },
			{ name: "twitter:description", content: description },
			{ name: "twitter:image", content: imageUrl },
			{ name: "twitter:site", content: envConfigs.twitter_site },
		],
		links: [{ rel: "canonical", href: url }],
		scripts: jsonLd
			? [
					{
						type: "application/ld+json",
						children: JSON.stringify({
							"@context": "https://schema.org",
							...jsonLd,
						}).replace(/</g, "\\u003c"),
					},
				]
			: [],
	};
}
