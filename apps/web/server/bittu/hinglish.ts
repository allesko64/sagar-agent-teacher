import { dialogue, loopDialogue, loopPrompts } from "./prompts";

// The Roman and Devanagari versions say the same thing. Playback always uses
// the latter. Keep variables, bounds and programming vocabulary in Latin script.
const lines = new Map<string, [roman: string, devanagari: string]>();
function add(english: string, roman: string, devanagari: string) {
  lines.set(english.trim(), [roman, devanagari]);
}

const [shells, down, even] = loopDialogue;
add(
  shells.problem,
  "Bittu ko exactly n shells collect karna sikhao, 0 se n − 1 tak.",
  "बिट्टू को exactly n shells collect करना सिखाओ, 0 से n − 1 तक।",
);
add(
  shells.opening,
  "Loop ek step ko kaise repeat karta hai? Mujhe kaise pata chalega ki kab rukna hai?",
  "Loop एक step को कैसे repeat करता है? मुझे कैसे पता चलेगा कि कब रुकना है?",
);
add(
  shells.update[0],
  "Mere bag mein toh sirf zero waale shells aa rahe hain.",
  "मेरे bag में तो सिर्फ़ zero वाले shells आ रहे हैं।",
);
add(
  shells.update[1],
  "Pehle shell ka number change hi nahi ho raha.",
  "पहले shell का number change ही नहीं हो रहा।",
);
add(
  shells.boundary[0],
  "Mujhe teen shells chahiye the, par chaar mil gaye.",
  "मुझे तीन shells चाहिए थे, पर चार मिल गए।",
);
add(
  shells.boundary[1],
  "n = 0 ke liye trace karo. Kya mujhe koi shell lena chahiye?",
  "n = 0 के लिए trace करो। क्या मुझे कोई shell लेना चाहिए?",
);

add(
  down.problem,
  "Bittu ko n se 1 tak countdown karna sikhao. Zero ko include mat karna.",
  "बिट्टू को n से 1 तक countdown करना सिखाओ। Zero को include मत करना।",
);
add(
  down.opening,
  "Loop se countdown kaise karun? Aur kab rukna chahiye?",
  "Loop से countdown कैसे करूँ? और कब रुकना चाहिए?",
);
add(
  down.update[0],
  "Mera countdown pehle number pe hi atak gaya.",
  "मेरा countdown पहले number पे ही अटक गया।",
);
add(down.update[1], "Har baar n hi print ho raha hai.", "हर बार n ही print हो रहा है।");
add(
  down.boundary[0],
  "Mere countdown mein zero bhi print ho raha hai.",
  "मेरे countdown में zero भी print हो रहा है।",
);
add(
  down.boundary[1],
  "Ek print karne ke baad last step ko trace karo.",
  "एक print करने के बाद last step को trace करो।",
);

add(
  even.problem,
  "Bittu ko 0 se shuru karke n se chhote even numbers collect karna sikhao.",
  "बिट्टू को 0 से शुरू करके n से छोटे even numbers collect करना सिखाओ।",
);
add(
  even.opening,
  "Loop mein odd numbers kaise skip karun aur sahi time pe kaise rukun?",
  "Loop में odd numbers कैसे skip करूँ और सही time पे कैसे रुकूँ?",
);
add(even.update[0], "Meri list mein odd numbers bhi aa rahe hain.", "मेरी list में odd numbers भी आ रहे हैं।");
add(even.update[1], "Zero ke baad do ki jagah ek aa raha hai.", "Zero के बाद दो की जगह एक आ रहा है।");
add(
  even.boundary[0],
  "Jab n chhe hai, toh meri list mein chhe bhi aa jaata hai.",
  "जब n छह है, तो मेरी list में छह भी आ जाता है।",
);
add(
  even.boundary[1],
  "n = 4 ke liye last comparison trace karo.",
  "n = 4 के लिए last comparison trace करो।",
);

const [counter, boundary, start, direction] = loopPrompts(0).questions;
add(start.ask, "Meri first value missing hai.", "मेरी first value missing है।");
add(
  start.hint,
  "Meri starting value ko pehle required number se compare karo.",
  "मेरी starting value को पहले required number से compare करो।",
);
add(direction.ask, "Numbers mere target se door ja rahe hain.", "Numbers मेरे target से दूर जा रहे हैं।");
add(direction.hint, "Meri list ki second value trace karo.", "मेरी list की second value trace करो।");
add(counter.label, "Counter ka update", "Counter का update");
add(boundary.label, "Rukne ki condition", "रुकने की condition");
add(start.label, "Shuru ki value", "शुरू की value");
add(direction.label, "Update ki direction", "Update की direction");

add(dialogue.first, "Maine tumhara idea try kiya.", "मैंने तुम्हारा idea try किया।");
add(
  dialogue.changed,
  "Maine woh change kar diya. Ab ye version dekho.",
  "मैंने वो change कर दिया। अब ये version देखो।",
);
add(dialogue.missing, "Main abhi bhi is version pe atka hoon.", "मैं अभी भी इस version पे अटका हूँ।");
add(
  dialogue.why,
  "Aisa kyun hua? Mujhe kya change karna chahiye?",
  "ऐसा क्यों हुआ? मुझे क्या change करना चाहिए?",
);
add(
  dialogue.example,
  "Galti kahaan ho rahi hai aur main kya change karun?",
  "गलती कहाँ हो रही है और मैं क्या change करूँ?",
);
add(
  dialogue.walkthrough,
  "Ek chhote example se samjhaoge ki galti kahaan hai aur use kaise fix karun?",
  "एक छोटे example से समझाओगे कि गलती कहाँ है और उसे कैसे fix करूँ?",
);
add(
  dialogue.exact,
  "Exact mistake kya hai, uska kya asar padta hai aur main uski jagah kya likhun?",
  "Exact mistake क्या है, उसका क्या असर पड़ता है और मैं उसकी जगह क्या लिखूँ?",
);
add(
  dialogue.pass,
  "Maine code run kiya aur saare checks pass ho gaye! Mujhe sikhane ke liye thanks!",
  "मैंने code run किया और सारे checks pass हो गए! मुझे सिखाने के लिए thanks!",
);
add(
  dialogue.retry,
  "Phir se try karte hain. Is baar samjhao ki bug kya hai, kyun aata hai aur use kaise fix karein.",
  "फिर से try करते हैं। इस बार समझाओ कि bug क्या है, क्यों आता है और उसे कैसे fix करें।",
);
add(dialogue.gaps.opening, "Samjhao ki loop kab rukta hai", "समझाओ कि loop कब रुकता है");
add(dialogue.gaps.reason, "Samjhao ki bug kyun aata hai", "समझाओ कि bug क्यों आता है");
add(dialogue.gaps.tests, "Fix ke baad code check karo", "Fix के बाद code check करो");
add(
  dialogue.gaps.score,
  "Explanation aur fix ko thoda aur clear karo",
  "Explanation और fix को थोड़ा और clear करो",
);

// The engine combines an intro, a question or hint, and an optional follow-up.
export function hinglishLine(text: string, mode: "hinglish" | "hinglish-deva") {
  const intro = [dialogue.first, dialogue.changed, dialogue.missing].find((s) => text.startsWith(s));
  const followUp = [dialogue.why, dialogue.example].find((s) => text.endsWith(` ${s}`));
  const body = text.slice(intro?.length ?? 0, followUp ? -followUp.length : undefined);
  const parts = [intro, body, followUp].flatMap((s) => (s ? [lines.get(s.trim())] : []));
  if (parts.some((part) => !part)) return undefined;
  return parts.map((part) => part?.[mode === "hinglish" ? 0 : 1]).join(" ");
}
