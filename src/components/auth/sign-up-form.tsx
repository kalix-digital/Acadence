"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, Building2, Loader2, ShieldCheck } from "lucide-react";
import { signUpAction, type SignUpState } from "@/app/(auth)/sign-up/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INSTITUTION_TYPES, type StaffType } from "@/types/database";

const initialState: SignUpState = { status: "idle" };

const selectClass =
  "h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 dark:bg-input/30";

export type SignUpKind = "institution" | "lecturer" | "staff" | "student";

const COPY: Record<SignUpKind, { heading: string; blurb: string; submit: string; step: string }> = {
  institution: {
    heading: "Register your institution",
    blurb:
      "Tell us who you are. A platform super admin approves the institution before it goes live, then the Orvia team sets up your structure.",
    submit: "Apply for an institution account",
    step: "Institution registration",
  },
  staff: {
    heading: "Staff sign-up",
    blurb:
      "Choose teaching staff or non-teaching staff. Teaching staff claim their staff number on the institution's roster.",
    submit: "Request staff access",
    step: "Staff onboarding",
  },
  lecturer: {
    heading: "Staff sign-up",
    blurb:
      "Your staff number must already be on your institution's roster. You will be linked once the institution approves the claim.",
    submit: "Request staff access",
    step: "Staff onboarding",
  },
  student: {
    heading: "Student sign-up",
    blurb:
      "Choose either your matriculation number or your JAMB registration number, and use the one on your institution's record.",
    submit: "Request student access",
    step: "Student onboarding",
  },
};

function Field({
  htmlFor,
  label,
  hint,
  error,
  children,
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-xs font-semibold text-[#253451]">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-[0.7rem] leading-relaxed text-muted-foreground">{hint}</p>}
      {error && <p className="text-[0.7rem] text-destructive">{error}</p>}
    </div>
  );
}

export function SignUpForm({
  kind,
  configured,
  institutions,
  programmes = [],
  defaultInstitutionId = "",
  lockInstitution = false,
  defaultEmail = "",
  inviteToken = "",
  defaultStaffType = "teaching",
}: {
  kind: SignUpKind;
  configured: boolean;
  institutions: { id: string; name: string }[];
  programmes?: { id: string; name: string; code: string; institutionId: string }[];
  defaultInstitutionId?: string;
  lockInstitution?: boolean;
  defaultEmail?: string;
  inviteToken?: string;
  defaultStaffType?: StaffType;
}) {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);
  const copy = COPY[kind];
  const errors = state.fieldErrors ?? {};
  const [institutionId, setInstitutionId] = useState(
    defaultInstitutionId || (institutions.length === 1 ? institutions[0].id : ""),
  );
  const [identifierType, setIdentifierType] = useState<"matric" | "jamb">("matric");
  const [staffType, setStaffType] = useState<StaffType>(
    defaultStaffType === "non_teaching" ? "non_teaching" : "teaching",
  );
  const availableProgrammes = programmes.filter(
    (programme) => programme.institutionId === institutionId,
  );
  const lockedInstitution = lockInstitution
    ? institutions.find((institution) => institution.id === institutionId)
    : null;
  const isInvited = Boolean(inviteToken);
  const isStaff = kind === "staff" || kind === "lecturer";

  return (
    <div className="mx-auto w-full max-w-[40rem]">
      {kind !== "institution" && (
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-3.5" /> Choose again
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex h-9 items-center rounded-full border border-border/80 bg-white/75 px-4 text-xs font-semibold text-[#0B1630] backdrop-blur transition-colors hover:border-primary/30 hover:bg-white"
          >
            Sign in
          </Link>
        </div>
      )}

      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-5 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-8">
        <div className="flex items-start gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#E9F1FF] to-[#DCEAFF] text-primary ring-1 ring-primary/10">
            {kind === "institution" ? <Building2 className="size-5" /> : <ShieldCheck className="size-5" />}
          </span>
          <div>
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.16em] text-primary">{copy.step}</p>
            <h1 className="mt-1.5 font-heading text-[1.8rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126] sm:text-[2rem]">
              {copy.heading}
            </h1>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{copy.blurb}</p>

        {isInvited && (
          <p className="mt-4 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            You accepted an invitation. Create your {kind === "student" ? "student" : "staff"} account
            and confirm your email. Your role is assigned automatically after you confirm.
          </p>
        )}

        <form action={formAction} className="mt-6 space-y-4">
          <input type="hidden" name="kind" value={kind} />
          {inviteToken && <input type="hidden" name="inviteToken" value={inviteToken} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field htmlFor="firstName" label="First name" error={errors.firstName}>
              <Input id="firstName" name="firstName" autoComplete="given-name" required className="h-11 rounded-xl" />
            </Field>
            <Field htmlFor="lastName" label="Last name" error={errors.lastName}>
              <Input id="lastName" name="lastName" autoComplete="family-name" required className="h-11 rounded-xl" />
            </Field>
          </div>

          <Field
            htmlFor="email"
            label="Personal email address"
            hint={isInvited ? undefined : "This is your login. It does not have to be a school address."}
            error={errors.email}
          >
            {isInvited ? (
              <>
                <input type="hidden" name="email" value={defaultEmail} />
                <p className="flex h-11 items-center rounded-xl border border-input bg-muted/40 px-3.5 text-sm">
                  {defaultEmail}
                </p>
                <p className="text-[0.7rem] text-muted-foreground">
                  The account is created for the address the invitation was sent to.
                </p>
              </>
            ) : (
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={defaultEmail || undefined}
                className="h-11 rounded-xl"
              />
            )}
          </Field>

          <Field
            htmlFor="password"
            label="Password"
            hint="At least 10 characters."
            error={errors.password}
          >
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              className="h-11 rounded-xl"
            />
          </Field>

          {kind === "institution" ? (
            <>
              <Field htmlFor="institutionName" label="Institution name" error={errors.institutionName}>
                <Input id="institutionName" name="institutionName" required className="h-11 rounded-xl" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  htmlFor="institutionSlug"
                  label="Short address"
                  hint="Optional; we derive it from the name."
                  error={errors.institutionSlug}
                >
                  <Input
                    id="institutionSlug"
                    name="institutionSlug"
                    placeholder="unilag"
                    className="h-11 rounded-xl font-mono text-sm"
                  />
                </Field>
                <Field htmlFor="institutionType" label="Type" error={errors.institutionType}>
                  <select id="institutionType" name="institutionType" className={selectClass} defaultValue="university">
                    {INSTITUTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field htmlFor="phone" label="Phone" hint="Optional.">
                <Input id="phone" name="phone" type="tel" className="h-11 rounded-xl" />
              </Field>
            </>
          ) : (
            <>
              <Field htmlFor="institutionId" label="Institution" error={errors.institutionId}>
                {lockedInstitution ? (
                  <>
                    <input type="hidden" name="institutionId" value={lockedInstitution.id} />
                    <p className="flex h-11 items-center rounded-xl border border-input bg-muted/40 px-3.5 text-sm">
                      {lockedInstitution.name}
                    </p>
                  </>
                ) : (
                  <select
                    id="institutionId"
                    name="institutionId"
                    required
                    className={selectClass}
                    value={institutionId}
                    onChange={(event) => setInstitutionId(event.target.value)}
                  >
                    <option value="" disabled>
                      Choose your institution
                    </option>
                    {institutions.map((institution) => (
                      <option key={institution.id} value={institution.id}>
                        {institution.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>

              {isStaff ? (
                <>
                  {kind === "staff" && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#253451]">Staff type</p>
                      <div className="grid grid-cols-2 gap-2">
                        <label
                          className={`flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                            staffType === "teaching"
                              ? "border-primary bg-primary/5 font-medium text-[#0B1630]"
                              : "border-input text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          <input
                            type="radio"
                            name="staffType"
                            value="teaching"
                            checked={staffType === "teaching"}
                            onChange={() => setStaffType("teaching")}
                            className="accent-primary"
                          />
                          Teaching staff
                        </label>
                        <label
                          className={`flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                            staffType === "non_teaching"
                              ? "border-primary bg-primary/5 font-medium text-[#0B1630]"
                              : "border-input text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          <input
                            type="radio"
                            name="staffType"
                            value="non_teaching"
                            checked={staffType === "non_teaching"}
                            onChange={() => setStaffType("non_teaching")}
                            className="accent-primary"
                          />
                          Non-teaching staff
                        </label>
                      </div>
                      {errors.staffType ? (
                        <p className="text-[0.7rem] text-destructive">{errors.staffType}</p>
                      ) : (
                        <p className="text-[0.7rem] leading-relaxed text-muted-foreground">
                          Teaching staff are matched to the lecturer roster. Non-teaching staff
                          do not need a teaching roster record.
                        </p>
                      )}
                    </div>
                  )}

                  <Field
                    htmlFor="identifier"
                    label="Staff number"
                    hint={
                      kind === "staff" && staffType === "non_teaching"
                        ? "Your staff number as issued by your institution."
                        : "Exactly as it appears on your institution's roster."
                    }
                    error={errors.identifier}
                  >
                    <Input
                      id="identifier"
                      name="identifier"
                      required
                      className="h-11 rounded-xl font-mono text-sm uppercase"
                    />
                  </Field>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#253451]">Choose your identity number</p>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                          identifierType === "matric"
                            ? "border-primary bg-primary/5 font-medium text-[#0B1630]"
                            : "border-input text-muted-foreground hover:bg-muted/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="identifierType"
                          value="matric"
                          checked={identifierType === "matric"}
                          onChange={() => setIdentifierType("matric")}
                          className="accent-primary"
                        />
                        Matric number
                      </label>
                      <label
                        className={`flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                          identifierType === "jamb"
                            ? "border-primary bg-primary/5 font-medium text-[#0B1630]"
                            : "border-input text-muted-foreground hover:bg-muted/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="identifierType"
                          value="jamb"
                          checked={identifierType === "jamb"}
                          onChange={() => setIdentifierType("jamb")}
                          className="accent-primary"
                        />
                        JAMB number
                      </label>
                    </div>
                    {errors.identifierType ? (
                      <p className="text-[0.7rem] text-destructive">{errors.identifierType}</p>
                    ) : (
                      <p className="text-[0.7rem] leading-relaxed text-muted-foreground">
                        Pick the number you have on your institution&apos;s record.
                      </p>
                    )}
                  </div>

                  {identifierType === "matric" ? (
                    <Field
                      htmlFor="identifier"
                      label="Matriculation number"
                      hint="Exactly as it appears on your institution's roster."
                      error={errors.identifier}
                    >
                      <Input
                        id="identifier"
                        name="identifier"
                        required
                        className="h-11 rounded-xl font-mono text-sm uppercase"
                      />
                    </Field>
                  ) : (
                    <Field
                      htmlFor="alternateIdentifier"
                      label="JAMB registration number"
                      hint="Exactly as it appears on your JAMB result."
                      error={errors.alternateIdentifier}
                    >
                      <Input
                        id="alternateIdentifier"
                        name="alternateIdentifier"
                        required
                        className="h-11 rounded-xl font-mono text-sm uppercase"
                      />
                    </Field>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field htmlFor="level" label="Level" hint="Your current study level." error={errors.level}>
                      <select id="level" name="level" required className={selectClass} defaultValue="">
                        <option value="" disabled>
                          Choose your level
                        </option>
                        {[100, 200, 300, 400, 500, 600].map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      htmlFor="programmeId"
                      label="Programme"
                      hint="Choose Other if it is missing."
                      error={errors.programme}
                    >
                      <select
                        id="programmeId"
                        name="programmeId"
                        required
                        className={selectClass}
                        defaultValue=""
                      >
                        <option value="" disabled>
                          {institutionId
                            ? "Choose your programme"
                            : "Choose your institution first"}
                        </option>
                        {availableProgrammes.map((programme) => (
                          <option key={programme.id} value={programme.id}>
                            {programme.name} ({programme.code})
                          </option>
                        ))}
                        <option value="other">Other (not listed)</option>
                      </select>
                    </Field>
                  </div>
                </>
              )}
            </>
          )}

          {state.status === "error" && state.message && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
            >
              {state.message}
            </p>
          )}

          {state.status === "success" && state.message && (
            <p
              role="status"
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300"
            >
              {state.message}
            </p>
          )}

          <Button type="submit" disabled={pending || !configured} className="h-12 w-full rounded-2xl text-[0.95rem]">
            {pending && <Loader2 className="animate-spin" />}
            {copy.submit}
          </Button>

          {!configured && (
            <p className="rounded-xl border border-chart-5/30 bg-chart-5/10 px-3.5 py-2.5 text-xs text-chart-5">
              Supabase is not configured. Add your project URL and anon key to
              <span className="font-mono"> .env.local</span> to enable sign-up.
            </p>
          )}
        </form>

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          Already have an account?{" "}
          <Link href="/sign-in" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
          . Another kind of account?{" "}
          <Link href="/sign-up" className="font-semibold text-primary underline-offset-4 hover:underline">
            Choose again
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
