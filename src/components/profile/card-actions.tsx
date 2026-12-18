"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export function CardActions({
  slug,
  profileId,
  serverIsAdmin,
}: {
  slug: string;
  profileId: string;
  serverIsAdmin?: boolean;
}) {
  const { isAdmin } = useAuth();
  const showAdmin = serverIsAdmin || isAdmin;

  return (
    <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
      <Link
        href={`/p/${slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-obsidian hover:text-orange transition-colors"
      >
        <Eye className="h-3.5 w-3.5" /> View
      </Link>
      {showAdmin && (
        <Link
          href={`/dashboard/${profileId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-graphite hover:text-orange transition-colors"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Link>
      )}
    </div>
  );
}
