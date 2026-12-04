import Markdown, { type Components } from "react-markdown";
import type { FinalArticle } from "@/lib/runs";
import { ArticleActions } from "./article-actions";
import { AlertIcon } from "./icons";
import { cardClass } from "./ui";

// Turns [S1] markers into links to the source list below the article.
// Unknown ids stay as plain text.
function linkMarkers(markdown: string, sourceIds: Set<string>): string {
  return markdown.replace(/\[(S\d+)\]/g, (marker, id: string) =>
    sourceIds.has(id) ? `[\\[${id}\\]](#source-${id})` : marker,
  );
}

// External links open in a new tab and pass no referrer or ranking credit.
const components: Components = {
  a: ({ href, children }) =>
    href?.startsWith("#") ? (
      <a href={href}>{children}</a>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    ),
};

// Full article as Markdown, with a numbered source list (for copy/download).
export function toMarkdown(article: FinalArticle): string {
  const sources = article.sources
    .map((source) => `- [${source.id}] ${source.title}: ${source.url}`)
    .join("\n");
  return `# ${article.title}\n\n${article.markdown}\n${sources ? `\n## Sources\n\n${sources}\n` : ""}`;
}

export function ArticleView({ article }: { article: FinalArticle }) {
  const sourceIds = new Set(article.sources.map((source) => source.id));

  return (
    <section
      id="article"
      aria-labelledby="article-title"
      className="scroll-mt-6 space-y-4"
    >
      {article.unresolvedClaims.length > 0 && (
        <div
          role="note"
          className="flex gap-3 rounded-xl border border-amber-400/25 bg-amber-400/5 p-4 text-sm text-amber-100"
        >
          <AlertIcon className="size-5 shrink-0 text-amber-300" />
          <div className="min-w-0">
            <p className="font-medium text-amber-200">
              The fact-checker could not confirm these claims. Check them before
              publishing:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {article.unresolvedClaims.map((claim, index) => (
                <li key={index}>{claim}</li>
              ))}
            </ul>
            <a
              href="#claims"
              className="mt-2 inline-block text-amber-300 underline underline-offset-2"
            >
              See the evidence in the fact-check table
            </a>
          </div>
        </div>
      )}

      <article className={cardClass}>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5 md:p-6">
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-medium tracking-wider text-accent-bright uppercase">
              Article
            </p>
            <h2
              id="article-title"
              className="text-xl font-semibold tracking-tight text-balance"
            >
              {article.title}
            </h2>
            <p className="text-sm text-pretty text-muted">
              {article.metaDescription}
            </p>
          </div>
          <ArticleActions title={article.title} markdown={toMarkdown(article)} />
        </header>

        {/* skipHtml: raw HTML in the text is dropped, never rendered (no XSS).
            The default urlTransform also blocks javascript: and similar links.
            72ch keeps lines short enough to read comfortably. */}
        <div className="article-body max-w-[72ch] p-5 md:p-6">
          <Markdown skipHtml components={components}>
            {linkMarkers(article.markdown, sourceIds)}
          </Markdown>
        </div>

        {article.sources.length > 0 && (
          <footer className="border-t border-line p-5 md:p-6">
            <h3 className="mb-3 text-sm font-semibold">Sources</h3>
            <ol className="space-y-1.5 text-sm">
              {article.sources.map((source) => (
                <li
                  key={source.id}
                  id={`source-${source.id}`}
                  className="scroll-mt-6 break-words"
                >
                  <span className="text-muted tabular-nums">[{source.id}]</span>{" "}
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-accent-bright underline-offset-2 hover:underline"
                  >
                    {source.title}
                  </a>
                </li>
              ))}
            </ol>
          </footer>
        )}
      </article>
    </section>
  );
}
