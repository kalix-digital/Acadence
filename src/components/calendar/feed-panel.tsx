"use client";

import { useState } from "react";
import { CalendarPlus, Check, Copy, RefreshCw, Trash2 } from "lucide-react";
import { createFeedAction, revokeFeedAction } from "@/app/shared/calendar/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function FeedPanel({
  url,
  active,
  createdAt,
  lastUsedAt,
  semester,
}: {
  /** Present only in the response that created the link. */
  url?: string | null;
  active: boolean;
  createdAt?: string | null;
  lastUsedAt?: string | null;
  semester?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarPlus className="size-4 text-primary" />
          Calendar subscription
        </CardTitle>
        <CardDescription>
          Add your classes and the academic calendar to Google Calendar, Outlook or your phone.
          The link is secret: anyone who has it can read your timetable.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {url ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-chart-5">
              Copy this link now. Acadence stores only a hash and cannot show it again.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs">
                {url}
              </code>
              <Button type="button" size="sm" variant="outline" onClick={copy}>
                {copied ? <Check /> : <Copy />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              In Google Calendar: Other calendars → From URL → paste the link. The calendar
              refreshes about every 12 hours.
            </p>
          </div>
        ) : active ? (
          <div className="space-y-1 text-sm">
            <p className="font-medium">Your feed is active.</p>
            <p className="text-xs text-muted-foreground">
              {createdAt ? `Created ${createdAt}. ` : ""}
              {lastUsedAt
                ? `Last fetched ${lastUsedAt}.`
                : "Your calendar app has not fetched it yet."}{" "}
              Generate a new link if you lost it; the old link stops working.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No feed link yet. Create one to subscribe from any calendar app.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <form action={createFeedAction}>
            {semester && <input type="hidden" name="semester" value={semester} />}
            <Button type="submit" size="sm" variant={active ? "outline" : "default"}>
              <RefreshCw />
              {active ? "Generate a new link" : "Create feed link"}
            </Button>
          </form>
          {active && (
            <form action={revokeFeedAction}>
              {semester && <input type="hidden" name="semester" value={semester} />}
              <Button type="submit" size="sm" variant="ghost">
                <Trash2 />
                Revoke
              </Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
