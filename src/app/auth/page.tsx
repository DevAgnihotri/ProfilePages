"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isAllowedCredentials, setLocalUser, getLocalUser } from "@/lib/auth";

export default function AuthPage() {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentUser, setCurrentUser] = useState<string | null>(null);

  useEffect(() => {
    const local = getLocalUser();
    if (local) {
      setCurrentUser(local.email);
    } else {
      supabase.auth.getUser().then(({ data }) => {
        if (data.user?.email) setCurrentUser(data.user.email);
      });
    }
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");

    // Fallback/demo credentials check
    if (isAllowedCredentials(email, password)) {
      setLocalUser(email.includes("@") ? email : `${email}@gmail.com`, "devagnihotri");
      setBusy(false);
      router.push("/dashboard/new");
      router.refresh();
      return;
    }

    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setMsg(error.message);
      } else {
        router.push("/dashboard/new");
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/api/auth/callback` },
      });
      setMsg(error ? error.message : "Check your email to confirm your account, then sign in.");
    }
    setBusy(false);
  };

  const handleGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/api/auth/callback` },
    });
    if (error) setMsg(error.message);
  };

  const inputClass =
    "w-full rounded-md border border-border bg-card px-4 py-3 text-obsidian focus:border-orange focus:outline-none";

  return (
    <div className="grid min-h-screen place-items-center bg-obsidian px-5">
      <div className="w-full max-w-md rounded-md bg-snow p-8 md:p-10">
        <Link href="/" className="label-mono text-graphite hover:text-orange">
          ← All profiles
        </Link>
        <h1 className="mt-6 text-display-md text-obsidian">
          {mode === "in" ? "Admin sign in" : "Create account"}
        </h1>
        <p className="mt-2 text-sm text-graphite">
          {currentUser
            ? `Signed in as ${currentUser}`
            : "Sign in to create and edit student profiles."}
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <input
            className={inputClass}
            type="text"
            required
            placeholder="Email or username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className={inputClass}
            type="password"
            required
            minLength={1}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            disabled={busy}
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-orange py-3.5 font-display text-sm uppercase tracking-[0.08em] text-azure transition-colors hover:bg-obsidian hover:text-snow disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{mode === "in" ? "Signing in..." : "Creating account..."}</span>
              </>
            ) : (
              <span>{mode === "in" ? "Sign in" : "Sign up"}</span>
            )}
          </button>
        </form>

        {msg && <p className="mt-4 text-sm text-destructive">{msg}</p>}

        <button
          onClick={() => setMode(mode === "in" ? "up" : "in")}
          type="button"
          className="mt-6 text-sm text-graphite underline-offset-4 hover:underline"
        >
          {mode === "in" ? "No account? Sign up" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
