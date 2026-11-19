import Markdown, { type Components } from "react-markdown";
import type { FinalArticle } from "@/lib/runs";
import { ArticleActions } from "./article-actions";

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
    <article className="space-y-6">
      {article.unresolvedClaims.length > 0 && (
        <div
          role="note"
          className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
        >
          <p className="font-medium">
            The fact-checker could not confirm these claims. Check them before
            publishing:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {article.unresolvedClaims.map((claim, index) => (
              <li key={index}>{claim}</li>
            ))}
          </ul>
          <a href="#claims" className="mt-2 inline-block underline">
            See the evidence in the fact-check table
          </a>
        </div>
      )}

      <header className="space-y-2">
        <h2 className="text-2xl font-semibold">{article.title}</h2>
        <p className="text-sm text-zinc-500">{article.metaDescription}</p>
        <ArticleActions title={article.title} markdown={toMarkdown(article)} />
      </header>

      {/* skipHtml: raw HTML in the text is dropped, never rendered (no XSS).
          The default urlTransform also blocks javascript: and similar links. */}
      <div className="article-body">
        <Markdown skipHtml components={components}>
          {linkMarkers(article.markdown, sourceIds)}
        </Markdown>
      </div>

      {article.sources.length > 0 && (
        <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <h3 className="mb-2 text-sm font-semibold">Sources</h3>
          <ol className="space-y-1 text-sm">
            {article.sources.map((source) => (
              <li key={source.id} id={`source-${source.id}`}>
                <span className="text-zinc-500">[{source.id}]</span>{" "}
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline"
                >
                  {source.title}
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
