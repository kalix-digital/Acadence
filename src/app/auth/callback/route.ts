import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/config/env";
import { createClient } from "@/lib/supabase/server";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/institution";
  }
  return value;
}

/** PKCE callback for email links and OAuth-style redirects. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code && isSupabaseConfigured) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const inviteToken =
        typeof data.user?.user_metadata?.acadence_invitation_token === "string"
          ? data.user.user_metadata.acadence_invitation_token
          : "";

      let target = next;
      if (inviteToken) {
        const { error: acceptError } = await supabase.rpc("accept_invitation_token", {
          p_token: inviteToken,
        });
        if (acceptError) {
          console.error("[auth] invitation acceptance after confirmation failed", acceptError.code);
          target = `/invite/${inviteToken}?error=accept`;
        } else {
          target = "/onboarding";
        }
      }

      return NextResponse.redirect(new URL(target, origin));
    }
    console.error("[auth] code exchange failed", error.message);
  }

  const failure = new URL("/sign-in", origin);
  failure.searchParams.set("error", "link");
  return NextResponse.redirect(failure);
}
