import shiki from "@shikijs/markdown-it";
import GithubSlugger from "github-slugger";
import MarkdownIt, { type Token } from "markdown-it";

export type TocItem = {
	title: string;
	url: string;
	depth: number;
};

// 支持的 GitHub 风格提示块类型及其展示标题映射
const CALLOUT_TITLES: Record<string, string> = {
	note: "Note",
	tip: "Tip",
	important: "Important",
	warning: "Warning",
	caution: "Caution",
};

// 匹配提示块首行标记，例如 `[!NOTE]` 或 `[!TIP] 补充说明`
const CALLOUT_MARKER_REGEX =
	/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+(.*))?$/i;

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

	// 包装围栏代码块渲染规则：在 <pre> 标签上注入 data-language 属性，便于前端展示代码语言标识
	const defaultFence =
		md.renderer.rules.fence ??
		((tokens, idx, options, _env, self) =>
			self.renderToken(tokens, idx, options));
	md.renderer.rules.fence = (tokens, idx, options, env, self) => {
		const rendered = defaultFence(tokens, idx, options, env, self);
		const rawLang = tokens[idx].info.trim().split(/\s+/)[0] ?? "";
		// 仅保留安全的语言标识字符，防止特殊字符破坏 HTML 属性
		const safeLang = rawLang.replace(/[^A-Za-z0-9_+#.-]/g, "");
		if (!safeLang) return rendered;
		return rendered.replace(/^<pre\b/, `<pre data-language="${safeLang}"`);
	};

	return md;
})();

/**
 * 将符合 GitHub 风格的引用块（如 `> [!NOTE]`、`> [!WARNING]`）转换为语义化 Callout 提示块。
 * - 为 `blockquote_open` 注入 `markdown-callout` 类名与 `data-callout` 属性；
 * - 移除正文首行的 `[!TYPE]` 原始标记并插入独立的标题段落；
 * - 若首段仅包含标记本身，则移除空段落避免渲染多余空白。
 */
function transformCallouts(tokens: Token[]) {
	for (let index = 0; index < tokens.length; index++) {
		const openToken = tokens[index];
		if (openToken.type !== "blockquote_open") continue;

		const paraOpen = tokens[index + 1];
		const inlineToken = tokens[index + 2];
		const paraClose = tokens[index + 3];
		if (
			paraOpen?.type !== "paragraph_open" ||
			inlineToken?.type !== "inline" ||
			paraClose?.type !== "paragraph_close" ||
			!inlineToken.children?.length
		) {
			continue;
		}

		const firstChild = inlineToken.children[0];
		if (firstChild.type !== "text") continue;

		const match = firstChild.content.match(CALLOUT_MARKER_REGEX);
		if (!match) continue;

		const calloutType = match[1].toLowerCase();
		const restText = match[2] ?? "";
		const titleText = CALLOUT_TITLES[calloutType] ?? match[1];

		// 给外层 blockquote 附加语义类名与 data 属性
		openToken.attrJoin(
			"class",
			`markdown-callout markdown-callout-${calloutType}`,
		);
		openToken.attrSet("data-callout", calloutType);

		// 清理首行的 [!TYPE] 标记：若有同行文本则保留，否则移除标记节点及紧随的换行符
		if (restText) {
			firstChild.content = restText;
		} else {
			inlineToken.children.shift();
			if (inlineToken.children[0]?.type === "softbreak") {
				inlineToken.children.shift();
			}
		}

		// 构造提示块标题节点：<p class="markdown-callout-title">Note</p>
		const TokenCtor = openToken.constructor as new (
			type: string,
			tag: string,
			nesting: 1 | 0 | -1,
		) => Token;
		const titleOpen = new TokenCtor("paragraph_open", "p", 1);
		titleOpen.attrSet("class", "markdown-callout-title");
		const titleInline = new TokenCtor("inline", "", 0);
		const titleTextToken = new TokenCtor("text", "", 0);
		titleTextToken.content = titleText;
		titleInline.content = titleText;
		titleInline.children = [titleTextToken];
		const titleClose = new TokenCtor("paragraph_close", "p", -1);

		// 如果首段移除标记后已无任何内容，直接用标题节点替换该空段落；否则在首段前插入标题节点
		if (inlineToken.children.length === 0) {
			tokens.splice(index + 1, 3, titleOpen, titleInline, titleClose);
		} else {
			tokens.splice(index + 1, 0, titleOpen, titleInline, titleClose);
		}
	}
}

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
	// 先将 GitHub 风格提示块转换为语义化节点，再生成目录与纯文本统计
	transformCallouts(tokens);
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
