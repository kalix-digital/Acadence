type InvitationEmailInput = {
  to: string;
  institutionName: string;
  roleLabel: string;
  inviterName: string;
  /** "staff" or "student": what the invited person signs up as if new. */
  joinAs: string;
  acceptUrl: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Sends the invitation email when RESEND_API_KEY is configured. A missing key
 * is not an error: the caller still returns the signed acceptance link so an
 * administrator can deliver it through another channel.
 */
export async function sendInvitationEmail(
  input: InvitationEmailInput,
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false };

  const from = process.env.EMAIL_FROM ?? "Acadence <invitations@acadence.app>";
  const institution = escapeHtml(input.institutionName);
  const acceptUrl = escapeHtml(input.acceptUrl);
  const joinAs = escapeHtml(input.joinAs);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `Your ${input.institutionName} invitation to Acadence`,
        text: [
          `${input.inviterName} invited you to ${input.institutionName} on Acadence as ${input.roleLabel}.`,
          "",
          `Open this link to accept or reject the invitation: ${input.acceptUrl}`,
          "",
          `If you do not have an Acadence account yet, the link asks you to sign up as ${input.joinAs} and confirm your email first. Your role is assigned automatically after you confirm.`,
          "",
          "The link is single-use and expires soon. If you were not expecting it, ignore this email.",
        ].join("\n"),
        html: `
          <div style="font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.6;color:#0f172a">
            <h1 style="font-size:20px;margin:0 0 12px">Join ${institution} on Acadence</h1>
            <p style="margin:0 0 8px">
              ${escapeHtml(input.inviterName)} invited you as
              <strong>${escapeHtml(input.roleLabel)}</strong>.
            </p>
            <p style="margin:0 0 20px">
              <a href="${acceptUrl}" style="background:#2563eb;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;display:inline-block">
                Accept or reject invitation
              </a>
            </p>
            <p style="margin:0 0 8px;font-size:13px">
              If you do not have an Acadence account yet, the link asks you to sign up as
              <strong>${joinAs}</strong> and confirm your email first. Your role is assigned
              automatically after you confirm.
            </p>
            <p style="margin:0;font-size:12px;color:#64748b">
              This link can be used once and expires soon. If you were not expecting it, ignore this email.
            </p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("[email] Resend rejected an invitation", response.status, detail);
      return { sent: false, error: "The email provider rejected the message." };
    }

    return { sent: true };
  } catch (error) {
    console.error("[email] invitation email failed", error);
    return { sent: false, error: "The email provider could not be reached." };
  }
}

export type SignupDecisionEmailInput = {
  to: string;
  decision: "approved" | "rejected";
  applicantName?: string | null;
  kind?: string | null;
  institutionName?: string | null;
  reviewNote?: string | null;
  signInUrl?: string | null;
};

/**
 * Emails an applicant when their sign-up request is approved or rejected.
 * A missing Resend key is not an error: the caller still completes the action.
 */
export async function sendSignupDecisionEmail(
  input: SignupDecisionEmailInput,
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false };

  const from = process.env.EMAIL_FROM ?? "Acadence <notifications@acadence.app>";
  const name = input.applicantName?.trim() || "there";
  const institution = input.institutionName?.trim();
  const subject =
    input.decision === "approved"
      ? `Your Acadence sign-up request was approved${institution ? ` - ${institution}` : ""}`
      : `Your Acadence sign-up request was not approved${institution ? ` - ${institution}` : ""}`;

  const approvedBody = [
    `Hi ${name},`,
    "",
    `Good news: your sign-up request${institution ? ` for ${institution}` : ""} has been approved.`,
    input.kind ? `Role: ${input.kind}.` : "",
    "",
    input.signInUrl ? `Sign in here: ${input.signInUrl}` : "You can now sign in to Acadence with your account.",
    "",
    "If you have questions, reply to this email.",
  ]
    .filter(Boolean)
    .join("\n");

  const rejectedBody = [
    `Hi ${name},`,
    "",
    `Your sign-up request${institution ? ` for ${institution}` : ""} was not approved.`,
    input.reviewNote ? `Reason: ${input.reviewNote}` : "",
    "",
    "If you think this is a mistake, contact your institution administrator.",
  ]
    .filter(Boolean)
    .join("\n");

  const text = input.decision === "approved" ? approvedBody : rejectedBody;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject,
        text,
        html: `<div style="font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.6;color:#0f172a"><p>${text.replace(/\n/g, "<br/>")}</p></div>`,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("[email] signup decision email rejected", response.status, detail);
      return { sent: false, error: "The email provider rejected the message." };
    }

    return { sent: true };
  } catch (error) {
    console.error("[email] signup decision email failed", error);
    return { sent: false, error: "The email provider could not be reached." };
  }
}
