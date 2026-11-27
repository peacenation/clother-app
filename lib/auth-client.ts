import { createAuthClient } from "better-auth/react";

const authClient = createAuthClient();

type ClotherSession = {
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    group: "customer" | "admin";
    adminType?: "designer" | "support" | null;
    market?: string | null;
    image?: string | null;
  };
  session: Record<string, unknown>;
};

export function useSession() {
  const state = authClient.useSession();

  return {
    session: (state.data ?? null) as unknown as ClotherSession | null,
    loading: state.isPending,
    error: state.error,
  };
}

export function signIn(
  provider: string,
  options: {
    email: string;
    password: string;
    callbackURL?: string;
  }
) {
  if (provider !== "email") {
    return Promise.reject(new Error("Unsupported sign-in method."));
  }

  return authClient.signIn.email(options);
}

export function signUp(options: {
  email: string;
  password: string;
  name?: string;
  callbackURL?: string;
}) {
  return authClient.signUp.email({
    email: options.email,
    password: options.password,
    name: options.name || options.email.split("@")[0],
    callbackURL: options.callbackURL,
  });
}

export function signOut() {
  return authClient.signOut();
}
