"use client";

import { useState, useTransition } from "react";
import { deleteGrail, saveGrail } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { GrailDrawing } from "@/components/GrailDrawing";
import { adminInput, Disclosure, Field, Panel, SaveButton, TextArea } from "@/components/admin/ui";
import { formatDate, formatMonth } from "@/lib/format";
import { DIAL_LABEL, DRAWING_LABEL, GRAIL_STATUS_LABEL, grailLook, METAL_LABEL } from "@/lib/grail";
import type { Grail, GrailDial, GrailDrawingStyle, GrailMetal, GrailStatus } from "@/lib/types";

type Props = { clientId: string; firstName: string; watches: { id: string; label: string }[]; canEmail: boolean };

function Select({ label, name, value, onChange, options, auto }: { label: string; name: string; value: string; onChange: (v: string) => void; options: Record<string, string>; auto?: string }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <select name={name} value={value} onChange={(e) => onChange(e.target.value)} className={adminInput}>
        {auto && <option value="">Automatic ({auto})</option>}
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

function GrailForm({ clientId, firstName, watches, canEmail, grail: g }: Props & { grail?: Grail }) {
  const [status, setStatus] = useState<GrailStatus>(g?.status ?? "sought");
  const [drawing, setDrawing] = useState<string>(g?.drawing ?? "");
  const [dial, setDial] = useState<string>(g?.dial ?? "");
  const [metal, setMetal] = useState<string>(g?.metal ?? "");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const named = { brand: g?.brand ?? "", model: g?.model ?? "" };
  const auto = grailLook({ ...named, drawing: null, dial: null, metal: null });
  const look = grailLook({
    ...named,
    drawing: (drawing || null) as GrailDrawingStyle | null,
    dial: (dial || null) as GrailDial | null,
    metal: (metal || null) as GrailMetal | null,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const r = await saveGrail(clientId, g?.id ?? null, data);
          setResult(r.error ?? "Saved.");
        });
      }}
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_11rem]"
    >
      <div className="grid content-start gap-5 sm:grid-cols-3">
        <Field label="Brand *" name="brand" defaultValue={g?.brand} required />
        <Field label="Model *" name="model" defaultValue={g?.model} required />
        <Field label="Reference" name="reference" defaultValue={g?.reference} />
        <Select label="Where it stands" name="status" value={status} onChange={(v) => setStatus(v as GrailStatus)} options={GRAIL_STATUS_LABEL} />
        {status === "found" && (
          <>
            <Field label="Found on" name="found_on" type="date" defaultValue={g?.found_on ?? new Date().toISOString().slice(0, 10)} />
            <label className="block">
              <span className="eyebrow">Which piece is it?</span>
              <select name="watch_id" defaultValue={g?.watch_id ?? ""} className={adminInput}>
                <option value="">Not in their collection yet</option>
                {watches.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <TextArea
          label="Your note · the client sees this, signed Andy"
          name="andy_note"
          defaultValue={g?.andy_note}
          rows={3}
          placeholder="e.g. A collector I have known for years may be ready to part with one. No promises yet."
          className="sm:col-span-3"
        />
        <Select label="Drawing" name="drawing" value={drawing} onChange={setDrawing} options={DRAWING_LABEL} auto={DRAWING_LABEL[auto.drawing]} />
        <Select label="Dial" name="dial" value={dial} onChange={setDial} options={DIAL_LABEL} auto={DIAL_LABEL[auto.dial]} />
        <Select label="Case" name="metal" value={metal} onChange={setMetal} options={METAL_LABEL} auto={METAL_LABEL[auto.metal]} />
        <div className="space-y-4 sm:col-span-3">
          {canEmail && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notify" defaultChecked />
              Email {firstName || "the client"} when there is a new note or a change (the email never names the watch)
            </label>
          )}
          <div className="flex flex-wrap items-center gap-5">
            <SaveButton>{pending ? "Saving…" : "Save Grail"}</SaveButton>
            {result && !pending && <span className={`text-sm ${result === "Saved." ? "text-forest-800" : "text-red-800"}`}>{result}</span>}
          </div>
        </div>
      </div>
      <div className="bg-forest-950 px-5 py-6 text-center">
        <GrailDrawing {...look} found={status === "found"} className="mx-auto w-full max-w-36" />
        <p className="mt-3 text-xs text-cream-50/75">{status === "found" ? "In colour once found" : "In line until found"}</p>
      </div>
    </form>
  );
}

export function GrailPanel({ grails, ...props }: Props & { grails: Grail[] }) {
  const open = grails.find((g) => g.status !== "found");
  const found = grails.filter((g) => g.status === "found");
  const { clientId, firstName } = props;
  return (
    <Panel title="The Grail" aside={open && <span className="text-xs text-ink-soft">Sought since {formatMonth(open.sought_since)}</span>}>
      <div className="space-y-8">
        {open ? (
          <div>
            {/* Remounts when the client changes their mind, so the fields never show the old watch. */}
            <GrailForm key={`${open.id}${open.brand}${open.model}`} {...props} grail={open} />
            <div className="mt-4 text-right">
              <ConfirmDelete action={deleteGrail.bind(null, clientId, open.id)} label="Delete Grail" question="Delete this Grail and your note?" />
            </div>
          </div>
        ) : (
          <div>
            <p className="mb-4 text-sm text-ink-soft">{firstName || "This client"} {found.length ? "has no other Grail named yet." : "has not named a Grail yet."}</p>
            <Disclosure summary="+ Name it for them">
              <GrailForm {...props} />
            </Disclosure>
          </div>
        )}
        {found.map((g) => (
          <div key={g.id} className="border-t hairline pt-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-4 text-sm">
              <span className="font-serif text-lg text-ink">
                {g.brand} {g.model}
              </span>
              <span className="text-xs text-ink-soft">Found {formatDate(g.found_on)}</span>
            </div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <Disclosure summary="Edit">
                <GrailForm {...props} grail={g} />
              </Disclosure>
              <ConfirmDelete action={deleteGrail.bind(null, clientId, g.id)} label="Delete" question="Delete this Grail?" />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
