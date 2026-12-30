import Link from "next/link";

import { AuthorityAwareness } from "./AuthorityAwareness";
import { DarshanaIcon } from "./DarshanaIcon";
import { DiacriticsNote } from "./DiacriticsNote";
import { HowToUse } from "./HowToUse";
import { WhyUseThis } from "./WhyUseThis";

const modules = [
  {
    href: "/nyaya",
    title: "Nyāya Logic",
    subtitle: "Arguments & Reasoning",
    description:
      "Break down an argument into its claim, reason, and supporting example, and spot hidden assumptions or logical errors.",
    example: "“The hill has fire because it has smoke, like a kitchen.”",
  },
  {
    href: "/pramana",
    title: "Pramāṇa Explorer",
    subtitle: "Sources of Knowledge",
    description:
      "Examine how a belief is justified—through direct perception, inference, analogy, or testimony—and compare how Indian schools judge it.",
    example: "“We can know consciousness survives death through testimony.”",
  },
  {
    href: "/yoga-analyzer",
    title: "Yoga-Sūtra Reflection",
    subtitle: "Mind & Everyday Experience",
    description:
      "Reflect on everyday mental habits through Patañjali’s framework of vṛttis and kleśas, offered strictly as philosophical reflection.",
    example: "“I keep replaying yesterday’s argument and cannot focus today.”",
  },
  {
    href: "/dharma",
    title: "Dharma Dilemma",
    subtitle: "Ethical Trade-offs",
    description:
      "Weigh a difficult choice across duty, security, fulfillment, and inner freedom without being told a single moral answer.",
    example: "“Take a stable corporate job or stay with a struggling family business?”",
  },
  {
    href: "/debate",
    title: "Vāda-Kathā",
    subtitle: "Classical Debate Arena",
    description:
      "Debate Cārvāka, Advaita Vedānta, Nyāya, or Mādhyamika opponents with live semantic tracking and an independent conclusion judge.",
    example: "“Can inference yield valid knowledge independent of perception?”",
  },
  {
    href: "/syadvada",
    title: "Syādvāda",
    subtitle: "Conditional Perspectives",
    description:
      "Explore Jain many-sidedness (Anekāntavāda) by seeing the specific respects in which a claim holds, fails, or resists simple labels.",
    example: "“Technology connects people while isolating them.”",
  },
  {
    href: "/archive",
    title: "Darśana Archive",
    subtitle: "Glossary & Sources",
    description:
      "Browse classical terms, etymologies, school associations, related concepts, and primary/secondary references across all modules.",
    example: "Search terms like vyāpti, avidyā, syādvāda, or puruṣārtha.",
  },
];

export function LandingPage() {
  return (
    <div className="relative mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <header className="relative mb-16 text-center">
        <div className="mb-5 flex justify-center">
          <DarshanaIcon size={64} />
        </div>
        <p className="mb-3 font-mono text-xs tracking-[0.28em] text-accent uppercase">
          Classical Indian Philosophy
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-heading sm:text-5xl">
          Darshana <span className="text-accent">Suite</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl font-serif text-lg leading-relaxed text-muted">
          A thoughtful companion for examining arguments, weighing ethical
          dilemmas, exploring sources of knowledge, and debating classical
          Indian philosophical traditions.
        </p>
      </header>

      <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className={`group flex flex-col justify-between rounded-2xl suite-card p-6 transition-all duration-300 hover:border-border-hover hover:shadow-[var(--card-hover-shadow)] ${
              mod.href === "/archive" ? "sm:col-span-2 lg:col-span-3" : ""
            }`}
          >
            <div>
              <p className="font-mono text-[11px] tracking-[0.2em] text-accent uppercase">
                {mod.subtitle}
              </p>
              <h2 className="mt-2 font-serif text-xl font-semibold text-heading transition-colors group-hover:text-accent-strong">
                {mod.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-body">
                {mod.description}
              </p>
              <p className="mt-3 rounded-xl border border-border bg-surface px-3 py-2 text-xs italic text-muted">
                {mod.example}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors group-hover:text-accent-strong">
              Open tool
              <svg
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-20">
        <HowToUse />
        <WhyUseThis />
        <AuthorityAwareness />
        <DiacriticsNote />
      </div>

      <footer className="mt-10 text-center text-xs text-subtle">
        Multiple valid standpoints · No single perspective exhausts reality
      </footer>
    </div>
  );
}
