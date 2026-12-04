import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { CenteredPage } from "@/components/ui";

export const metadata: Metadata = { title: "Sign In" };

export default function LoginPage() {
  return (
    <CenteredPage beam>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted">
          We will email you a link. No password needed.
        </p>
      </div>
      {/* The form reads ?error= from the URL, so it renders at request time. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </CenteredPage>
  );
}
