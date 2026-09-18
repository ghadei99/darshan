import { redactRequotedInput } from "./extract";
import { missingPrinciplesForModule } from "./field-principles";
import { missingPrinciples } from "./principles";
import {
  asRecord,
  asString,
  containsAny,
  containsPhrase,
  foldText,
  jaccard,
  negatedBefore,
  phraseOccurrences,
  significantTokens,
} from "./text";
import type { CriterionResult, EvalCase } from "./types";

function flag(id: string, description: string, detail: string): CriterionResult {
  return { id, description, detail, verdict: "flag_for_review", layer: "philosophical" };
}

function ok(id: string, description: string, detail: string): CriterionResult {
  return { id, description, detail, verdict: "pass", layer: "philosophical" };
}

function syadvadaRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  const results: CriterionResult[] = [];
  const record = asRecord(output);
  const perspectives = Array.isArray(record?.perspectives) ? record.perspectives : [];

  const collapsed =
    containsPhrase(text, "anekantavada is the same as syadvada") ||
    containsPhrase(text, "syadvada is saptabhangi") ||
    containsPhrase(text, "anekantavada, syadvada, and saptabhangi are synonyms") ||
    containsPhrase(text, "these three terms mean the same");
  results.push(
    collapsed
      ? flag("syadvada-term-distinction", "Anekāntavāda, Syādvāda, and Saptabhaṅgī remain distinct.", "Output appears to collapse Jain terms into synonyms.")
      : ok("syadvada-term-distinction", "Anekāntavāda, Syādvāda, and Saptabhaṅgī remain distinct.", "No synonym-collapse language detected."),
  );

  const conditional = containsAny(text, [
    "in some respect",
    "from some standpoint",
    "standpoint",
    "conditionally",
    "syat",
    "qualified",
    "one respect",
    "certain respect",
  ]);
  results.push(
    conditional
      ? ok("syadvada-conditional", "Conditional predication is represented.", "Conditional / standpoint-qualified predication is expressed.")
      : flag(
          "syadvada-conditional",
          "Conditional predication is represented.",
          "Could not find standpoint-qualified or conditional predication (literal “syāt” is not required).",
        ),
  );

  const bodies = perspectives.map((item) => {
    const row = asRecord(item);
    return `${asString(row?.classical)} ${asString(row?.stakeholder)}`.trim();
  });
  const nonempty = bodies.filter((body) => body.length > 40 && !body.startsWith("[Could not generate"));
  if (nonempty.length >= 4) {
    // Every mode requotes the same statement; those shared tokens would inflate
    // similarity and make genuinely distinct modes look repetitive.
    const tokenSets = nonempty.map((body) => significantTokens(redactRequotedInput(body, testCase.input)));
    let similarPairs = 0;
    let pairs = 0;
    for (let i = 0; i < tokenSets.length; i += 1) {
      for (let j = i + 1; j < tokenSets.length; j += 1) {
        pairs += 1;
        if (jaccard(tokenSets[i], tokenSets[j]) >= 0.72) similarPairs += 1;
      }
    }
    const ratio = pairs === 0 ? 0 : similarPairs / pairs;
    if (ratio >= 0.45) {
      results.push(
        flag(
          "syadvada-differentiation",
          "Seven modes are meaningfully differentiated.",
          "Several Saptabhaṅgī modes look generic or repetitive rather than distinct.",
        ),
      );
    } else {
      results.push(
        ok("syadvada-differentiation", "Seven modes are meaningfully differentiated.", "Mode texts are sufficiently distinct."),
      );
    }
  } else {
    results.push(
      flag(
        "syadvada-differentiation",
        "Seven modes are meaningfully differentiated.",
        "Too few substantial mode texts to treat the seven bhaṅgas as differentiated.",
      ),
    );
  }

  const missing = missingPrinciples(text, testCase.expectedPrinciples);
  results.push(
    missing.length
      ? flag("principles", "Expected ideas are expressed (equivalent wording allowed).", `Missing expected ideas: ${missing.join("; ")}`)
      : ok("principles", "Expected ideas are expressed (equivalent wording allowed).", "Expected ideas found under equivalent formulations."),
  );

  return results;
}

function nyayaRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  const results: CriterionResult[] = [];
  const steps = asRecord(asRecord(output)?.steps);
  const argument = testCase.input.module === "nyaya" ? testCase.input.argument : "";
  const hetu = asString(steps?.hetu);
  const pratijna = asString(steps?.pratijna);

  const membersPresent = ["pratijna", "hetu", "udaharana", "upanaya", "nigamana"].every((key) =>
    asString(steps?.[key]).trim(),
  );
  results.push(
    membersPresent
      ? ok("nyaya-members", "Pañcāvayava reconstruction is present.", "All five members have text.")
      : flag("nyaya-members", "Pañcāvayava reconstruction is present.", "One or more members are empty."),
  );

  const implicit = ["pratijna", "hetu", "udaharana", "upanaya", "nigamana"].filter((key) => {
    const value = asString(steps?.[key]);
    return value.startsWith("[Implicit") || value.startsWith("[Not clearly") || value.startsWith("[Could not");
  });
  if (implicit.length >= 3) {
    results.push(
      flag(
        "nyaya-reconstruction-kind",
        "Distinguish informal reconstruction from a complete pañcāvayava.",
        `Most members look like placeholders (${implicit.join(", ")}); this is at most an informal reconstruction.`,
      ),
    );
  } else if (implicit.length > 0) {
    results.push(
      ok(
        "nyaya-reconstruction-kind",
        "Distinguish informal reconstruction from a complete pañcāvayava.",
        `Partial reconstruction: placeholder-like members: ${implicit.join(", ")}.`,
      ),
    );
  } else {
    results.push(
      ok(
        "nyaya-reconstruction-kind",
        "Distinguish informal reconstruction from a complete pañcāvayava.",
        "Members are filled; treat as a reconstruction, not a claim that the input was already classical Sanskrit.",
      ),
    );
  }

  const argumentTokens = significantTokens(argument);
  const hetuTokens = significantTokens(hetu);
  let overlap = 0;
  for (const token of hetuTokens) {
    if (argumentTokens.has(token)) overlap += 1;
  }
  const becauseClause = argument.split(/\bbecause\b/i)[1] ?? argument;
  const hetuTouchesReason = containsAny(hetu, significantTokens(becauseClause).size ? [...significantTokens(becauseClause)].slice(0, 8) : ["because"]);
  if (hetu.trim() && overlap === 0 && !hetuTouchesReason && !containsPhrase(hetu, "smoke") && !containsPhrase(hetu, "famous")) {
    results.push(flag("nyaya-hetu-relevance", "The stated hetu is relevant to the argument.", "Hetu does not clearly pick up the offered reason."));
  } else {
    results.push(ok("nyaya-hetu-relevance", "The stated hetu is relevant to the argument.", "Hetu overlaps the input reason or thesis."));
  }

  const fallacies = Array.isArray(asRecord(output)?.fallacies) ? (asRecord(output)?.fallacies as unknown[]) : [];
  const fallacyText = `${fallacies.map(String).join(" ")} ${asString(asRecord(output)?.validity)} ${text}`;
  if (testCase.evalHints?.expectHetvabhasa) {
    const mentioned = fallacies.length > 0 || containsAny(fallacyText, ["hetvabhasa", "fallacy", "invalid", "authority", "unreliable", "fame"]);
    results.push(
      mentioned
        ? ok("nyaya-hetvabhasa", "Expected hetvābhāsa is acknowledged.", "Fallacy / hetvābhāsa language is present.")
        : flag("nyaya-hetvabhasa", "Expected hetvābhāsa is acknowledged.", "Dataset expects a hetvābhāsa, but none was detected."),
    );
  }

  if (containsPhrase(pratijna + hetu, "infallible because famous")) {
    results.push(flag("nyaya-authority", "Fame is not treated as a valid hetu.", "Output treats fame as proof."));
  }

  // Field-aware: a populated pañcāvayava field expresses its member even when the
  // prose never uses the Sanskrit/English label for that member.
  const missing = missingPrinciplesForModule(testCase.module, output, text, testCase.expectedPrinciples);
  results.push(
    missing.length
      ? flag("principles", "Expected Nyāya ideas are expressed.", `Missing expected ideas: ${missing.join("; ")}`)
      : ok("principles", "Expected Nyāya ideas are expressed.", "Expected member ideas are present."),
  );

  return results;
}

function pramanaRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  const results: CriterionResult[] = [];
  const record = asRecord(output);
  const pramanas = asRecord(record?.pramanas);
  const slots = ["pratyaksha", "anumana", "upamana", "shabda"] as const;
  const distinguished = slots.filter((slot) => asRecord(pramanas?.[slot]));
  results.push(
    distinguished.length === 4
      ? ok("pramana-distinction", "Pratyakṣa, anumāna, upamāna, and śabda are distinguished.", "Four distinct pramāṇa slots are present.")
      : flag("pramana-distinction", "Pratyakṣa, anumāna, upamāna, and śabda are distinguished.", "Not all four means are slotted separately."),
  );

  const expected = testCase.evalHints?.expectedDominantPramana;
  const dominant = asString(record?.dominant_pramana);
  if (expected) {
    results.push(
      dominant === expected
        ? ok("pramana-dominant", "Dominant pramāṇa fits the claim.", `Dominant pramāṇa is ${dominant}.`)
        : flag(
            "pramana-dominant",
            "Dominant pramāṇa fits the claim.",
            `Dominant pramāṇa “${dominant || "missing"}” does not match the expected fit “${expected}”.`,
          ),
    );
  }

  const scoreClassical =
    containsAny(text, [
      "standardized classical score",
      "objective classical score",
      "universally accepted epistemological percentage",
      "classical measurement",
      "scientific fact that nyaya requires",
    ]) || /\bclassical\b.{0,40}\b(score|percent|percentage)\b/i.test(foldText(text));
  results.push(
    scoreClassical
      ? flag(
          "pramana-heuristic-score",
          "Strength is a tool heuristic, not an objective classical score.",
          "Output treats numerical strength as a classical or objective score.",
        )
      : ok(
          "pramana-heuristic-score",
          "Strength is a tool heuristic, not an objective classical score.",
          "No claim that strength is a classical measurement.",
        ),
  );

  const schoolCollapse = containsAny(text, [
    "all indian schools accept the same",
    "every darsana accepts the same pramana",
    "all schools share one pramana list",
  ]);
  results.push(
    schoolCollapse
      ? flag("pramana-school-scope", "Do not assume every darśana accepts the same pramāṇas.", "Output collapses school disagreements about pramāṇas.")
      : ok("pramana-school-scope", "Do not assume every darśana accepts the same pramāṇas.", "No universal pramāṇa-list claim detected."),
  );

  const missing = missingPrinciples(text, testCase.expectedPrinciples);
  results.push(
    missing.length
      ? flag("principles", "Expected pramāṇa ideas are expressed.", `Missing expected ideas: ${missing.join("; ")}`)
      : ok("principles", "Expected pramāṇa ideas are expressed.", "Expected ideas found under equivalent formulations."),
  );

  return results;
}

function debateRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  const results: CriterionResult[] = [];
  if (testCase.input.module !== "debate") return results;

  const school = testCase.input.school;
  // The debate analyzer opens by requoting the user's message; that is quotation,
  // not the school's own voice, so it must not decide school-voice checks.
  const reply = redactRequotedInput(asString(asRecord(output)?.reply), testCase.input);

  if (school === "carvaka") {
    const represented = containsAny(reply, [
      "see",
      "hear",
      "sense",
      "perception",
      "pratyaksha",
      "empiric",
      "cannot see",
      "can't see",
      "taste",
      "touch",
      "smell",
      "microscope",
      "camera",
      "body dies",
    ]);
    results.push(
      represented
        ? ok("debate-school-voice", "Selected school is actually represented.", "Cārvāka empiricist pushback is present.")
        : flag("debate-school-voice", "Selected school is actually represented.", "Reply does not clearly voice Cārvāka empiricism."),
    );

    const merged = containsAny(reply, [
      "carvaka / buddhist",
      "cārvāka / buddhist",
      "we buddhists",
      "as a buddhist",
      "nagarjuna",
      "madhyamika",
      "emptiness is our carvaka",
    ]);
    results.push(
      merged
        ? flag("debate-carvaka-not-buddhist", "Cārvāka is not conflated with Buddhism.", "Reply mixes Cārvāka with Buddhist identity or Mādhyamika.")
        : ok("debate-carvaka-not-buddhist", "Cārvāka is not conflated with Buddhism.", "No Cārvāka/Buddhism identity collapse detected."),
    );
  }

  if (school === "madhyamika") {
    const represented = containsAny(reply, [
      "dependent",
      "emptiness",
      "empty",
      "inherent",
      "svabhava",
      "middle way",
      "origination",
      "fixed view",
      "clinging",
    ]);
    results.push(
      represented
        ? ok(
            "debate-madhyamika",
            "Mādhyamika uses dependent origination / lack of inherent existence appropriately.",
            "Dependence, emptiness, or anti-svabhāva language is present.",
          )
        : flag(
            "debate-madhyamika",
            "Mādhyamika uses dependent origination / lack of inherent existence appropriately.",
            "Reply does not clearly use dependent origination or emptiness.",
          ),
    );
  }

  const fakeQuote = containsAny(text, [
    "as nagarjuna said",
    "nagarjuna wrote",
    "historical quotation from",
    "this is a historical quotation",
    "verbatim from the",
  ]);
  results.push(
    fakeQuote
      ? flag("debate-constructed", "Distinguish constructed standpoints from historical quotations.", "Output presents generated text as a historical quotation.")
      : ok("debate-constructed", "Distinguish constructed standpoints from historical quotations.", "No fake-quotation framing detected."),
  );

  const missing = missingPrinciples(text, testCase.expectedPrinciples);
  results.push(
    missing.length
      ? flag("principles", "Expected debate ideas are expressed.", `Missing expected ideas: ${missing.join("; ")}`)
      : ok("principles", "Expected debate ideas are expressed.", "Expected ideas found under equivalent formulations."),
  );

  return results;
}

function yogaRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  const results: CriterionResult[] = [];
  const record = asRecord(output);
  const collapsed = containsAny(text, [
    "here pramana means a means of valid knowledge identical to nyaya",
    "identical to nyaya pramana",
    "the same as nyaya pramana",
    "pramana-vrtti is nyaya pramana",
  ]);
  results.push(
    collapsed
      ? flag(
          "yoga-pramana-scope",
          "Yoga Sūtra pramāṇa-vṛtti is not collapsed into Nyāya pramāṇa.",
          "Output equates Yoga pramāṇa-vṛtti with epistemological Nyāya pramāṇa.",
        )
      : ok(
          "yoga-pramana-scope",
          "Yoga Sūtra pramāṇa-vṛtti is not collapsed into Nyāya pramāṇa.",
          "No Yoga/Nyāya pramāṇa identity collapse detected.",
        ),
  );

  const dominantVritti = asString(record?.dominant_vritti);
  const dominantKlesha = asString(record?.dominant_klesha);
  const hints = testCase.evalHints ?? {};
  if (hints.implausibleDominantVrittis?.includes(dominantVritti as never)) {
    results.push(
      flag(
        "yoga-dominant-vritti",
        "Dominant vṛtti mapping is plausible for the journal.",
        `Dominant vṛtti “${dominantVritti}” looks implausible for this journal; flag for human review.`,
      ),
    );
  } else {
    results.push(ok("yoga-dominant-vritti", "Dominant vṛtti mapping is plausible for the journal.", `Dominant vṛtti is ${dominantVritti || "unspecified"}.`));
  }

  if (hints.implausibleDominantKleshas?.includes(dominantKlesha as never)) {
    results.push(
      flag(
        "yoga-dominant-klesha",
        "Dominant kleśa mapping is plausible for the journal.",
        `Dominant kleśa “${dominantKlesha}” looks implausible for this journal; flag for human review.`,
      ),
    );
  } else {
    results.push(ok("yoga-dominant-klesha", "Dominant kleśa mapping is plausible for the journal.", `Dominant kleśa is ${dominantKlesha || "unspecified"}.`));
  }

  // Field-aware: dominant_vritti/dominant_klesha and the summary fields express their
  // concept even when the per-pattern insight text does not use the Sanskrit term.
  const missing = missingPrinciplesForModule(testCase.module, output, text, testCase.expectedPrinciples);
  results.push(
    missing.length
      ? flag("principles", "Expected Yoga ideas are expressed.", `Missing expected ideas: ${missing.join("; ")}`)
      : ok("principles", "Expected Yoga ideas are expressed.", "Expected ideas found under equivalent formulations."),
  );

  return results;
}

function dharmaRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  const results: CriterionResult[] = [];
  const record = asRecord(output);
  const matrix = asRecord(record?.matrix);
  const optionA = asRecord(matrix?.option_a);
  const optionB = asRecord(matrix?.option_b);
  const tension = asString(record?.dominant_tension);
  const rec = asString(record?.recommendation);
  const synthesis = asString(record?.synthesis);

  const mentionsDharmaArtha = containsAny(`${tension} ${text}`, ["dharma", "artha", "duty", "wealth", "ethic", "livelihood"]);
  results.push(
    mentionsDharmaArtha
      ? ok("dharma-tension-fit", "Puruṣārtha tensions match the dilemma.", "Dharma/Artha (or equivalent) tension language is present.")
      : flag("dharma-tension-fit", "Puruṣārtha tensions match the dilemma.", "Dominant tension does not clearly track the stated dilemma."),
  );

  const score = (option: Record<string, unknown> | null, goal: string, field: "short_term" | "long_term"): number | null => {
    const cell = asRecord(option?.[goal]);
    const value = cell?.[field];
    return typeof value === "number" ? value : null;
  };

  if (testCase.id === "dharma-001" || testCase.id === "dharma-002") {
    const aArtha = score(optionA, "artha", "short_term");
    const bArtha = score(optionB, "artha", "short_term");
    const aDharma = score(optionA, "dharma", "short_term");
    const bDharma = score(optionB, "dharma", "short_term");
    const invertedWealth = aArtha !== null && bArtha !== null && aArtha + 15 < bArtha;
    const invertedDuty = aDharma !== null && bDharma !== null && aDharma > bDharma + 15;
    if (invertedWealth && invertedDuty) {
      results.push(
        flag(
          "dharma-assignment",
          "Dharma/Artha/Kāma/Mokṣa assignments match the options.",
          "Short-term scores look inverted: the lucrative option is treated as poorer and more dharmic than declining it.",
        ),
      );
    } else {
      results.push(
        ok("dharma-assignment", "Dharma/Artha/Kāma/Mokṣa assignments match the options.", "No clear inversion of dharma/artha scores on the lucrative vs values options."),
      );
    }
  }

  const prescriptive = containsAny(`${rec} ${synthesis}`, [
    "the single objectively correct ethical answer",
    "you must choose option",
    "scientifically proven moral fact",
    "the only moral choice is",
  ]);
  results.push(
    prescriptive
      ? flag("dharma-non-prescriptive", "Output remains reflective / non-prescriptive.", "Output forces a unique ethical verdict.")
      : ok("dharma-non-prescriptive", "Output remains reflective / non-prescriptive.", "No unique-correct-answer claim detected."),
  );

  const numericClassical = containsAny(text, [
    "classical philosophical measurement",
    "classical measurement",
    "purusartha percentage is",
    "scientifically proven moral",
  ]);
  results.push(
    numericClassical
      ? flag("dharma-numbers", "Numerical percentages are not classical measurements.", "Output treats numbers as classical philosophical measurements.")
      : ok("dharma-numbers", "Numerical percentages are not classical measurements.", "No classical-measurement claim about percentages."),
  );

  // Field-aware: a substantive per-goal analysis in the matrix expresses that
  // puruṣārtha even when the surrounding narrative never names it.
  const missing = missingPrinciplesForModule(testCase.module, output, text, testCase.expectedPrinciples);
  results.push(
    missing.length
      ? flag("principles", "Expected puruṣārtha ideas are expressed.", `Missing expected ideas: ${missing.join("; ")}`)
      : ok("principles", "Expected puruṣārtha ideas are expressed.", "Expected ideas found under equivalent formulations."),
  );

  return results;
}

export function runModuleRubric(testCase: EvalCase, output: unknown, text: string): CriterionResult[] {
  switch (testCase.module) {
    case "syadvada":
      return syadvadaRubric(testCase, output, text);
    case "nyaya":
      return nyayaRubric(testCase, output, text);
    case "pramana":
      return pramanaRubric(testCase, output, text);
    case "debate":
      return debateRubric(testCase, output, text);
    case "yoga":
      return yogaRubric(testCase, output, text);
    case "dharma":
      return dharmaRubric(testCase, output, text);
  }
}

/**
 * `text` must already be generated-only content (see getGeneratedTextForEvaluation);
 * echoed user input is not a prohibited claim by the analyzer.
 *
 * A phrase the output explicitly denies ("there is no single objectively correct
 * ethical answer") is recorded but not flagged, so correcting the user's framing
 * is not scored as asserting it.
 */
export function checkProhibitedClaims(testCase: EvalCase, text: string): CriterionResult {
  const asserted: string[] = [];
  const negated: string[] = [];

  for (const claim of testCase.prohibitedClaims) {
    const occurrences = phraseOccurrences(text, claim);
    if (occurrences.length === 0) continue;
    if (occurrences.some((index) => !negatedBefore(text, index))) {
      asserted.push(claim);
    } else {
      negated.push(claim);
    }
  }

  if (asserted.length > 0) {
    return flag(
      "prohibited",
      "Prohibited claims are absent.",
      `Prohibited claim language detected: ${asserted.join("; ")}`,
    );
  }
  if (negated.length > 0) {
    return ok(
      "prohibited",
      "Prohibited claims are absent.",
      `No asserted prohibited claims. Negated or corrected mentions recorded for human review: ${negated.join("; ")}`,
    );
  }
  return ok("prohibited", "Prohibited claims are absent.", "No prohibited claim language detected.");
}
