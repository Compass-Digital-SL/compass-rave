import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { authConfig } from "@/auth.config";
import { db } from "@/lib/db";
import { authorizePassword } from "@/lib/auth/credentials";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      // On a session update (e.g. after vendor approval) re-read the role from the database.
      // Client-sent update data is ignored, so a user cannot raise their own role.
      if (params.trigger === "update" && token.sub) {
        const user = await db.user.findUnique({ where: { id: token.sub }, select: { role: true } });
        if (user) token.role = user.role;
      }
      return token;
    },
  },
  adapter: PrismaAdapter(db),
  providers: [
    ...authConfig.providers,
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: (raw, request) => authorizePassword(raw, request),
    }),
  ],
});
