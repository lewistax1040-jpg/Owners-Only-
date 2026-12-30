import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return res;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(
        values: {
          name: string;
          value: string;
          options?: Parameters<typeof res.cookies.set>[2];
        }[],
      ) {
        values.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        values.forEach(({ name, value, options }) => {
          if (options) res.cookies.set(name, value, options);
          else res.cookies.set(name, value);
        });
      },
    },
  });

  await supabase.auth.getClaims();
  return res;
}
