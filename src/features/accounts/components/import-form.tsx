"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { commitImportAction, previewImportAction } from "../actions";
import type { ImportCommit, ImportPreview } from "../service";

// Spreadsheet apps run text starting with = + - @ as formulas; neutralize on export.
const csvCell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function ImportForm() {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportCommit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPreview(null); setResult(null); setError(null);
    if (!file) return;
    setFileName(file.name);
    setCsv(await file.text());
  }

  function validate() {
    setError(null); setResult(null);
    startTransition(async () => {
      const r = await previewImportAction(csv);
      if (r.ok) setPreview(r.data); else { setPreview(null); setError(r.error); }
    });
  }

  function commit() {
    setError(null);
    startTransition(async () => {
      const r = await commitImportAction(csv);
      if (r.ok) { setResult(r.data); setPreview(null); setCsv(""); } else setError(r.error);
    });
  }

  function download() {
    if (!result) return;
    const lines = ["student_id,name,temporary_password", ...result.created.map((c) => [c.studentId, c.name, c.password].map(csvCell).join(","))];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "student-credentials.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {!result && (
        <div className="space-y-3 print:hidden">
          <div className="space-y-2">
            <Label htmlFor="csv">CSV file</Label>
            <Input id="csv" type="file" accept=".csv,text/csv" onChange={onFile} />
            {fileName && <p className="text-xs text-muted-foreground">{fileName}</p>}
          </div>
          <div className="flex gap-2">
            <Button onClick={validate} disabled={!csv || pending} variant="outline">{pending && !preview ? "Checking…" : "Validate"}</Button>
            <Button onClick={commit} disabled={!preview || preview.counts.new === 0 || preview.counts.invalid > 0 || preview.tooMany || pending}>
              {pending && preview ? "Creating accounts… this can take a minute" : "Create accounts"}
            </Button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {preview && (
        <section aria-labelledby="preview-h" className="space-y-2">
          <h2 id="preview-h" className="font-semibold">
            {preview.counts.new} new · {preview.counts.exists} already exist · {preview.counts.invalid} problems
            {preview.term ? ` · ${preview.counts.placements} to place in sections (${preview.term})` : ""}
          </h2>
          {preview.tooMany && <p role="alert" className="text-sm text-destructive">Only the first 1,000 rows are checked. Split the file.</p>}
          <div className="max-h-96 overflow-auto rounded-md border bg-background">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left"><tr><th className="px-3 py-2">Line</th><th className="px-3 py-2">Student ID</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Section</th><th className="px-3 py-2">Status</th></tr></thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.line} className="border-t">
                    <td className="px-3 py-1.5">{r.line}</td>
                    <td className="px-3 py-1.5">{r.studentId}</td>
                    <td className="px-3 py-1.5">{r.name}</td>
                    <td className="px-3 py-1.5">
                      {r.section ?? ""}
                      {r.placement === "already" && <span className="text-xs text-muted-foreground"> (already there)</span>}
                      {r.placement === "conflict" && <span className="text-xs text-amber-700"> (in another section; skipped)</span>}
                    </td>
                    <td className="px-3 py-1.5">
                      {r.status === "new" && <Badge>New</Badge>}
                      {r.status === "exists" && <Badge variant="secondary">Already exists (skipped)</Badge>}
                      {r.status === "invalid" && <span className="text-destructive">{r.problem}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {result && (
        <section aria-labelledby="result-h" className="space-y-3">
          <h2 id="result-h" className="font-semibold">{result.created.length} accounts created</h2>
          {result.placed > 0 && <p className="text-sm">{result.placed} student{result.placed === 1 ? "" : "s"} placed in sections and enrolled in their courses.</p>}
          {result.conflicts.length > 0 && (
            <p className="text-sm text-amber-700">Already in a different section this term (not moved): {result.conflicts.map((c) => c.studentId).join(", ")}.</p>
          )}
          <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 print:border-0 print:bg-transparent">
            These temporary passwords are shown <strong>only now</strong> and are not stored anywhere readable. Download or print them before leaving this page. Students must change them at first login.
          </p>
          <div className="flex gap-2 print:hidden">
            <Button onClick={download}>Download CSV</Button>
            <Button variant="outline" onClick={() => window.print()}>Print</Button>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left"><tr><th className="py-2">Student ID</th><th>Name</th><th>Temporary password</th></tr></thead>
            <tbody>
              {result.created.map((c) => (
                <tr key={c.studentId} className="border-t">
                  <td className="py-1.5">{c.studentId}</td><td>{c.name}</td><td className="font-mono font-semibold">{c.password}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.skipped.length > 0 && (
            <p className="text-sm text-muted-foreground">Skipped (already registered): {result.skipped.map((s) => s.studentId).join(", ")}</p>
          )}
        </section>
      )}
    </div>
  );
}
