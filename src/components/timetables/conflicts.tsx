import { AlertTriangle, Ban, Lightbulb } from "lucide-react";
import type {
  ConflictReport,
  ConflictSeverity,
  TimetableConflict,
} from "@/lib/timetables/conflicts";

const SEVERITY_STYLES: Record<ConflictSeverity, string> = {
  critical: "border-destructive/40 bg-destructive/10 text-destructive",
  high: "border-destructive/30 bg-destructive/10 text-destructive",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  low: "border-border bg-muted/40 text-muted-foreground",
};

const KIND_LABELS: Record<TimetableConflict["kind"], string> = {
  room_overlap: "Room",
  lecturer_overlap: "Lecturer",
  group_overlap: "Group",
  capacity: "Capacity",
  suitability: "Suitability",
  availability: "Availability",
  lecturer_unavailable: "Availability",
  workload: "Workload",
  hours: "Hours",
  calendar: "Calendar",
  reference: "Reference",
};

const SEVERITY_LABELS: Record<ConflictSeverity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

function ConflictRow({ conflict }: { conflict: TimetableConflict }) {
  return (
    <li className="rounded-xl border border-border/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-lg border px-1.5 py-0.5 text-[11px] font-medium ${SEVERITY_STYLES[conflict.severity]}`}
        >
          {SEVERITY_LABELS[conflict.severity]}
        </span>
        <span className="rounded-lg border border-border/70 px-1.5 py-0.5 text-[11px] text-muted-foreground">
          {KIND_LABELS[conflict.kind]}
        </span>
        <span className="text-sm font-medium">{conflict.title}</span>
        <span
          className={`ml-auto text-[11px] font-medium ${
            conflict.hard ? "text-destructive" : "text-amber-700 dark:text-amber-300"
          }`}
        >
          {conflict.hard ? "Blocks publication" : "Warning"}
        </span>
      </div>

      <p className="mt-1.5 text-xs text-muted-foreground">{conflict.explanation}</p>

      {conflict.suggestions.length > 0 && (
        <div className="mt-2 rounded-lg bg-muted/40 px-2.5 py-2">
          <p className="flex items-center gap-1 text-[11px] font-medium">
            <Lightbulb className="size-3" /> Suggested resolutions
          </p>
          <ul className="mt-1 space-y-1">
            {conflict.suggestions.map((suggestion) => (
              <li key={`${suggestion.action}-${suggestion.label}`} className="text-xs">
                <span>{suggestion.label}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {suggestion.impact}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function ConflictReportPanel({ report }: { report: ConflictReport | null }) {
  if (!report) {
    return (
      <p className="text-xs text-muted-foreground">
        This version predates conflict reporting, so no report snapshot was stored. The timetable
        itself still satisfies every exclusion constraint.
      </p>
    );
  }

  if (report.checkedEntries === 0) {
    return <p className="text-xs text-muted-foreground">There are no entries to check yet.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-medium ${
            report.blocking
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {report.blocking ? <Ban className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
          {report.blocking
            ? `${report.hardCount} blocking conflict${report.hardCount === 1 ? "" : "s"}`
            : report.warningCount > 0
              ? `${report.warningCount} warning${report.warningCount === 1 ? "" : "s"}`
              : "No conflicts"}
        </span>
        <span className="text-muted-foreground">
          {report.checkedEntries} entr{report.checkedEntries === 1 ? "y" : "ies"} checked ·{" "}
          {new Date(report.generatedAt).toLocaleString()}
        </span>
      </div>

      {report.conflicts.length > 0 && (
        <ul className="space-y-2">
          {report.conflicts.map((conflict) => (
            <ConflictRow key={conflict.id} conflict={conflict} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function ConflictCounts({ report }: { report: ConflictReport | null }) {
  if (!report) return null;
  return (
    <span className="text-xs text-muted-foreground">
      {report.hardCount} blocking · {report.warningCount} warning
      {report.warningCount === 1 ? "" : "s"}
    </span>
  );
}
