"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { sendMagicLink } from "@/app/actions/auth";
import { initialFormState } from "@/lib/forms";
import { buttonClass, FormMessage, inputClass, labelClass } from "./ui";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(sendMagicLink, initialFormState);
  const linkFailed = useSearchParams().get("error") === "link";

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          spellCheck={false}
          placeholder="you@company.com"
          defaultValue={state.values?.email}
          className={inputClass}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass} w-full`}
      >
        {pending ? "Sending…" : "Send sign-in link"}
      </button>
      {linkFailed && !state.error && !state.message && (
        <FormMessage state={{ error: "That sign-in link is invalid or expired. Request a new one." }} />
      )}
      <FormMessage state={state} />
    </form>
  );
}
