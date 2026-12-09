"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Mic, RotateCcw, Volume2, X } from "lucide-react";
import { normalizeAnswer } from "@/lib/data/curriculum";
import type { Exercise } from "@/lib/types";
type RecognitionResult = { results: Array<Array<{ transcript: string }>> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  onresult: ((event: RecognitionResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
export function speakRussian(text: string) {
  if (
    typeof window.speechSynthesis?.speak !== "function" ||
    typeof SpeechSynthesisUtterance === "undefined"
  )
    return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ru-RU";
  utterance.rate = 0.82;
  window.speechSynthesis.speak(utterance);
  return true;
}
export function DemoAudio({
  text,
  label = "Play demo audio",
}: {
  text: string;
  label?: string;
}) {
  const [message, setMessage] = useState("");
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn-secondary !min-h-10 !px-3"
        onClick={() =>
          setMessage(
            speakRussian(text)
              ? ""
              : "Browser speech is unavailable on this device.",
          )
        }
        aria-label={label}
      >
        <Volume2 size={18} />
        <span className="text-xs">Demo audio</span>
      </button>
      {message && <span className="text-xs text-brown">{message}</span>}
    </span>
  );
}
export function ExercisePlayer({
  exercise,
  onChecked,
}: {
  exercise: Exercise;
  onChecked: (correct: boolean, answer: string) => void;
}) {
  const [selection, setSelection] = useState<number | string>("");
  const [text, setText] = useState("");
  const [built, setBuilt] = useState<string[]>([]);
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [left, setLeft] = useState("");
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechMessage, setSpeechMessage] = useState("");
  const recognition = useRef<Recognition | null>(null);
  useEffect(() => {
    setSelection("");
    setText("");
    setBuilt([]);
    setMatches({});
    setLeft("");
    setChecked(false);
    setCorrect(false);
    setSpeechMessage("");
  }, [exercise.id]);
  const RecognitionAPI =
    typeof window !== "undefined"
      ? ((window as RecognitionWindow).SpeechRecognition ??
        (window as RecognitionWindow).webkitSpeechRecognition)
      : undefined;
  const options = useMemo(
    () => (exercise.pairs ? [...exercise.pairs].reverse() : []),
    [exercise.pairs],
  );
  function startRecognition() {
    if (!RecognitionAPI) {
      setSpeechMessage(
        "Speech recognition is unavailable here. Type the phrase for a wording check instead.",
      );
      return;
    }
    const instance = new RecognitionAPI();
    recognition.current = instance;
    instance.lang = "ru-RU";
    instance.interimResults = false;
    instance.maxAlternatives = 1;
    instance.onresult = (event) => {
      setText(event.results[0]?.[0]?.transcript ?? "");
      setSpeechMessage("Speech captured. Check the transcript, then submit.");
    };
    instance.onerror = () => {
      setSpeechMessage(
        "Microphone recognition failed. You can type the phrase instead.",
      );
      setListening(false);
    };
    instance.onend = () => setListening(false);
    setListening(true);
    setSpeechMessage("Listening… speak clearly.");
    instance.start();
  }
  function answerValue(): string | number | Record<string, string> {
    if (exercise.type === "matching") return matches;
    if (exercise.type === "sentence-building") return built.join(" ");
    if (["multiple-choice", "listening", "reading"].includes(exercise.type))
      return Number(selection);
    return text;
  }
  function canCheck() {
    if (exercise.type === "matching")
      return Object.keys(matches).length === (exercise.pairs?.length ?? 0);
    if (exercise.type === "sentence-building") return built.length > 0;
    if (["multiple-choice", "listening", "reading"].includes(exercise.type))
      return selection !== "";
    return text.trim().length > 0;
  }
  function check() {
    if (!canCheck() || checked) return;
    let isCorrect = false;
    let shown = "";
    if (exercise.type === "matching") {
      isCorrect = Boolean(
        exercise.pairs?.every((pair) => matches[pair.left] === pair.right),
      );
      shown = JSON.stringify(matches);
    } else if (exercise.type === "sentence-building") {
      shown = built.join(" ");
      isCorrect =
        normalizeAnswer(shown) === normalizeAnswer(String(exercise.answer));
    } else if (
      ["multiple-choice", "listening", "reading"].includes(exercise.type)
    ) {
      isCorrect = Number(selection) === exercise.answer;
      shown = String(selection);
    } else {
      shown = text.trim();
      const accepted = exercise.accepted ?? [String(exercise.answer ?? "")];
      isCorrect = accepted.some(
        (answer) => normalizeAnswer(answer) === normalizeAnswer(shown),
      );
    }
    setCorrect(isCorrect);
    setChecked(true);
    onChecked(isCorrect, shown);
  }
  function correctAnswer() {
    if (exercise.type === "matching")
      return exercise.pairs?.map((p) => `${p.left} = ${p.right}`).join(" · ");
    if (
      ["multiple-choice", "listening", "reading"].includes(exercise.type) &&
      typeof exercise.answer === "number"
    )
      return exercise.options?.[exercise.answer];
    return String(
      exercise.answer ?? exercise.accepted?.[0] ?? exercise.speech ?? "",
    );
  }
  return (
    <section className="lesson-enter" aria-labelledby="exercise-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="eyebrow">{exercise.type.replace("-", " ")}</span>
        {exercise.speech && exercise.type !== "speaking" && (
          <DemoAudio text={exercise.speech} />
        )}
      </div>
      {exercise.text && (
        <blockquote className="mt-5 rounded-2xl bg-beige/55 p-5 text-xl leading-relaxed">
          {exercise.text}
        </blockquote>
      )}
      <h2
        id="exercise-title"
        className="mt-4 font-display text-2xl font-bold sm:text-3xl"
      >
        {exercise.prompt}
      </h2>
      <p className="mt-2 text-brown">{exercise.instruction}</p>
      <div className="mt-7">
        {["multiple-choice", "listening", "reading"].includes(
          exercise.type,
        ) && (
          <div className="grid gap-3">
            {exercise.options?.map((option, index) => (
              <button
                type="button"
                key={option}
                disabled={checked}
                aria-pressed={selection === index}
                onClick={() => setSelection(index)}
                className={`min-h-14 rounded-2xl border-2 p-4 text-left font-bold transition ${selection === index ? "border-ink bg-sky/60" : "border-ink/10 bg-white hover:border-ink/35"}`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        {["translation", "typed", "missing-word", "alphabet"].includes(
          exercise.type,
        ) && (
          <div>
            <label htmlFor={`answer-${exercise.id}`} className="sr-only">
              Your answer
            </label>
            <input
              id={`answer-${exercise.id}`}
              className="input text-xl"
              value={text}
              disabled={checked}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") check();
              }}
              autoCapitalize="none"
              autoComplete="off"
            />
          </div>
        )}
        {exercise.type === "sentence-building" && (
          <>
            <div className="min-h-20 rounded-2xl border-2 border-dashed border-ink/20 bg-white p-4">
              <div className="flex flex-wrap gap-2">
                {built.length ? (
                  built.map((word, index) => (
                    <button
                      type="button"
                      disabled={checked}
                      key={`${word}-${index}`}
                      onClick={() =>
                        setBuilt((b) => b.filter((_, i) => i !== index))
                      }
                      className="rounded-xl bg-sky px-3 py-2 font-bold"
                      aria-label={`Remove ${word}`}
                    >
                      {word}
                    </button>
                  ))
                ) : (
                  <span className="text-ink/45">
                    Your sentence appears here
                  </span>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {exercise.words?.map((word, index) => (
                <button
                  type="button"
                  disabled={
                    checked ||
                    built.filter((w) => w === word).length >=
                      (exercise.words?.filter((w) => w === word).length ?? 0)
                  }
                  key={`${word}-${index}`}
                  onClick={() => setBuilt((b) => [...b, word])}
                  className="min-h-12 rounded-xl border border-ink/20 bg-beige/60 px-4 font-bold hover:bg-beige"
                >
                  {word}
                </button>
              ))}
            </div>
            {built.length > 0 && !checked && (
              <button
                type="button"
                onClick={() => setBuilt([])}
                className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold"
              >
                <RotateCcw size={16} />
                Clear sentence
              </button>
            )}
          </>
        )}
        {exercise.type === "matching" && (
          <div className="grid grid-cols-2 gap-3 sm:gap-8">
            <div className="space-y-3">
              {exercise.pairs?.map((pair) => (
                <button
                  type="button"
                  key={pair.left}
                  disabled={checked || Boolean(matches[pair.left])}
                  onClick={() => setLeft(pair.left)}
                  className={`min-h-14 w-full rounded-xl border-2 p-3 text-left font-bold ${left === pair.left ? "border-ink bg-blush" : "border-ink/10 bg-white"}`}
                >
                  {pair.left}
                </button>
              ))}
            </div>
            <div className="space-y-3">
              {options.map((pair) => {
                const matchedBy = Object.entries(matches).find(
                  ([, right]) => right === pair.right,
                )?.[0];
                return (
                  <button
                    type="button"
                    key={pair.right}
                    disabled={checked || Boolean(matchedBy) || !left}
                    onClick={() => {
                      if (!left) return;
                      setMatches((m) => ({ ...m, [left]: pair.right }));
                      setLeft("");
                    }}
                    className={`min-h-14 w-full rounded-xl border-2 p-3 text-left font-bold ${matchedBy ? "border-ink/10 bg-sage" : "border-ink/10 bg-white"}`}
                  >
                    {pair.right}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {exercise.type === "speaking" && (
          <div className="rounded-2xl bg-lavender/40 p-5">
            <p className="text-2xl font-bold">{exercise.speech}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <DemoAudio text={exercise.speech ?? ""} />
              <button
                type="button"
                className="btn-primary"
                disabled={checked || listening}
                onClick={startRecognition}
              >
                <Mic size={18} />
                {listening ? "Listening…" : "Start speech recognition"}
              </button>
            </div>
            <p className="mt-3 text-sm text-brown">
              Basic browser speech recognition checks wording only. It is not
              professional pronunciation assessment.
              {!RecognitionAPI &&
                " This browser does not provide recognition; use the typed wording check."}
            </p>
            {speechMessage && (
              <p role="status" className="mt-2 text-sm font-bold">
                {speechMessage}
              </p>
            )}
            <label className="label mt-4" htmlFor={`speech-${exercise.id}`}>
              Recognized or typed transcript
            </label>
            <input
              id={`speech-${exercise.id}`}
              className="input"
              value={text}
              disabled={checked}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        )}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary"
          disabled={!canCheck() || checked}
          onClick={check}
        >
          Check answer
        </button>
        {checked && (
          <span
            className={`inline-flex items-center gap-2 font-bold ${correct ? "text-green-800" : "text-red-800"}`}
          >
            {correct ? <Check /> : <X />}
            {correct ? "Correct" : "Not quite"}
          </span>
        )}
      </div>
      {checked && (
        <div
          role="status"
          className={`mt-5 rounded-2xl p-5 ${correct ? "bg-sage" : "bg-blush"}`}
        >
          <strong>{correct ? "Why it works" : "Correct answer"}</strong>
          {!correct && <p className="mt-1 font-bold">{correctAnswer()}</p>}
          <p className="mt-2">{exercise.explanation}</p>
        </div>
      )}
    </section>
  );
}
