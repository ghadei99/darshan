import type { DebateSchool } from "./types";

export interface DebateArgument {
  id: string;
  school: DebateSchool;
  topics: string[];
  proposition: string;
  premises: string[];
  conclusion: string;
  pramana: string[];
  source: { work: string; url: string; status: "primary" | "secondary" | "opponent-report" };
  objections: string[];
  responses: string[];
  limitations: string;
  confidence: "high" | "medium" | "low";
}

export interface SchoolProfile {
  school: DebateSchool;
  context: string;
  principalPhilosophers: string[];
  primaryTexts: string[];
  pramanas: string[];
  metaphysics: string;
  selfAndConsciousness: string;
  causality: string;
  ethicsAndLiberation: string;
  internalDisagreements: string;
  evidenceLimits: string;
}

export const SCHOOL_PROFILES: Partial<Record<DebateSchool, SchoolProfile>> = {
  carvaka: {
    school: "carvaka",
    context: "Lokāyata/Cārvāka is a family of Indian materialist and skeptical positions, reconstructed largely from critics' accounts.",
    principalPhilosophers: ["Bṛhaspati (traditional attribution; historical authorship uncertain)", "Puraṃdara (reported in later sources)"],
    primaryTexts: ["No complete independent foundational text survives; polemical reports must be read critically."],
    pramanas: ["Perception is central; the status of ordinary inference is disputed across reports and reconstructions."],
    metaphysics: "Accounts commonly describe a natural world without a separately established supernatural realm.",
    selfAndConsciousness: "The body and consciousness are closely linked; strong claims about an exact historical emergence theory exceed the evidence.",
    causality: "Observable regularities can guide ordinary practice; whether inference is an independent pramāṇa is contested.",
    ethicsAndLiberation: "Skepticism about afterlife and ritual reward does not establish a single hedonistic ethic.",
    internalDisagreements: "Later reports differ on whether any inference is accepted and how materialism is formulated.",
    evidenceLimits: "Most surviving evidence is transmitted by opponents. Do not present hostile caricatures or attributed verses as direct Cārvāka testimony.",
  },
  advaita: {
    school: "advaita",
    context: "Śaṅkara's nondual Vedānta interprets the Upaniṣads through the Brahma Sūtras; later Advaitins developed distinct accounts of avidyā.",
    principalPhilosophers: ["Śaṅkara", "Padmapāda and other later Advaitins (distinguish their developments)"],
    primaryTexts: ["Principal Upaniṣads", "Śaṅkara's Brahma Sūtra Bhāṣya, especially its adhyāsa introduction"],
    pramanas: ["Perception and inference in ordinary inquiry", "Upaniṣadic testimony for Brahman in the tradition's soteriological inquiry"],
    metaphysics: "Brahman is ultimate reality; everyday distinctions retain practical validity without being ultimate.",
    selfAndConsciousness: "The inquiry distinguishes the witnessing self from changing bodily and mental states.",
    causality: "Empirical causation is meaningful in ordinary experience; ultimate nonduality changes its interpretation.",
    ethicsAndLiberation: "Knowledge of self and Brahman is liberating; practical discipline and ethics remain significant.",
    internalDisagreements: "Later schools disagree over the locus and character of avidyā; do not attribute every later theory to Śaṅkara.",
    evidenceLimits: "Examples such as rope and snake illustrate error; they are not empirical proof that the world is nonexistent.",
  },
};

export const ARGUMENTS: DebateArgument[] = [
  {
    id: "carvaka-inference", school: "carvaka", topics: ["inference", "perception", "pramana", "knowledge"],
    proposition: "An inference about an unobserved domain needs a justified link to observation.",
    premises: ["Perception supplies direct access to particular cases.", "A correlation observed in familiar cases may not establish an unrestricted universal relation."],
    conclusion: "Claims about imperceptible entities need more support than an analogy with observed cases.",
    pramana: ["perception", "contested inference"],
    source: { work: "Bhattacharya, Lokāyata/Cārvāka: A Philosophical Inquiry (2011)", url: "https://academic.oup.com/book/10893", status: "secondary" },
    objections: ["Ordinary life relies on inference, including unseen fire from smoke."],
    responses: ["Challenge the extension from useful, revisable everyday inference to certainty about unobservable metaphysics."],
    limitations: "Sources disagree about whether Cārvākas rejected all inference or only its metaphysical use.", confidence: "medium",
  },
  {
    id: "carvaka-consciousness", school: "carvaka", topics: ["consciousness", "body", "matter", "soul", "self"],
    proposition: "Bodily life and conscious experience are associated; a separable surviving self requires its own evidence.",
    premises: ["Conscious capacities vary with bodily conditions.", "An independently surviving self has not been established by that association alone."],
    conclusion: "The body-consciousness relation is a serious challenge to claims of post-mortem survival.",
    pramana: ["perception"],
    source: { work: "Bhattacharya, Lokāyata/Cārvāka: A Philosophical Inquiry (2011)", url: "https://academic.oup.com/book/10893", status: "secondary" },
    objections: ["Correlation between brain and experience does not prove that consciousness is produced by matter."],
    responses: ["Concede that correlation alone is insufficient; ask for independent grounds for the stronger survival claim."],
    limitations: "Specific emergence analogies survive mainly in opponents' reports.", confidence: "medium",
  },
  {
    id: "advaita-adhyasa", school: "advaita", topics: ["self", "consciousness", "adhyasa", "identity", "body"],
    proposition: "Confusing the changing body-mind with the self is a form of superimposition (adhyāsa).",
    premises: ["Bodily and mental properties change and are objects of awareness.", "Ordinary self-ascription often conflates awareness with these changing properties."],
    conclusion: "Inquiry should distinguish the witness from what is witnessed.",
    pramana: ["reflective examination", "Upaniṣadic testimony"],
    source: { work: "Śaṅkara, Brahma Sūtra Bhāṣya, adhyāsa introduction; overview in Stanford Encyclopedia of Philosophy", url: "https://plato.stanford.edu/entries/shankara/", status: "secondary" },
    objections: ["The distinction between awareness and body does not by itself establish an independent metaphysical substance."],
    responses: ["Accept that further argument is needed for the full nondual conclusion."],
    limitations: "The premises alone do not prove post-mortem survival or that empirical objects are nonexistent.", confidence: "high",
  },
  {
    id: "advaita-levels", school: "advaita", topics: ["reality", "world", "maya", "brahman", "empirical", "ultimate"],
    proposition: "Empirical distinctions can be practically valid without being ultimate.",
    premises: ["Everyday perception and action depend on distinctions.", "Nondual inquiry questions whether those distinctions exhaust reality."],
    conclusion: "Calling the world dependent does not make ordinary experience useless or simply nonexistent.",
    pramana: ["perception", "inference", "Upaniṣadic testimony"],
    source: { work: "Śaṅkara, Brahma Sūtra Bhāṣya; Stanford Encyclopedia of Philosophy overview", url: "https://plato.stanford.edu/entries/shankara/", status: "secondary" },
    objections: ["Rāmānuja asks how avidyā can obscure self-luminous Brahman and where avidyā resides."],
    responses: ["Later Advaitins offer differing accounts; the objection is not dissolved merely by naming two levels of reality."],
    limitations: "Do not project a single later theory of avidyā back onto Śaṅkara.", confidence: "high",
  },
  {
    id: "advaita-ramanuja-objection", school: "advaita", topics: ["avidya", "ramanuja", "sapta", "ignorance", "brahman"],
    proposition: "Rāmānuja challenges the coherence and evidential basis of Advaita's account of avidyā.",
    premises: ["If Brahman is self-luminous, an obscuring ignorance needs an intelligible locus.", "Its nature and means of removal require an account."],
    conclusion: "An Advaitin must answer the objection rather than assume that invoking māyā settles it.",
    pramana: ["reasoning", "textual interpretation"],
    source: { work: "Rāmānuja, Śrī Bhāṣya, discussion of avidyā; scholarly overview by M. A. Lakshmithathachar", url: "https://vishvasa.github.io/rAmAnujIyam/tattvam/rAmAnujaH/brahma-sUtrANi/shrI-bhAShyam/en/ma-laxmItAtAchAr_saptavidhAnupapatti/", status: "secondary" },
    objections: ["Advaitins may treat avidyā as an explanatory account within empirical experience."],
    responses: ["That response still needs to address the locus and consistency questions specifically."],
    limitations: "The conventional sevenfold grouping is reported in later expositions; attribute formulations carefully.", confidence: "medium",
  },
];

const STOP = new Set(["the", "and", "that", "with", "this", "from", "what", "does", "have", "only", "which", "about", "because", "therefore", "would"]);
export function topicTokens(text: string): Set<string> {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return new Set((normalized.match(/[a-z]{4,}/g) ?? []).map((word) => word.replace(/(ing|tion|s)$/, "")).filter((word) => !STOP.has(word)));
}

export function retrieveArguments(school: DebateSchool, question: string, limit = 2): DebateArgument[] {
  const terms = topicTokens(question);
  return ARGUMENTS.filter((item) => item.school === school)
    .map((item) => ({ item, score: item.topics.reduce((n, topic) => n + ([...topicTokens(topic)].some((term) => terms.has(term)) ? 1 : 0), 0) }))
    .sort((a, b) => b.score - a.score)
    .filter((entry) => entry.score > 0)
    .slice(0, limit).map((entry) => entry.item);
}
