"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/lib/admin/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState | undefined, FormData>(
    loginAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="username" className="text-xs font-medium text-neutral-600">
          Username Admin
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoFocus
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="admin"
          required
          className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="password" className="text-xs font-medium text-neutral-600">
          Password Admin
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••••"
          required
          className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
        />
      </div>

      {state?.error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{state.error}</p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="h-10 w-full rounded-xl bg-shopee text-sm font-semibold text-white transition-colors hover:bg-shopee-dark disabled:opacity-50"
      >
        {pending ? "Memeriksa…" : "Masuk Panel Admin"}
      </button>
    </form>
  );
}
