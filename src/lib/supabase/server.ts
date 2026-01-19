import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";
import type { Database } from "@/types/database";

export function createSupabaseServerClient() {
  const cookieStore = cookies();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      "Supabase credentials are missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  async function getStore() {
    // cookies() pode ser síncrono ou retornar uma Promise nas Server Components
    // @ts-expect-error - runtime handles promise/sync
    return typeof cookieStore.then === "function" ? await cookieStore : cookieStore;
  }

  return createServerClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      async get(name: string) {
        const store = await getStore();
        return store?.get?.(name)?.value;
      },
      async set(name: string, value: string, options) {
        const store = await getStore();
        if (typeof store?.set !== "function") return;
        try {
          store.set({ name, value, ...options });
        } catch {
          // Em Server Components não é permitido setar cookies; ignore.
          return;
        }
      },
      async remove(name: string, options) {
        const store = await getStore();
        if (typeof store?.set !== "function") return;
        try {
          store.set({ name, value: "", ...options, maxAge: 0 });
        } catch {
          return;
        }
      },
    },
  });
}
