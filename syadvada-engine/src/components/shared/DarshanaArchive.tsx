"use client";

import { useMemo, useState } from "react";

import {
  ARCHIVE_TERMS,
  getRelatedTerms,
  SCHOOL_SOURCES,
  SCHOOL_TAGS,
  TOOL_TAGS,
  type DarshanaSchool,
  type ToolTag,
} from "@/lib/archive/terms";
import { DiacriticsNote } from "./DiacriticsNote";

export function DarshanaArchive() {
  const [query, setQuery] = useState("");
  const [toolFilter, setToolFilter] = useState<ToolTag | "all">("all");
  const [schoolFilter, setSchoolFilter] = useState<DarshanaSchool | "all">(
    "all",
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARCHIVE_TERMS.filter((term) => {
      const matchesTool =
        toolFilter === "all" || term.tools.includes(toolFilter);
      if (!matchesTool) return false;
      const matchesSchool =
        schoolFilter === "all" || term.school === schoolFilter;
      if (!matchesSchool) return false;
      if (!q) return true;
      return (
        term.transliteration.toLowerCase().includes(q) ||
        term.devanagari.includes(query.trim()) ||
        term.definition.toLowerCase().includes(q) ||
        term.etymology.toLowerCase().includes(q) ||
        term.school.toLowerCase().includes(q) ||
        term.tools.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, toolFilter, schoolFilter]);

  return (
    <div className="archive relative mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="relative mb-10 text-center">
        <p className="mb-3 font-mono text-xs tracking-[0.3em] text-accent/80 uppercase">
          darśana · reference index
        </p>
        <h1 className="font-serif text-4xl font-semibold tracking-wide text-accent-strong sm:text-5xl">
          Darśana Archive
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-muted">
          A searchable glossary of classical Indian philosophical terms, school
          associations, related concepts, and reference sources.
        </p>
      </header>

      <section className="archive-banner mb-8 rounded-2xl border border-accent/20 bg-accent-muted/20 p-6 sm:p-8">
        <h2 className="mb-3 font-serif text-xl text-accent-strong">
          How to Use These Reference Terms
        </h2>
        <div className="space-y-3 text-sm leading-relaxed text-body">
          <p>
            Each term in this archive connects to one or more tools in the
            suite. When you encounter unfamiliar Sanskrit in your analysis,
            return here to clarify meaning, tradition, and related concepts.
          </p>
          <p className="border-t border-accent/15 pt-3 text-xs text-subtle">
            Each definition below is a working gloss, not the complete
            meaning. Different schools — Nyāya, Sāṅkhya-Yoga, Mīmāṃsā,
            Vedānta, and Jain — often use the same word with real differences
            in scope.
          </p>
        </div>
      </section>

      <DiacriticsNote />

      <div className="mb-6 space-y-4">
        <div className="relative">
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search terms, definitions, schools…"
            className="w-full rounded-xl border border-border bg-input py-3 pr-4 pl-10 font-mono text-sm text-foreground placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-accent/25"
            aria-label="Search archive terms"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-subtle">
            Tool:
          </span>
          <button
            type="button"
            onClick={() => setToolFilter("all")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              toolFilter === "all"
                ? "bg-accent-muted text-accent-strong"
                : "text-muted hover:text-body"
            }`}
          >
            All
          </button>
          {TOOL_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setToolFilter(tag)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                toolFilter === tag
                  ? "bg-accent-muted text-accent-strong"
                  : "text-muted hover:text-body"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-subtle">
            School:
          </span>
          <button
            type="button"
            onClick={() => setSchoolFilter("all")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              schoolFilter === "all"
                ? "bg-accent-muted text-accent-strong"
                : "text-muted hover:text-body"
            }`}
          >
            All Schools
          </button>
          {SCHOOL_TAGS.map((school) => (
            <button
              key={school}
              type="button"
              onClick={() => setSchoolFilter(school)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                schoolFilter === school
                  ? "bg-accent-muted text-accent-strong"
                  : "text-muted hover:text-body"
              }`}
            >
              {school}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-6 font-mono text-xs text-subtle">
        {filtered.length} of {ARCHIVE_TERMS.length} terms
      </p>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface px-6 py-12 text-center text-muted">
          No terms match your search. Try a different keyword or filter.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((term) => {
            const related = getRelatedTerms(term);
            const source = SCHOOL_SOURCES[term.school];
            return (
              <article
                key={term.id}
                className="archive-card flex flex-col justify-between rounded-2xl suite-card p-5 transition-shadow hover:shadow-[var(--card-hover-shadow)]"
              >
                <div>
                  <p className="mb-1 font-serif text-2xl text-heading">
                    {term.devanagari}
                  </p>
                  <p className="mb-3 font-mono text-sm font-medium text-accent-strong">
                    {term.transliteration}
                  </p>

                  <div className="mb-3 flex flex-wrap gap-1.5">
                    <span className="archive-badge rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">
                      {term.school}
                    </span>
                    {term.tools.map((tool) => (
                      <span
                        key={tool}
                        className="rounded bg-border/60 px-2 py-0.5 font-mono text-[10px] text-subtle"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>

                  <p className="mb-3 text-xs leading-relaxed text-muted italic">
                    <span className="font-medium not-italic text-body">
                      Etymology:{" "}
                    </span>
                    {term.etymology}
                  </p>

                  <p className="text-sm leading-relaxed text-body">
                    {term.definition}
                  </p>
                </div>

                <div className="mt-4 space-y-2 border-t border-border pt-3">
                  {related.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-subtle">Related:</span>
                      {related.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => {
                            setToolFilter("all");
                            setSchoolFilter("all");
                            setQuery(rel.transliteration);
                          }}
                          className="rounded-full border border-border px-2 py-0.5 text-[11px] text-accent transition-colors hover:border-border-hover hover:text-accent-strong"
                        >
                          {rel.transliteration}
                        </button>
                      ))}
                    </div>
                  )}
                  {source && (
                    <p className="text-[11px] text-subtle">
                      Source:{" "}
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent underline hover:text-accent-strong"
                      >
                        {source.label}
                      </a>
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <footer className="mt-16 text-center text-xs text-subtle">
        Darśana Archive · {ARCHIVE_TERMS.length} terms across the suite
      </footer>
    </div>
  );
}
