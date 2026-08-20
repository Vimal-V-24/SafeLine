/**
 * Very deliberately simple, explainable risk scoring — not a black box.
 * A counselor or admin should be able to read this file and understand
 * exactly why a message was flagged. This is NOT a clinical diagnostic
 * tool; it is a triage filter whose only job is: "should this go straight
 * to a human, right now, instead of a generic chatbot reply?"
 *
 * Phrases are grouped by risk tier. HIGH tier phrases trigger immediate
 * escalation on their own. MODERATE tier phrases contribute to a score;
 * enough of them together also escalate.
 */

const HIGH_RISK_PHRASES = [
  'kill myself',
  'end my life',
  'suicide',
  'want to die',
  "don't want to be alive",
  'no reason to live',
  'better off without me',
  'hurt myself',
  'self harm',
];

const MODERATE_RISK_PHRASES = [
  'hopeless',
  'worthless',
  'can\'t go on',
  "can't take it anymore",
  'give up',
  'no one would notice',
  'trapped',
  'burden to everyone',
  'nothing matters',
];

function normalize(text) {
  return String(text).toLowerCase();
}

/**
 * @param {string} text - the student's free-text check-in
 * @returns {{level: 'high'|'moderate'|'low', matched: string[]}}
 */
function assessRisk(text) {
  const normalized = normalize(text);
  const matched = [];

  for (const phrase of HIGH_RISK_PHRASES) {
    if (normalized.includes(phrase)) matched.push(phrase);
  }
  if (matched.length > 0) {
    return { level: 'high', matched };
  }

  const moderateMatches = MODERATE_RISK_PHRASES.filter((p) => normalized.includes(p));
  if (moderateMatches.length >= 2) {
    return { level: 'moderate', matched: moderateMatches };
  }

  return { level: 'low', matched: [] };
}

module.exports = { assessRisk };
