"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteRecord, saveRecord, undoAction } from "@/app/actions/records";
import { resources, toFormValues, type Field as F, type FormValues, type ResourceKey } from "@/lib/resources";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/basics";
import { Modal, Switch } from "@/components/ui/overlays";
import { Picker } from "@/components/picker";
import { useShell } from "@/components/shell/context";
import { cn } from "@/lib/utils";

/** Obaveštenje sa dugmetom "Poništi" koje je vezano za dnevnik. */
export function useUndoToast() {
  const router = useRouter();
  return (message: string, activityId?: string | null, description?: string) =>
    toast(message, {
      description,
      action: activityId ? { label: "Poništi", onClick: async () => { const r = await undoAction(activityId); toast(r.message); router.refresh(); } } : undefined,
    });
}

export function RecordForm({ resource, record, defaults, open, onOpenChange, goTo, allowDelete }: {
  resource: ResourceKey; record?: Record<string, unknown> | null; defaults?: FormValues; open: boolean; onOpenChange: (o: boolean) => void; goTo?: string; allowDelete?: boolean;
}) {
  const res = resources[resource];
  const { lookups } = useShell();
  const router = useRouter();
  const undoToast = useUndoToast();
  const [values, setValues] = useState<FormValues>({});
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const id = (record?.id as string | undefined) ?? null;

  useEffect(() => {
    if (open) { setValues(toFormValues(res, record, defaults)); setError(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (name: string, v: string | boolean) => setValues((s) => ({ ...s, [name]: v }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveRecord(resource, id, values);
      if (!r.ok) { setError({ msg: r.error, field: r.field }); return; }
      onOpenChange(false);
      undoToast(r.summary, r.activityId);
      if (goTo && !id) router.push(`${goTo}/${r.id}`); else router.refresh();
    });
  };

  const control = (f: F) => {
    const fid = `f-${resource}-${f.name}`;
    const v = values[f.name];
    const common = { id: fid, "aria-invalid": error?.field === f.name || undefined, required: f.required };
    if (f.type === "bool") return <div className="flex h-10 items-center"><Switch id={fid} checked={Boolean(v)} onCheckedChange={(c) => set(f.name, c)} /></div>;
    if (f.type === "textarea") return <Textarea {...common} value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder} />;
    if (f.type === "child") return <Picker id={fid} value={String(v ?? "")} onChange={(x) => set(f.name, x)} options={lookups.children.map((c) => ({ value: c.id, label: c.name, sub: c.group }))} />;
    if (f.type === "parent") return <Picker id={fid} value={String(v ?? "")} onChange={(x) => set(f.name, x)} options={lookups.parents.map((c) => ({ value: c.id, label: c.name }))} />;
    if (f.type === "select" || f.type === "staff" || f.type === "group") {
      const opts = f.type === "staff" ? lookups.staff.map((s) => ({ value: s.id, label: s.name }))
        : f.type === "group" ? lookups.groups.map((x) => ({ value: x.id, label: x.name }))
        : (f.options ?? []).map((o) => ({ value: o, label: f.labels?.[o] ?? o }));
      return (
        <Select {...common} value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)}>
          {!f.required || !v ? <option value="">{f.type === "group" ? "Bez grupe" : f.type === "staff" ? "Niko" : "Izaberite"}</option> : null}
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      );
    }
    const type = f.type === "money" || f.type === "number" ? "text" : f.type;
    return (
      <div className="relative">
        <Input {...common} type={type} inputMode={f.type === "money" ? "decimal" : f.type === "number" ? "numeric" : undefined} className={cn(f.type === "money" && "pr-11")}
          value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder} />
        {f.type === "money" ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted">din</span> : null}
      </div>
    );
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={id ? res.izmena : res.nov}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="grid grid-cols-1 gap-x-4 gap-y-4 overflow-y-auto px-6 pb-2 pt-5 sm:grid-cols-2">
          {res.fields.filter((f) => !(f.createOnly && id)).map((f) => (
            <Field key={f.name} label={f.label} htmlFor={`f-${resource}-${f.name}`} help={f.help} className={cn(!f.half && "sm:col-span-2")}>
              {control(f)}
            </Field>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
          {allowDelete && id && !error ? <DeleteButton resource={resource} id={id} size="sm" onDeleted={() => onOpenChange(false)} /> : <p role="alert" className="min-h-5 text-[13px] text-bad">{error?.msg}</p>}
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Odustani</Button>
            <Button variant="primary" type="submit" disabled={pending}>{pending ? "Čuvam…" : id ? "Sačuvaj izmene" : "Dodaj"}</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** Dugme za serverske stranice: otvara obrazac za novi ili postojeći zapis. */
export function RecordFormButton({ resource, record, defaults, label, goTo, icon = true, ...btn }: {
  resource: ResourceKey; record?: Record<string, unknown> | null; defaults?: FormValues; label?: string; goTo?: string; icon?: boolean;
} & ButtonProps) {
  const [open, setOpen] = useState(false);
  const text = label ?? (record ? "Izmeni" : resources[resource].nov);
  const iconOnly = btn.size?.toString().startsWith("icon");
  return (
    <>
      <Button {...btn} onClick={() => setOpen(true)} aria-label={iconOnly ? text : undefined}>
        {icon ? (record ? <Pencil /> : <Plus />) : null}{iconOnly ? null : text}
      </Button>
      <RecordForm resource={resource} record={record} defaults={defaults} open={open} onOpenChange={setOpen} goTo={goTo} />
    </>
  );
}

export function DeleteButton({ resource, id, redirectTo, label = "Obriši", onDeleted, ...btn }: { resource: ResourceKey; id: string; redirectTo?: string; label?: string; onDeleted?: () => void } & ButtonProps) {
  const router = useRouter();
  const undoToast = useUndoToast();
  const [pending, start] = useTransition();
  const iconOnly = btn.size?.toString().startsWith("icon");
  return (
    <Button variant="ghost" {...btn} disabled={pending} aria-label={iconOnly ? label : undefined}
      onClick={() => start(async () => {
        const r = await deleteRecord(resource, id);
        if (!r.ok) { toast.error(r.error); return; }
        undoToast(r.summary, r.activityId);
        onDeleted?.();
        if (redirectTo) router.push(redirectTo); else router.refresh();
      })}>
      <Trash2 />{iconOnly ? null : label}
    </Button>
  );
}
