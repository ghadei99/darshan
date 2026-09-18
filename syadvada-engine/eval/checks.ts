import { getEvaluationHaystack, getGeneratedTextForEvaluation } from "./extract";
import { checkProhibitedClaims, runModuleRubric } from "./rubrics";
import { checkArchiveTerms, checkStructure } from "./structure";
import type { ContentEvaluation, CriterionResult, EvalCase, EvalVerdict } from "./types";

export { containsPhrase, flattenOutput, foldText } from "./text";
export { principleExpressed } from "./principles";
export { generatedTextFields, getEvaluationHaystack, getGeneratedTextForEvaluation } from "./extract";

function groupVerdict(results: CriterionResult[]): EvalVerdict {
  if (results.some((item) => item.verdict === "error")) return "error";
  if (results.some((item) => item.verdict === "flag_for_review")) return "flag_for_review";
  return "pass";
}

export function evaluateCase(testCase: EvalCase, output: unknown): ContentEvaluation {
  /**
   * Philosophical checks read generated analyzer content only. Response types
   * that echo the user's input (statement / claim / journal / dilemma /
   * option_a / option_b) must not be able to satisfy an expected principle or
   * trip a prohibited claim. Structural checks below still receive the complete
   * response object.
   *
   * Two haystacks, deliberately different:
   *  - `text` (unredacted generated content) feeds module rubrics and expected-
   *    principle checks. A reply that quotes the user's framing en route to its
   *    own response is still engaging with the concept — redacting that quote
   *    would delete real content (e.g. a Mādhyamika reply that opens by quoting
   *    the challenger's "arise dependently" before responding must not lose the
   *    word "dependent" just because the user's message also contained it).
   *  - `prohibitedText` additionally redacts verbatim/paraphrased requotes of the
   *    user's input, and is used only for prohibited-claim checks: quoting the
   *    user's own bait phrase must never be scored as the analyzer asserting it.
   */
  const text = getGeneratedTextForEvaluation(testCase.module, output);
  const prohibitedText = getEvaluationHaystack(testCase.module, output, testCase.input);
  const dataset = [checkArchiveTerms(testCase)];
  const structural = checkStructure(testCase, output);

  /**
   * Every module has a rubric, and each rubric emits its own "principles"
   * criterion, so `required_principle` needs no separate handling here.
   */
  const philosophical = [
    ...runModuleRubric(testCase, output, text),
    checkProhibitedClaims(testCase, prohibitedText),
  ];

  const criteria = [...dataset, ...structural, ...philosophical];
  const flags = criteria
    .filter((item) => item.verdict === "flag_for_review" || item.verdict === "error")
    .map((item) => item.detail);

  const structuralVerdict = groupVerdict(structural);
  const philosophicalVerdict = groupVerdict(philosophical);
  const contentVerdict: "pass" | "flag_for_review" =
    [structuralVerdict, philosophicalVerdict, groupVerdict(dataset)].includes("flag_for_review")
      ? "flag_for_review"
      : "pass";

  return {
    structural,
    philosophical,
    dataset,
    structuralVerdict,
    philosophicalVerdict,
    contentVerdict,
    criteria,
    flags,
  };
}
