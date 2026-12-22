import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(128),
});

const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use at most 128 characters.");

export const resetRequestSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ token: z.string().max(200), password: newPassword, confirm: z.string().max(200) })
  .refine((v) => v.password === v.confirm, { error: "The two passwords are not the same.", path: ["confirm"] });

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  password: newPassword,
});
