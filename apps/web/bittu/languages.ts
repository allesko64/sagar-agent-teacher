// Provider codes are shared by speech recognition, translation and the language menu.
export const languages = {
  "en-IN": "English",
  "as-IN": "Assamese",
  "bn-IN": "Bengali",
  "brx-IN": "Bodo",
  "doi-IN": "Dogri",
  "gu-IN": "Gujarati",
  "hi-IN": "Hindi",
  "kn-IN": "Kannada",
  "ks-IN": "Kashmiri",
  "kok-IN": "Konkani",
  "mai-IN": "Maithili",
  "ml-IN": "Malayalam",
  "mni-IN": "Manipuri",
  "mr-IN": "Marathi",
  "ne-IN": "Nepali",
  "od-IN": "Odia",
  "pa-IN": "Punjabi",
  "sa-IN": "Sanskrit",
  "sat-IN": "Santali",
  "sd-IN": "Sindhi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "ur-IN": "Urdu",
} as const;

export type Language = keyof typeof languages;
export type Preference = Language | "auto";

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(languages, value);
}

export function browserLanguage(code: Language) {
  return code === "od-IN" ? "or-IN" : code;
}

export function detectedLanguage(value: unknown): Language {
  if (value === "or-IN") return "od-IN";
  return isLanguage(value) ? value : "en-IN";
}

// Bulbul has a smaller language set than Saaras and Translate.
const voices = new Set<Language>([
  "en-IN",
  "hi-IN",
  "bn-IN",
  "ta-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "gu-IN",
  "pa-IN",
  "od-IN",
]);
export function hasVoice(language: Language) {
  return voices.has(language);
}
