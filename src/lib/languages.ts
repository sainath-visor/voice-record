const soon = (code: string, name: string) => ({ code, label: `${name} (to be released soon)`, ready: false });

export const LANGUAGES = [
  { code: "en-IN", label: "English (India), Hinglish", ready: true },
  { code: "hi-IN", label: "हिन्दी (Hindi)", ready: true },
  soon("mr-IN", "मराठी"), soon("bn-IN", "বাংলা"), soon("ta-IN", "தமிழ்"), soon("te-IN", "తెలుగు"),
  soon("kn-IN", "ಕನ್ನಡ"), soon("ml-IN", "മലയാളം"), soon("gu-IN", "ગુજરાતી"), soon("pa-IN", "ਪੰਜਾਬੀ"),
];
