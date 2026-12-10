import shiki from "@shikijs/markdown-it";
import GithubSlugger from "github-slugger";
import MarkdownIt, { type Token } from "markdown-it";

export type TocItem = {
	title: string;
	url: string;
	depth: number;
};

// One highlighter per build; content compilation is never imported by the app.
const renderer = (async () => {
	const md = new MarkdownIt({ html: true, linkify: true });
	md.use(
		await shiki({
			themes: { light: "github-light", dark: "github-dark" },
		}),
	);
	const highlight = md.options.highlight;
	md.options.highlight = (code, language, attributes) => {
		try {
			return highlight?.(code, language, attributes) ?? "";
		} catch {
			// An unsupported language still renders as an escaped code block.
			return "";
		}
	};
	return md;
})();

function tokenText(token: Token): string {
	if (token.type === "html_inline" || token.type === "html_block") {
		return token.content.replace(/<[^>]*>/g, " ");
	}
	if (token.children) return token.children.map(tokenText).join("");
	return ["text", "code_inline", "code_block", "fence"].includes(token.type)
		? token.content
		: token.type === "softbreak" || token.type === "hardbreak"
			? " "
			: "";
}

// 匹配中日韩统一表意文字（CJK 字符），用于区分中文字符与英文单词的统计口径
const CJK_CHAR_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g;

// 预计阅读速度基准：中文约 300 字/分钟，英文约 200 词/分钟
const CJK_CHARS_PER_MINUTE = 300;
const LATIN_WORDS_PER_MINUTE = 200;

/**
 * 统计纯文本的字数并估算预计阅读时间（分钟）。
 * - 中文（CJK）按单字计数；
 * - 非中文部分移除 CJK 字符及常见标点后，按空白分词统计英文/数字单词数；
 * - 预计阅读时间最少为 1 分钟，向上取整。
 */
export function countWordsAndReadingTime(plainText: string): {
	wordCount: number;
	readingTimeMinutes: number;
} {
	// 1. 统计 CJK 字符数量
	const cjkMatches = plainText.match(CJK_CHAR_REGEX);
	const cjkCount = cjkMatches ? cjkMatches.length : 0;

	// 2. 移除 CJK 字符后，提取英文与数字单词（避免标点符号被误算为单词）
	const nonCjkText = plainText.replace(CJK_CHAR_REGEX, " ");
	const latinMatches = nonCjkText.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
	const latinWordCount = latinMatches ? latinMatches.length : 0;

	// 3. 汇总总字数并按中英文各自阅读速度计算预计阅读分钟数
	const wordCount = cjkCount + latinWordCount;
	const estimatedMinutes =
		cjkCount / CJK_CHARS_PER_MINUTE + latinWordCount / LATIN_WORDS_PER_MINUTE;
	const readingTimeMinutes = Math.max(1, Math.ceil(estimatedMinutes));

	return { wordCount, readingTimeMinutes };
}

export async function compileMarkdown(content: string) {
	const md = await renderer;
	const tokens = md.parse(content, {});
	const slugger = new GithubSlugger();
	const toc: TocItem[] = [];
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index];
		if (token.type !== "heading_open") continue;
		const title = tokenText(tokens[index + 1]);
		const id = slugger.slug(title);
		token.attrSet("id", id);
		toc.push({ title, url: `#${id}`, depth: Number(token.tag.slice(1)) });
	}
	const plainText = tokens.map(tokenText).join(" ").replace(/\s+/g, " ").trim();
	// 在构建阶段预计算字数与阅读时间，避免客户端运行时重复解析正文
	const { wordCount, readingTimeMinutes } = countWordsAndReadingTime(plainText);
	return {
		html: md.renderer.render(tokens, md.options, {}),
		toc,
		plainText,
		wordCount,
		readingTimeMinutes,
	};
}
