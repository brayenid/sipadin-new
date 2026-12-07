import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "./auth.config";
import { checkLoginRateLimit, recordLoginFailure, resetLoginAttempts } from "./rate-limit";

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: process.env.AUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  logger: {
    error(error) {
      if (
        error.name === "CredentialsSignin" ||
        (error as any)?.type === "CredentialsSignin" ||
        error.message?.includes("CredentialsSignin")
      ) {
        return;
      }
      console.error("[auth][error]", error);
    },
  },
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const rawUsername = parsed.data.username;
        const cleanUsername = rawUsername.trim().replace(/^@+/, "");
        const password = parsed.data.password;

        if (!cleanUsername) return null;

        // 1. Cek Rate Limit (Maksimal 5 percobaan gagal per 15 menit)
        const rateCheck = checkLoginRateLimit(cleanUsername);
        if (!rateCheck.allowed) {
          console.warn(`[auth] Rate limit lockout for username: ${cleanUsername}`);
          return null;
        }

        try {
          let user = await prisma.user.findFirst({
            where: {
              username: {
                equals: cleanUsername,
                mode: "insensitive",
              },
            },
            include: { team: true },
          });

          // Fallback jika akun lama tersimpan dengan spasi atau awalan @
          if (!user && rawUsername !== cleanUsername) {
            user = await prisma.user.findFirst({
              where: {
                username: {
                  equals: rawUsername,
                  mode: "insensitive",
                },
              },
              include: { team: true },
            });
          }

          if (!user) {
            recordLoginFailure(cleanUsername);
            return null;
          }

          let isValid = await bcrypt.compare(password, user.passwordHash);
          if (!isValid && password !== password.trim()) {
            isValid = await bcrypt.compare(password.trim(), user.passwordHash);
          }

          if (!isValid) {
            recordLoginFailure(cleanUsername);
            return null;
          }

          // Login Berhasil -> Reset counter kegagalan
          resetLoginAttempts(cleanUsername);

          return {
            id: user.id,
            name: user.name,
            email: user.username,
            role: user.role,
            teamId: user.teamId,
            teamName: user.team?.name || "",
          };
        } catch (error: any) {
          console.error("[auth] authorize error:", error);
          return null;
        }
      },
    }),
  ],
});
