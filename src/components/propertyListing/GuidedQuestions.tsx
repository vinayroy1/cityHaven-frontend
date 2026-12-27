"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Pencil } from "lucide-react";
import { get, useFormContext } from "react-hook-form";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { evaluateCondition, getValue } from "@/features/propertyListing/formConfig/conditions";
import { isAnswered, type GuidedQuestion } from "@/features/propertyListing/formConfig/layout";
import { localizeField } from "@/features/propertyListing/formConfig/terms";
import type { FieldConfig, FormValues, Option } from "@/features/propertyListing/formConfig/types";
import { FieldRenderer } from "./fields/FieldRenderer";
import { SectionRenderer } from "./SectionRenderer";
import { chip, fieldLabel, sectionCard } from "./theme";

/** Lists short enough to show as buttons instead of a dropdown. */
const MAX_CHIPS = 10;
/** Time to see the tick before the card folds (also lets a tap elsewhere, e.g. on Post, land first). */
const FOLD_MS = 350;

type Outcome = "answered" | "skipped";
export type QuestionOutcomes = Record<string, Outcome>;

const YES_NO: Option[] = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
];

const countryOf = (values: FormValues) => getValue(values, "location.countryCode") as string | undefined;

/** The buttons for a pick-one question, or null when it needs its normal control. */
function choicesOf(field: FieldConfig, values: FormValues): Option[] | null {
  if (field.type === "toggle") return YES_NO;
  if (field.type !== "chip-radio" && field.type !== "select") return null;
  const options = (localizeField(field, countryOf(values), getValue(values, field.id)).options ?? []).filter((o) => evaluateCondition(values, o.visibleWhen));
  return field.type === "chip-radio" || options.length <= MAX_CHIPS ? options : null;
}

/** One tap answers it (so the next question can follow by itself). */
const isOneTap = (field: FieldConfig, values: FormValues) => Boolean(choicesOf(field, values)) || Boolean(field.type === "counter" && field.pills);

/** The answer in a few words, for the folded line. */
function summarize(question: GuidedQuestion, values: FormValues): string {
  const fields = question.section.fields;
  const only = fields.length === 1;
  const parts = fields.flatMap((raw) => {
    const field = localizeField(raw, countryOf(values), getValue(values, raw.id));
    const v = getValue(values, field.id);
    if (field.type === "toggle") return v ? [only ? "Yes" : field.label] : only ? ["No"] : [];
    // A pick-one question can be answered with the value the form started with ("24×7 entry").
    if (!isAnswered(field, values) && !(only && v && choicesOf(raw, values))) return [];
    if (field.type === "chip-flags") return (field.options ?? []).filter((o) => Number(getValue(values, String(o.value))) > 0).map((o) => o.label);
    if (field.type === "chip-multi" && Array.isArray(v)) return (field.options ?? []).filter((o) => v.includes(o.value)).map((o) => o.label);
    if (field.type === "chip-add") return (field.options ?? []).filter((o) => (v as Record<string, boolean>)[String(o.value)]).map((o) => o.label);
    if (field.options) return [field.options.find((o) => String(o.value) === String(v))?.label ?? String(v)];
    return [only ? String(v) : `${field.label.replace(/\s*\(.*\)$/, "")}: ${v}`];
  });
  return parts.length ? parts.join(" · ") : "Answered";
}

/** Optional questions shown one at a time once the listing can be posted. Answered ones fold to a ticked line. */
export function GuidedQuestions({
  questions,
  values,
  onChange,
}: {
  questions: GuidedQuestion[];
  values: FormValues;
  /** What has been answered or skipped so far (for the strength label and the funnel). */
  onChange: (outcomes: QuestionOutcomes) => void;
}) {
  // A restored draft may already hold answers: those start folded.
  const [outcomes, setOutcomes] = useState<QuestionOutcomes>(() =>
    Object.fromEntries(questions.filter((q) => q.section.fields.some((f) => isAnswered(f, values))).map((q) => [q.id, "answered" as const])),
  );
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => {
    onChange(outcomes);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report changes only
  }, [outcomes]);

  const next = questions.find((q) => !outcomes[q.id]);
  const openId = editing && questions.some((q) => q.id === editing) ? editing : next?.id;
  const position = questions.findIndex((q) => q.id === openId) + 1;

  const finish = (id: string, outcome: Outcome) => {
    setOutcomes((o) => ({ ...o, [id]: outcome }));
    setEditing((e) => (e === id ? null : e));
  };

  return (
    <div className="space-y-2.5" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          {openId ? "Required details done. A few quick questions" : "Quick questions done"}
        </p>
        {openId && (
          <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
            {position} of {questions.length} · optional
          </span>
        )}
      </div>
      {questions.map((q) =>
        q.id === openId ? (
          <QuestionCard key={q.id} question={q} values={values} onFinish={(o) => finish(q.id, o)} />
        ) : outcomes[q.id] ? (
          <button
            key={q.id}
            type="button"
            onClick={() => setEditing(q.id)}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
          >
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                outcomes[q.id] === "answered" ? "bg-emerald-600 text-white" : "border border-slate-300 dark:border-slate-600",
              )}
            >
              {outcomes[q.id] === "answered" && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-slate-600 dark:text-slate-400">{q.title}</span>
              <span className="block truncate font-medium text-slate-900 dark:text-slate-100">
                {outcomes[q.id] === "answered" ? summarize(q, values) : "Skipped"}
              </span>
            </span>
            <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
            <span className="sr-only">Change</span>
          </button>
        ) : null,
      )}
    </div>
  );
}

function QuestionCard({ question, values, onFinish }: { question: GuidedQuestion; values: FormValues; onFinish: (o: Outcome) => void }) {
  const form = useFormContext();
  const { fields, layout } = question.section;
  // "No" on a switch, or the value the form starts with, looks untouched in the form: remember it was tapped.
  const [tapped, setTapped] = useState<string[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ fields, values, tapped, onFinish });
  useEffect(() => {
    latest.current = { fields, values, tapped, onFinish };
  });
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const answered = (f: FieldConfig, v: FormValues, taps: string[]) => isAnswered(f, v) || taps.includes(f.id);
  const hasAnswer = fields.some((f) => answered(f, values, tapped));
  const oneTap = fields.length === 1 && isOneTap(fields[0], values);

  /** Move on by itself, but only if every box here is filled and the person isn't still in one of them. */
  const finishSoon = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const now = latest.current;
      const active = document.activeElement;
      const typing = active instanceof HTMLInputElement && card.current?.contains(active);
      if (typing || document.querySelector("[role='listbox']")) return;
      if (now.fields.every((f) => answered(f, now.values, now.tapped))) now.onFinish("answered");
    }, FOLD_MS);
  };

  const choose = (field: FieldConfig, value: Option["value"]) => {
    form.setValue(field.id, value, { shouldDirty: true });
    setTapped((t) => (t.includes(field.id) ? t : [...t, field.id]));
    if (fields.every((f) => isOneTap(f, values))) finishSoon();
  };

  const tiles = layout === "tabs" || fields.some((f) => f.tile);
  return (
    <div
      ref={card}
      className={cn(sectionCard, "border-emerald-300 bg-white dark:border-emerald-900/60")}
      onBlur={(e) => {
        const typed = fields.some((f) => !isOneTap(f, values) && !["chip-multi", "chip-add", "chip-flags", "counter"].includes(f.type));
        if (typed && !tiles && !card.current?.contains(e.relatedTarget as Node | null)) finishSoon();
      }}
    >
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{question.title}</h3>
      {question.hint && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{question.hint}</p>}

      <div className="mt-3">
        {tiles ? (
          <SectionRenderer bare section={question.section} values={values} />
        ) : (
          <div className={cn("grid gap-4 sm:grid-cols-2", question.section.mobileColumns === 2 && "grid-cols-2")}>
            {fields.map((field) => {
              const choices = choicesOf(field, values);
              const label = localizeField(field, countryOf(values), getValue(values, field.id)).label;
              const boxed = !choices && ["number", "date", "select", "measure", "text"].includes(field.type);
              return (
                <div
                  key={`${field.id}:${field.key ?? ""}`}
                  id={`field-container-${field.id}`}
                  // The title already asks a single question: its own label row is hidden.
                  className={cn("min-w-0", !boxed && "col-span-full", fields.length === 1 && !choices && "[&>div>div:first-child:has(>label)]:hidden")}
                >
                  {choices ? (
                    <div className="space-y-1.5" role="group" aria-label={fields.length > 1 ? label : question.title}>
                      {fields.length > 1 && <p className={fieldLabel}>{label}</p>}
                      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                        {choices.map((o) => {
                          const current = get(values, field.id);
                          const on = field.type === "toggle" ? (o.value ? current === true : current !== true && tapped.includes(field.id)) : String(current ?? "") === String(o.value);
                          return (
                            <button
                              key={String(o.value)}
                              type="button"
                              aria-pressed={on}
                              onClick={() => choose(field, o.value)}
                              className={cn(chip.base, on ? chip.active : chip.idle, "min-h-11 px-3 text-left leading-tight sm:px-4")}
                            >
                              {o.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div onClick={() => oneTap && finishSoon()}>
                      <FieldRenderer field={field} values={values} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3 flex justify-end gap-2">
        {hasAnswer && !oneTap ? (
          <Button type="button" className="h-10 bg-slate-900 px-6 font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900" onClick={() => onFinish("answered")}>
            Done
          </Button>
        ) : (
          <Button type="button" variant="ghost" className="h-10 px-4 text-slate-600 dark:text-slate-300" onClick={() => onFinish(hasAnswer ? "answered" : "skipped")}>
            {hasAnswer ? "Keep" : "Skip"}
          </Button>
        )}
      </div>
    </div>
  );
}
