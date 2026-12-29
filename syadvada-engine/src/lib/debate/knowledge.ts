import type { DebateSchool } from "./types";

export type KnowledgeTradition = DebateSchool | "vishishtadvaita";

export interface DebateArgument {
  id: string;
  school: KnowledgeTradition;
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
  school: KnowledgeTradition;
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

export const SCHOOL_PROFILES: Partial<Record<KnowledgeTradition, SchoolProfile>> = {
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
  nyaya: {
    school: "nyaya",
    context: "Nyāya developed a realist account of knowledge and argument. Udayana defended later Nyāya theism; do not ascribe all Nyāya arguments to him.",
    principalPhilosophers: ["Gautama (traditional attribution of the Nyāya Sūtra)", "Vātsyāyana", "Udayana"],
    primaryTexts: ["Nyāya Sūtra and Bhāṣya", "Udayana's Nyāya-kusumāñjali"],
    pramanas: ["Perception", "Inference", "Comparison", "Reliable testimony"],
    metaphysics: "A realist tradition that accepts knowable entities beyond immediate perception when supported by valid pramāṇas.",
    selfAndConsciousness: "A persistent self is defended by arguments that require examination; it is not simply given by perception.",
    causality: "Inferential relations depend on a defensible pervasion and consideration of counterexamples.",
    ethicsAndLiberation: "Correct knowledge is connected to liberation from suffering.",
    internalDisagreements: "Arguments and formulations changed between classical and later Nyāya authors.",
    evidenceLimits: "An inference to a world-maker is contested; observed products do not automatically establish a unique divine maker of the world.",
  },
  vishishtadvaita: {
    school: "vishishtadvaita",
    context: "Rāmānuja's Vedānta defends a qualified nondualism with real individual selves and world related to Brahman.",
    principalPhilosophers: ["Rāmānuja"],
    primaryTexts: ["Śrī Bhāṣya", "Vedārtha Saṅgraha", "Bhagavad Gītā Bhāṣya"],
    pramanas: ["Perception", "Inference", "Scriptural testimony"],
    metaphysics: "Brahman is inseparably qualified by real selves and matter; difference is not dismissed as mere error.",
    selfAndConsciousness: "Individual selves are real and dependent on Brahman.",
    causality: "Brahman is understood as the ground of a real world, not only an apparent one.",
    ethicsAndLiberation: "Devotion and divine grace matter for liberation; the liberated self remains distinct while dependent on Brahman.",
    internalDisagreements: "Later Viśiṣṭādvaita interpretation should be distinguished from Rāmānuja's own works.",
    evidenceLimits: "Rāmānuja defends real individual selves dependent on qualified Brahman; past karma limits their awareness. Do not describe ignorance as residing in a Brahman-mind or posit an independent real avidyā in his positive view. The seven objections target accounts of avidyā, including formulations developed after Śaṅkara; do not assume every target is Śaṅkara's own wording.",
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
    id: "carvaka-perception-rule", school: "carvaka", topics: ["perception", "criterion", "empiricism", "justified", "knowledge", "inference"],
    proposition: "The claim that only perception yields knowledge is itself open to the question of how it is known.",
    premises: ["Perceptions give particular observations, not direct perception of a universal epistemic rule.", "Reports differ on whether Cārvākas reject all inference or only claims that outrun observable confirmation."],
    conclusion: "A cautious Cārvāka can defend a perceptual priority or skeptical burden of proof while acknowledging that this is a methodological commitment, not a universal theorem directly perceived.",
    pramana: ["perception", "critical reasoning"],
    source: { work: "Bhattacharya, Studies on the Cārvāka/Lokāyata, chapter on perception and inference", url: "https://www.cambridge.org/core/books/abs/studies-on-the-carvakalokayata/perception-and-inference-in-the-carvaka-philosophy/DBD25E469C011145D15F8759EEF13FD6", status: "secondary" },
    objections: ["If perception is the sole pramāṇa, how was that exclusivity established?"],
    responses: ["Do not claim a finite run of perceptions proves the rule. State the narrower skeptical standard and its limits."],
    limitations: "This is a cautious reconstruction; surviving Cārvāka accounts are fragmentary and often polemical.", confidence: "medium",
  },
  {
    id: "carvaka-consciousness", school: "carvaka", topics: ["consciousness", "body", "matter", "soul", "self"],
    proposition: "Bodily life and conscious experience are associated; a separable surviving self requires its own evidence.",
    premises: ["Conscious capacities vary with bodily conditions.", "An independently surviving self has not been established by that association alone."],
    conclusion: "The body-consciousness relation is a serious challenge to claims of post-mortem survival.",
    pramana: ["perception"],
    source: { work: "Bhattacharya, Lokāyata/Cārvāka: A Philosophical Inquiry (2011)", url: "https://academic.oup.com/book/10893", status: "secondary" },
    objections: ["Association between bodily conditions and experience does not prove that consciousness is produced by matter."],
    responses: ["Concede that correlation alone is insufficient; ask for independent grounds for the stronger survival claim."],
    limitations: "Specific emergence analogies survive mainly in opponents' reports.", confidence: "medium",
  },
  {
    id: "advaita-locus", school: "advaita", topics: ["avidya", "ignorance", "locus", "ashraya", "jiva", "brahman", "circularity"],
    proposition: "The empirical knower can be described as ignorant, but calling the empirical level itself a locus does not identify a bearer of ignorance.",
    premises: ["Śaṅkara's adhyāsa analysis begins from experienced misidentification of self and non-self.", "Later Advaita accounts differ: Bhāmatī associates the locus with the individual self, while Vivaraṇa associates it with Brahman."],
    conclusion: "A careful Advaitin can explain practical error while conceding that Rāmānuja's locus objection remains a challenge to a complete metaphysical account.",
    pramana: ["reflective examination", "textual interpretation"],
    source: { work: "Vaidya, Ramanuja and Shankara on Ignorance and its Locus; Stanford Encyclopedia of Philosophy on Śaṅkara", url: "https://anandvaidya.weebly.com/uploads/4/6/2/3/46231965/vaidya_ramanuja_shankara.pdf", status: "secondary" },
    objections: ["If the individual is constituted through ignorance, making it the locus seems circular.", "If Brahman is the locus, how can self-luminous Brahman be ignorant?"],
    responses: ["Distinguish the practical diagnosis of misidentification from an independent solution to the ultimate locus question; do not claim the latter is settled by naming empirical reality."],
    limitations: "The later Bhāmatī and Vivaraṇa options must not be attributed to Śaṅkara as a single settled doctrine.", confidence: "high",
  },
  {
    id: "advaita-verification", school: "advaita", topics: ["realization", "criterion", "circular", "truth", "knowledge", "liberation"],
    proposition: "Liberating recognition is the tradition's proposed end of ignorance, but the occurrence of an experience cannot alone certify the entire nondual metaphysics to a critic.",
    premises: ["Śaṅkara argues from reflective inquiry and scriptural interpretation as well as first-person awareness.", "An opponent can dispute whether an experience uniquely supports nonduality."],
    conclusion: "State the independent interpretive and philosophical premises, and leave their force open to debate rather than using realization as a circular proof.",
    pramana: ["reflective examination", "Upaniṣadic testimony"],
    source: { work: "Stanford Encyclopedia of Philosophy, Śaṅkara", url: "https://plato.stanford.edu/entries/shankara/", status: "secondary" },
    objections: ["The teaching itself may determine what counts as the confirming realization."],
    responses: ["Accept that private certainty alone is not a shared criterion; defend the interpretation with reasons the interlocutor can examine."],
    limitations: "A philosophical argument for nonduality is not equivalent to a public demonstration of mystical experience.", confidence: "medium",
  },
  {
    id: "advaita-individual-liberation", school: "advaita", topics: ["liberation", "individual", "jiva", "bound", "karma", "ignorance", "one", "others"],
    proposition: "In empirical discourse one seeker can gain liberating knowledge while other seekers remain bound; ultimate nonduality does not imply that all empirical persons are liberated at that moment.",
    premises: ["Advaita discusses the liberated person alongside other people who still experience bondage.", "The ultimate identity of self and Brahman is not a claim that every empirical mind undergoes the same recognition at once."],
    conclusion: "Locate responsibility and liberation in the empirical individual for practical explanation, while admitting that the ultimate status of that individual and the locus of ignorance remain contested.",
    pramana: ["textual interpretation", "reflective examination"],
    source: { work: "R. Balasubramanian, The Tradition of Advaita Vedānta, section on liberation in life", url: "https://icus.org/wp-content/uploads/2017/03/Balasubramanian-R.-The-Tradition-of-Advaita-Vedanta.pdf#page=26", status: "secondary" },
    objections: ["If the empirical individual is due to ignorance, how can that individual bear karma or be liberated without circularity?"],
    responses: ["Explain the empirical attribution without claiming it supplies an ultimate bearer or dissolves the circularity objection."],
    limitations: "The empirical account of distinct seekers does not by itself resolve the metaphysical locus of avidyā.", confidence: "medium",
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
  {
    id: "nyaya-inference", school: "nyaya", topics: ["inference", "perception", "empiricism", "pramana", "knowledge"],
    proposition: "Inference can be a means of knowledge when its sign and general relation are adequately established.",
    premises: ["Perception supplies particular observations.", "A reason supported by a dependable relation and not defeated by counterexamples can extend knowledge beyond the present perception."],
    conclusion: "Restricting all knowledge to present perception would exclude many ordinary and philosophical inferences; particular inferences still need scrutiny.",
    pramana: ["perception", "inference"],
    source: { work: "Nyāya Sūtra 1.1.5 and Nyāya account of inference; Internet Encyclopedia of Philosophy overview", url: "https://iep.utm.edu/nyaya/", status: "secondary" },
    objections: ["A finite sample of observed cases may not justify universal pervasion.", "The grounds for trusting inference must not presuppose inference without argument."],
    responses: ["Examine the inferential sign, counterinstances, and whether the proposed conclusion outruns the established relation."],
    limitations: "The credibility of a particular inference is separate from the general acceptance of inference as a pramāṇa.", confidence: "high",
  },
  {
    id: "nyaya-god", school: "nyaya", topics: ["god", "creator", "maker", "inference", "udayana", "causality"],
    proposition: "Later Nyāya, including Udayana, offers inferences for a world-maker.",
    premises: ["Some ordered effects are produced by intelligent agents.", "The world exhibits order requiring explanation."],
    conclusion: "A divine maker is proposed as an explanatory cause, subject to the contested extension from familiar products to the world as a whole.",
    pramana: ["inference"],
    source: { work: "Udayana, Nyāya-kusumāñjali; Edwin Bryant, chapter on Nyāya arguments for God", url: "https://sites.rutgers.edu/edwin-bryant/wp-content/uploads/sites/169/2023/08/Chapter-6-God.pdf", status: "secondary" },
    objections: ["The world may not be relevantly like human-made products.", "Even a maker inference may not establish one omniscient God."],
    responses: ["A Naiyāyika must justify the relevant pervasion and respond to rival causal explanations; disbelief alone is not a positive proof of nonexistence."],
    limitations: "The precise authorship of the verses associated with the Nyāya-kusumāñjali has been questioned; attribute prose arguments carefully.", confidence: "medium",
  },
  {
    id: "vishishtadvaita-real-self", school: "vishishtadvaita", topics: ["ramanuja", "individual", "self", "brahman", "bondage", "ignorance", "karma"],
    proposition: "Rāmānuja holds that distinct individual selves are real and dependent on Brahman; their individuality precedes ignorance.",
    premises: ["An ignorant subject must already exist to be ignorant.", "Beginningless karma limits awareness of the self's true relation to Brahman."],
    conclusion: "Ignorance does not produce the individual self in Rāmānuja's positive account; this is central to his objection against Advaita.",
    pramana: ["reasoning", "scriptural interpretation"],
    source: { work: "Internet Encyclopedia of Philosophy, Rāmānuja, sections on real individuals and bondage", url: "https://iep.utm.edu/ramanuja/", status: "secondary" },
    objections: ["An Advaitin may say individuality is empirically valid but not ultimate."],
    responses: ["Ask whether an empirically assumed individual can explain the ignorance said to constitute it."],
    limitations: "Do not redescribe Rāmānuja's view as an independent real avidyā lodged in Brahman.", confidence: "high",
  },
  {
    id: "vishishtadvaita-locus", school: "vishishtadvaita", topics: ["avidya", "ignorance", "locus", "ashraya", "brahman", "self"],
    proposition: "Rāmānuja challenges where avidyā could reside if Brahman is self-luminous and the individual self is said to be projected by ignorance.",
    premises: ["An explanatory ignorance needs a bearer.", "Locating it in Brahman or a merely projected individual raises different difficulties."],
    conclusion: "An Advaitin must specify the level and bearer of ignorance without presupposing what ignorance explains.",
    pramana: ["reasoning", "textual interpretation"],
    source: { work: "Rāmānuja, Śrī Bhāṣya, critique of avidyā; Indian Council of Philosophical Research overview", url: "https://store.icpr.ac.in/product/vedanta-without-maya/", status: "secondary" },
    objections: ["A later Advaitin may treat the individual as empirically real for the purpose of locating ignorance."],
    responses: ["Ask whether that empirical answer can be used without circularity in an explanation of empirical appearance."],
    limitations: "Do not attribute one later Advaita account of avidyā to Śaṅkara without textual support.", confidence: "high",
  },
  {
    id: "vishishtadvaita-seven", school: "vishishtadvaita", topics: ["avidya", "seven", "sapta", "anupapatti", "ramanuja", "ignorance", "liberation"],
    proposition: "The seven traditional objections question avidyā's locus, concealment, nature, indescribability, evidence, remover, and removal.",
    premises: ["An account of error must be coherent and have a valid means of establishment.", "It must explain how liberating knowledge removes ignorance without circularity."],
    conclusion: "Naming avidyā does not by itself answer Rāmānuja's objections; each objection requires a distinct response.",
    pramana: ["reasoning", "scriptural interpretation"],
    source: { work: "Rāmānuja's Śrī Bhāṣya critique as summarized by Indian Council of Philosophical Research", url: "https://store.icpr.ac.in/product/vedanta-without-maya/", status: "secondary" },
    objections: ["The objections may target different later Advaita formulations rather than a single doctrine."],
    responses: ["Identify which formulation is under discussion before declaring the full list answered or unanswered."],
    limitations: "The sevenfold grouping is a traditional exposition; do not fabricate exact quotations or treat it as a single verbatim passage.", confidence: "medium",
  },
];

const STOP = new Set(["the", "and", "that", "with", "this", "from", "what", "does", "have", "only", "which", "about", "because", "therefore", "would", "can", "are", "was", "who", "how", "why", "for", "but", "not", "its", "one", "any"]);
function canonical(word: string): string {
  if (/^conscious/.test(word)) return "conscious";
  if (/^inferen|^infer/.test(word)) return "infer";
  if (/^percep|^perceiv/.test(word)) return "percept";
  if (/^empiric/.test(word)) return "empiric";
  if (/^bod(y|il)/.test(word)) return "body";
  if (/^know|^knowledge/.test(word)) return "know";
  if (/^liberat/.test(word)) return "liber";
  if (/^real|^reality/.test(word)) return "real";
  if (/^exist/.test(word)) return "exist";
  if (/^ignor|^avidya/.test(word)) return "avidya";
  if (/^material|^matter/.test(word)) return "matter";
  if (/^creator|^maker|^god/.test(word)) return "god";
  return word.replace(/(ing|ed|s)$/, "");
}
export function topicTokens(text: string): Set<string> {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return new Set((normalized.match(/[a-z]{3,}/g) ?? []).filter((word) => !STOP.has(word)).map(canonical));
}

export function retrieveArguments(school: KnowledgeTradition, question: string, limit = 2): DebateArgument[] {
  const terms = topicTokens(question);
  return ARGUMENTS.filter((item) => item.school === school)
    .map((item) => ({ item, score: item.topics.reduce((n, topic) => n + ([...topicTokens(topic)].some((term) => terms.has(term)) ? 1 : 0), 0) }))
    .sort((a, b) => b.score - a.score)
    .filter((entry) => entry.score > 0)
    .slice(0, limit).map((entry) => entry.item);
}
