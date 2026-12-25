// Dedicated sign-in and account creation screen for the coaching centre.
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { LineChart, ScanFace, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MEERA, signIn } from "@/lib/auth-store";
import { api } from "@/lib/api";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Login", "Sign in to EduTrack AI."),
  component: LoginPage,
});

const highlights = [
  { icon: ScanFace, text: "Live attention signals from your classroom" },
  { icon: LineChart, text: "Clear session reports teachers can act on" },
  { icon: ShieldCheck, text: "Consent-first, local-only record keeping" },
];

function LoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const complete = async (
    name = MEERA.name,
    email = MEERA.email,
    password = "demo1234",
    signup = false,
  ) => {
    setError(null);
    try {
      const account = signup
        ? await api.signup(name.trim() || MEERA.name, email.trim() || MEERA.email, password)
        : await api.login(email.trim() || MEERA.email, password);
      signIn(account);
      void navigate({ to: "/active-classes" });
    } catch (reason) {
      // The dashboard is intentionally usable as a standalone local demo. If the
      // optional API is not running, keep all demo data in this browser instead.
      if (reason instanceof TypeError) {
        signIn({
          ...MEERA,
          name: signup ? name.trim() || MEERA.name : MEERA.name,
          email: signup ? email.trim() || MEERA.email : MEERA.email,
        });
        void navigate({ to: "/active-classes" });
        return;
      }
      setError(reason instanceof Error ? reason.message : "Unable to sign in.");
    }
  };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void complete(
      String(form.get("name") || ""),
      String(form.get("email") || ""),
      String(form.get("password") || ""),
    );
  }
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <Logo className="text-sidebar-accent-foreground" />
        <div>
          <p className="label-caps [--label-color:var(--highlight)]">Saraswati Coaching Classes</p>
          <h1 className="mt-3 max-w-md text-3xl font-semibold leading-tight text-sidebar-accent-foreground">
            Teaching insight, with people and privacy at the centre.
          </h1>
          <ul className="mt-8 grid max-w-md divide-y divide-sidebar-border border-y border-sidebar-border text-sm">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 py-3">
                <Icon className="size-4 text-highlight" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs opacity-70">
          AI feedback is an instructional aid, never a disciplinary score.
        </p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Logo className="lg:hidden" />
          <h1 className="mt-8 text-2xl font-semibold tracking-tight lg:mt-0">
            Welcome to EduTrack AI
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in to your coaching centre workspace.
          </p>
          <form onSubmit={submit} className="mt-6 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={MEERA.name} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" defaultValue={MEERA.email} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                minLength={4}
                required
                placeholder="Enter your password"
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg">
              Sign in
            </Button>
          </form>
          <Button variant="outline" className="mt-3 w-full" onClick={() => void complete()}>
            Sign in as Meera Joshi — Admin, Saraswati Coaching Classes
          </Button>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            New to EduTrack?{" "}
            <button
              className="font-medium text-brand underline underline-offset-2"
              onClick={() => void complete(MEERA.name, MEERA.email, "demo1234", true)}
            >
              Create your account
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
