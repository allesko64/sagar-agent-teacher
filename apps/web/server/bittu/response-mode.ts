import { isResponseMode, type Language, type ResponseMode } from "../../bittu/languages";

// Saaras reports a base language even when codemix preserves words in both scripts.
// Require a word, not just a variable like i or n, before inferring an English mix.
const englishWord = /[a-z]{2,}/i;
const devanagari = /\p{Script=Devanagari}/u;
const hindiWord =
  /(?:^|[^\p{L}\p{M}])(?:हर|बार|जब|तक|को|में|से|है|हैं|करो|करना|होगा|बढ़ाओ|नहीं)(?![\p{L}\p{M}])/u;
const romanHindi =
  /\b(?:karo|karna|karke|karte|karenge|karoge|hoga|hoti|hota|hai|hain|nahi|nahin|jab|tak|badhao|badhana|ghatao|chalao|rukega|roko|chahiye|har baar|har bar|ke liye)\b/i;
const programmingWord =
  /\b(?:loop|while|for|repeat|counter|count|condition|stop|increment|decrement|iteration|update|check|print|value|number|start|end|step|return|break|code|change|add|subtract|less|greater|equal|odd|even|skip|run|zero|one|two)\b/i;

export function speechMode(language: Language, text: string): ResponseMode {
  if (!englishWord.test(text)) return language;
  if (language === "hi-IN" || language === "en-IN") {
    if (devanagari.test(text) && (language === "hi-IN" || hindiWord.test(text))) return "hinglish-deva";
    if (!devanagari.test(text) && romanHindi.test(text) && programmingWord.test(text)) return "hinglish";
    return language;
  }
  if (!/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text)) return language;
  const mixed = `${language}-mixed`;
  return isResponseMode(mixed) ? mixed : language;
}
