import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-24">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-2 mb-6 text-sm text-zinc-500">We will email you a link. No password needed.</p>
      {/* The form reads ?error= from the URL, so it renders at request time. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
