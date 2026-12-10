import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  isPasswordResetCode,
  isPasswordResetAccountActive,
  passwordResetCodeMatches,
  PASSWORD_RESET_MAX_ATTEMPTS,
} from "@/lib/passwordReset.mjs";

const invalidCodeResponse = {
  success: false,
  message: "O código é inválido ou expirou. Peça um novo código.",
};

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 255 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const newPassword = body?.new_password;
  const confirmPassword = body?.confirm_password;

  if (!isValidEmail(email) || !isPasswordResetCode(code)) {
    return Response.json(invalidCodeResponse, { status: 400 });
  }

  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  ) {
    return Response.json(
      {
        success: false,
        message:
          "A nova palavra-passe deve ter pelo menos 8 caracteres e no máximo 72 bytes.",
      },
      { status: 400 }
    );
  }

  if (typeof confirmPassword !== "string" || newPassword !== confirmPassword) {
    return Response.json(
      { success: false, message: "As palavras-passe não coincidem." },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.users_FO.findUnique({
      where: { email },
      select: {
        id: true,
        password: true,
        created_at: true,
        account_duration: true,
        password_reset_code_hash: true,
        password_reset_expires_at: true,
        password_reset_attempts: true,
      },
    });

    const now = new Date();
    if (
      !user?.password ||
      !user?.password_reset_code_hash ||
      !user.password_reset_expires_at ||
      user.password_reset_expires_at <= now ||
      user.password_reset_attempts >= PASSWORD_RESET_MAX_ATTEMPTS ||
      !isPasswordResetAccountActive(user, now)
    ) {
      return Response.json(invalidCodeResponse, { status: 400 });
    }

    const secret = process.env.EMAIL_PASSWORD_ENCRYPTION_KEY;
    if (
      !passwordResetCodeMatches(
        code,
        user.password_reset_code_hash,
        secret
      )
    ) {
      await prisma.users_FO.updateMany({
        where: {
          id: user.id,
          password_reset_code_hash: user.password_reset_code_hash,
          password_reset_attempts: { lt: PASSWORD_RESET_MAX_ATTEMPTS },
        },
        data: {
          password_reset_attempts: { increment: 1 },
        },
      });
      return Response.json(invalidCodeResponse, { status: 400 });
    }

    const password = await bcrypt.hash(newPassword, 12);
    const updatedUser = await prisma.users_FO.updateMany({
      where: {
        id: user.id,
        password_reset_code_hash: user.password_reset_code_hash,
        password_reset_expires_at: { gt: now },
        password_reset_attempts: { lt: PASSWORD_RESET_MAX_ATTEMPTS },
      },
      data: {
        password,
        password_reset_code_hash: null,
        password_reset_expires_at: null,
        password_reset_attempts: 0,
        session_token: null,
        session_expires_at: null,
        updated_at: now,
      },
    });

    if (updatedUser.count !== 1) {
      return Response.json(invalidCodeResponse, { status: 400 });
    }

    return Response.json({
      success: true,
      message: "Palavra-passe reposta. Já pode iniciar sessão.",
    });
  } catch (error) {
    console.error("FO PASSWORD RESET CONFIRM ERROR:", error);
    return Response.json(
      {
        success: false,
        message: "Não foi possível repor a palavra-passe. Tente novamente.",
      },
      { status: 500 }
    );
  }
}
