const $ = (id) => document.getElementById(id);
const micBtn = $("micBtn");
const answerMicBtn = $("answerMicBtn");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let currentTranscript = "";
let currentQuestion = 0;
let answers = [];
let lastSpoken = "";
let retries = 0;
let demoTimer = null;

const questions = [
  { text: "నాటు వేసి ఎన్ని రోజులైంది?", options: ["15–30 రోజులు", "30–60 రోజులు", "60 రోజులకు పైగా", "తెలియదు"] },
  { text: "ఈ వారం వర్షం పడిందా?", options: ["అవును", "కాదు", "కొద్దిగా"] },
  { text: "ఆకు వెనుక చిన్న పురుగులు కనిపిస్తున్నాయా?", options: ["అవును", "కాదు", "గమనించలేదు"] }
];

const symptomData = {
  curled: {
    title: "ఆకు ముడత లేదా పురుగు సమస్య అయి ఉండొచ్చు",
    description: "ఆకులు ముడుచుకోవడం పురుగులు, వైరస్ లేదా వాతావరణ ఒత్తిడి వంటి కారణాల వల్ల కనిపించవచ్చు. లక్షణాలను దగ్గరగా పరిశీలించడం అవసరం.",
    advice: "ఆకుల వెనుక భాగాన్ని పరిశీలించండి. ఎక్కువగా ప్రభావితమైన మొక్కలను గుర్తించండి. వీలైతే స్పష్టమైన ఆకుల ఫోటోతో స్థానిక వ్యవసాయ అధికారిని సంప్రదించండి."
  },
  yellow: {
    title: "పోషక లోపం లేదా వేర్ల సమస్య అయి ఉండొచ్చు",
    description: "ఆకులు పసుపు రంగులోకి మారడం నీటి నిల్వ, వేర్ల సమస్యలు, పోషక లోపం లేదా ఇతర కారణాలతో రావచ్చు.",
    advice: "పొలంలో నీరు నిలిచిందో చూడండి. కొత్త ఆకులా, పాత ఆకులా పసుపు అవుతున్నాయో గమనించి వ్యవసాయ అధికారికి వివరించండి."
  },
  spots: {
    title: "ఆకు మచ్చ తెగులు అయి ఉండొచ్చు",
    description: "నల్లటి లేదా గోధుమ మచ్చలు కొన్ని శిలీంధ్ర లేదా బ్యాక్టీరియా సమస్యలతో సంబంధం ఉండవచ్చు. లక్షణం ఒక్కటితో ఖచ్చితంగా చెప్పలేం.",
    advice: "మచ్చలున్న ఆకులను గమనించండి. పొలంలో గాలి, నీటి పారుదల బాగుండేలా చూడండి. ఆకుల ఫోటోతో నిపుణుడి సలహా తీసుకోండి."
  },
  powder: {
    title: "బూజు తెగులు అయి ఉండొచ్చు",
    description: "ఆకులపై తెల్లటి పొడి లాంటి పొర కొన్ని బూజు సంబంధిత సమస్యల్లో కనిపించవచ్చు. ఇతర కారణాలనూ పరిశీలించాలి.",
    advice: "ఆకుల రెండు వైపులా పరిశీలించండి. సమస్య ఎంత విస్తరించిందో నమోదు చేసి స్థానిక వ్యవసాయ అధికారిని సంప్రదించండి."
  },
  wilting: {
    title: "వేరు లేదా నీటి ఒత్తిడి సమస్య అయి ఉండొచ్చు",
    description: "మొక్క వాడిపోవడం నీటి కొరత, నీరు నిలవడం, వేరు తెగుళ్లు లేదా ఇతర కారణాల వల్ల రావచ్చు.",
    advice: "మట్టిలో తేమను, నీటి పారుదలను పరిశీలించండి. కొన్ని మొక్కలకేనా లేదా మొత్తం పొలానికా సమస్య ఉందో గుర్తించండి."
  },
  insects: {
    title: "పురుగు దాడి అయి ఉండొచ్చు",
    description: "చిన్న పురుగులు ఆకుల రసం పీల్చడం లేదా ఆకులను దెబ్బతీయడం వల్ల ముడతలు, రంగు మార్పులు రావచ్చు.",
    advice: "ఆకుల వెనుక భాగాన్ని పరిశీలించి పురుగుల సంఖ్యను గమనించండి. సరైన పురుగును గుర్తించకుండా మందు వాడకండి."
  }
};

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.remove("hidden");
  setTimeout(() => $("toast").classList.add("hidden"), 3000);
}
function speak(text) {
  lastSpoken = text;
  if (!("speechSynthesis" in window)) { toast("ఈ బ్రౌజర్‌లో వాయిస్ ప్లేబ్యాక్ అందుబాటులో లేదు."); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "te-IN";
  utterance.rate = 0.88;
  window.speechSynthesis.speak(utterance);
}
function showFallback() {
  $("fallbackCard").classList.remove("hidden");
  $("voiceSubtitle").textContent = "మాట్లాడటం కుదరకపోతే చిత్రాన్ని ఎంచుకోండి";
}
function startListening(target = "problem") {
  if (!SpeechRecognition) {
    toast("ఈ బ్రౌజర్‌లో తెలుగు voice recognition అందుబాటులో లేదు. చిత్ర ఎంపిక లేదా Demo వాడండి.");
    showFallback();
    return;
  }
  try {
    recognition = new SpeechRecognition();
    recognition.lang = "te-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      $("voiceOrb").classList.add("listening");
      $("voiceTitle").textContent = "వింటున్నాను…";
      $("voiceSubtitle").textContent = "మీరు మాట్లాడండి";
    };
    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      if (target === "problem") {
        currentTranscript = text;
        $("transcriptText").textContent = text;
        $("confirmRow").classList.remove("hidden");
        $("voiceTitle").textContent = "మీ మాటలు విన్నాను";
        $("voiceSubtitle").textContent = "సరిగ్గా అర్థమైందో నిర్ధారించండి";
        speak("Meeru cheppindi " + text + ". Sarena?");
      } else {
        $("answerTranscript").textContent = "మీ సమాధానం: " + text;
        handleAnswer(text);
      }
    };
    recognition.onerror = (event) => {
      $("voiceOrb").classList.remove("listening");
      retries++;
      if (retries <= 2) {
        $("voiceSubtitle").textContent = "సబ్దం ఎక్కువగా ఉంది. మళ్లీ ప్రయత్నించండి.";
        speak("Sabdam ekkuva undi. Dayachesi malli cheppandi, phone ni daggaraga pettandi.");
      } else showFallback();
    };
    recognition.onend = () => $("voiceOrb").classList.remove("listening");
    recognition.start();
  } catch (e) {
    toast("మైక్ ప్రారంభం కాలేదు. Browser permission తనిఖీ చేయండి.");
    showFallback();
  }
}
function showQuestion() {
  $("questionCard").classList.remove("hidden");
  $("questionStep").textContent = `ప్రశ్న ${currentQuestion + 1} / 3`;
  $("questionText").textContent = questions[currentQuestion].text;
  $("answerTranscript").textContent = "";
  const options = $("answerOptions");
  options.innerHTML = "";
  questions[currentQuestion].options.forEach(option => {
    const button = document.createElement("button");
    button.className = "answer-option";
    button.type = "button";
    button.textContent = option;
    button.addEventListener("click", () => handleAnswer(option));
    options.appendChild(button);
  });
}
function handleAnswer(answer) {
  answers[currentQuestion] = answer;
  currentQuestion++;
  if (currentQuestion < questions.length) showQuestion();
  else {
    $("questionCard").classList.add("hidden");
    showResult("curled");
  }
}
function showResult(type) {
  const data = symptomData[type] || symptomData.curled;
  $("resultTitle").textContent = data.title;
  $("resultDescription").textContent = data.description;
  $("resultAdvice").textContent = data.advice;
  $("resultCard").classList.remove("hidden");
  $("fallbackCard").classList.add("hidden");
  $("voiceTitle").textContent = "మీకు సమాచారం సిద్ధంగా ఉంది";
  const full = data.title + ". " + data.description + " " + data.advice + " Pedda nashtam ayite, daggara agriculture officer ni kalavandi.";
  speak(full);
}
function resetApp() {
  currentQuestion = 0; answers = []; currentTranscript = ""; retries = 0;
  $("questionCard").classList.add("hidden");
  $("resultCard").classList.add("hidden");
  $("fallbackCard").classList.add("hidden");
  $("confirmRow").classList.add("hidden");
  $("transcriptText").textContent = "ఇక్కడ మీ మాటలు కనిపిస్తాయి…";
  $("voiceTitle").textContent = "మాట్లాడండి";
  $("voiceSubtitle").textContent = "మైక్ బటన్ నొక్కి మీ సమస్య చెప్పండి";
}
micBtn.addEventListener("click", () => startListening("problem"));
answerMicBtn.addEventListener("click", () => startListening("answer"));
$("yesBtn").addEventListener("click", () => { currentQuestion = 0; showQuestion(); speak(questions[0].text); });
$("noBtn").addEventListener("click", () => {
  currentTranscript = ""; $("transcriptText").textContent = "మళ్లీ మీ సమస్య చెప్పండి…";
  $("confirmRow").classList.add("hidden"); retries = 0; startListening("problem");
});
$("replayBtn").addEventListener("click", () => speak(lastSpoken));
$("restartBtn").addEventListener("click", resetApp);
$("whatsappBtn").addEventListener("click", () => {
  const text = `${$("resultTitle").textContent}\n${$("resultDescription").textContent}\n${$("resultAdvice").textContent}\nగమనిక: ఇది ప్రాథమిక డెమో సమాచారం మాత్రమే. వ్యవసాయ అధికారిని సంప్రదించండి.`;
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
});
$("symptomGrid").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-symptom]");
  if (button) showResult(button.dataset.symptom);
});
$("demoBtn").addEventListener("click", () => {
  resetApp();
  $("transcriptText").textContent = "మిరప ఆకులు ముడుచుకుంటున్నాయి, చిన్న పురుగులు కనిపిస్తున్నాయి.";
  $("confirmRow").classList.remove("hidden");
  $("voiceTitle").textContent = "Demo conversation";
  speak("Namaskaram. Mee pantalo emi samasya? Mirapa aakulu curl avtunnaya?");
  toast("డెమో ప్రారంభమైంది. అవును నొక్కి కొనసాగించండి.");
});
$("yesBtn").addEventListener("click", () => {
  currentQuestion = 0;
  showQuestion();
  speak(questions[0].text);
});
