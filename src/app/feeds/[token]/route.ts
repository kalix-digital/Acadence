import { buildFeed, resolveFeedToken } from "@/lib/calendar/feed";

export const dynamic = "force-dynamic";

const NOT_FOUND = "This calendar feed is not active. Create a new link in Acadence.\n";

/**
 * Public ICS feed. The token in the path is the only credential, because
 * Google Calendar, Outlook and phone calendars cannot sign in. The body holds
 * one person's classes and calendar events, nothing else.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const identity = await resolveFeedToken(token);

  if (!identity) {
    return new Response(NOT_FOUND, {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const { body } = await buildFeed(identity);

  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="acadence.ics"',
      "cache-control": "no-store, max-age=0",
    },
  });
}
