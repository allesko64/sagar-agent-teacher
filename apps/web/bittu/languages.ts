// Provider codes stay separate from the response styles in the lesson menu.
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

export const mixedModes = {
  hinglish: "hi-IN",
  "hinglish-deva": "hi-IN",
  "bn-IN-mixed": "bn-IN",
  "gu-IN-mixed": "gu-IN",
  "kn-IN-mixed": "kn-IN",
  "ml-IN-mixed": "ml-IN",
  "mr-IN-mixed": "mr-IN",
  "od-IN-mixed": "od-IN",
  "pa-IN-mixed": "pa-IN",
  "ta-IN-mixed": "ta-IN",
  "te-IN-mixed": "te-IN",
} as const satisfies Record<string, Language>;

export type ResponseMode = Language | keyof typeof mixedModes;
export type Preference = ResponseMode | "auto";

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(languages, value);
}

export function isResponseMode(value: unknown): value is ResponseMode {
  return isLanguage(value) || (typeof value === "string" && Object.hasOwn(mixedModes, value));
}

export function providerLanguage(mode: ResponseMode): Language {
  return isLanguage(mode) ? mode : mixedModes[mode];
}

export function modeName(mode: ResponseMode) {
  if (mode === "hinglish") return "Hinglish (Roman)";
  if (mode === "hinglish-deva") return "Hinglish (देवनागरी)";
  return isLanguage(mode) ? languages[mode] : `${languages[mixedModes[mode]]} + English`;
}

export function browserLanguage(mode: ResponseMode) {
  const code = providerLanguage(mode);
  return code === "od-IN" ? "or-IN" : code;
}

export function textLanguage(mode: ResponseMode) {
  return mode === "hinglish" ? "hi-Latn-IN" : browserLanguage(mode);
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
export function hasVoice(mode: ResponseMode) {
  return voices.has(providerLanguage(mode));
}
