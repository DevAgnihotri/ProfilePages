"use client";

import Link from "next/link";
import { LogIn, LogOut, Plus } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { clearLocalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export function HeaderAuth() {
  const { user, isAdmin } = useAuth();
  const router = useRouter();
  const supabase = createClient();

  const handleSignOut = async () => {
    clearLocalUser();
    await supabase.auth.signOut();
    router.refresh();
  };

  return (
    <div className="flex items-center gap-4">
      {user ? (
        <>
          <span className="text-xs text-dust truncate max-w-[150px] sm:max-w-none">
            {user.email}
          </span>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 font-display text-sm text-snow/80 hover:text-orange transition-colors"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </>
      ) : (
        <Link
          href="/auth"
          className="flex items-center gap-1.5 font-display text-sm text-snow/80 hover:text-orange transition-colors"
        >
          <LogIn className="h-4 w-4" /> Admin sign in
        </Link>
      )}
    </div>
  );
}

export function CreateProfileButton() {
  const { isAdmin } = useAuth();

  if (!isAdmin) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 self-start">
      <Link
        href="/dashboard/new?type=student"
        className="inline-flex items-center gap-2 rounded-md bg-orange px-5 py-3.5 font-display text-sm font-medium uppercase tracking-[0.08em] text-azure transition-colors hover:bg-snow hover:text-obsidian shadow-sm"
      >
        <Plus className="h-4 w-4" /> New student
      </Link>
      <Link
        href="/dashboard/new?type=staff"
        className="inline-flex items-center gap-2 rounded-md border border-snow/30 bg-obsidian px-5 py-3.5 font-display text-sm font-medium uppercase tracking-[0.08em] text-snow transition-colors hover:border-orange hover:text-orange shadow-sm"
      >
        <Plus className="h-4 w-4" /> New staff
      </Link>
      <Link
        href="/staff"
        className="inline-flex items-center gap-2 rounded-md border border-dust/30 px-4 py-3.5 font-display text-xs font-medium uppercase tracking-[0.08em] text-dust transition-colors hover:border-orange hover:text-orange"
      >
        Staff pages
      </Link>
    </div>
  );
}
