import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser, onLocalAuthChange, type LocalUser } from "@/lib/auth";

export function useAuth() {
  const [user, setUser] = useState<User | LocalUser | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const check = async (u: User | null) => {
      const local = getLocalUser();
      if (local) {
        setUser(local);
        setIsAdmin(true);
        setLoading(false);
        return;
      }
      setUser(u);
      if (u) {
        const { data } = await supabase.rpc("has_role", { _user_id: u.id, _role: "admin" });
        setIsAdmin(!!data);
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    };

    const unsubLocal = onLocalAuthChange((localUser) => {
      if (localUser) {
        setUser(localUser);
        setIsAdmin(true);
        setLoading(false);
      } else {
        supabase.auth.getUser().then(({ data }) => check(data.user));
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => check(session?.user ?? null), 0);
    });
    supabase.auth.getUser().then(({ data }) => check(data.user));

    return () => {
      unsubLocal();
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, isAdmin, loading };
}

