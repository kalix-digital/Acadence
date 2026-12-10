import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { formatSlot, weekdayLabel } from "@/lib/timetables/constants";
import type { LectureNoticeDetail } from "@/lib/notices/data";

export function NoticeList({
  notices,
  emptyText,
  showClass = true,
}: {
  notices: LectureNoticeDetail[];
  emptyText: string;
  showClass?: boolean;
}) {
  if (notices.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <ul className="divide-y divide-border/70">
      {notices.map((notice) => (
        <li key={notice.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5 text-sm">
          <Badge
            variant={notice.status === "cancelled" ? "outline" : "default"}
            className={
              notice.status === "cancelled"
                ? "border-destructive/40 text-destructive"
                : "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
            }
          >
            {notice.status === "cancelled" ? "Cancelled" : "Holds"}
          </Badge>
          <span className="font-medium">{formatDate(notice.occurrence_date)}</span>
          {showClass && (
            <span className="text-xs text-muted-foreground">
              {notice.offeringLabel} · {weekdayLabel(notice.dayOfWeek)}{" "}
              {formatSlot(notice.startsAt, notice.endsAt)} · {notice.roomName}
            </span>
          )}
          {notice.message && (
            <span className="w-full text-xs text-muted-foreground">{notice.message}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
