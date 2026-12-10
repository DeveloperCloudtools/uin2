import { prisma } from "@/lib/prisma";
import { sendConfiguredEmail } from "@/lib/email";
import {
  generatePasswordResetCode,
  hashPasswordResetCode,
  isPasswordResetAccountActive,
  isPasswordResetRequestCoolingDown,
  PASSWORD_RESET_CODE_TTL_MS,
  PASSWORD_RESET_REQUEST_COOLDOWN_MS,
} from "@/lib/passwordReset.mjs";

const genericResponse = {
  success: true,
  message:
    "Se existir uma conta associada a este email, receberá um código para repor a palavra-passe.",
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

  if (!isValidEmail(email)) {
    return Response.json(
      { success: false, message: "Introduza um endereço de email válido." },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.users_FO.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        created_at: true,
        account_duration: true,
        password_reset_requested_at: true,
      },
    });

    const now = new Date();
    if (
      !user?.password ||
      !isPasswordResetAccountActive(user, now) ||
      isPasswordResetRequestCoolingDown(user.password_reset_requested_at, now)
    ) {
      return Response.json(genericResponse);
    }

    const code = generatePasswordResetCode();
    const codeHash = hashPasswordResetCode(
      code,
      process.env.EMAIL_PASSWORD_ENCRYPTION_KEY
    );
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_CODE_TTL_MS);
    const requestedBefore = new Date(
      now.getTime() - PASSWORD_RESET_REQUEST_COOLDOWN_MS
    );

    const requestClaim = await prisma.users_FO.updateMany({
      where: {
        id: user.id,
        password: user.password,
        OR: [
          { password_reset_requested_at: null },
          { password_reset_requested_at: { lte: requestedBefore } },
        ],
      },
      data: {
        password_reset_code_hash: codeHash,
        password_reset_expires_at: expiresAt,
        password_reset_attempts: 0,
        password_reset_requested_at: now,
        updated_at: now,
      },
    });

    if (requestClaim.count !== 1) {
      return Response.json(genericResponse);
    }

    try {
      await sendConfiguredEmail({
        to: user.email,
        subject: "Código para repor a palavra-passe",
        text: `O código para repor a sua palavra-passe é: ${code}\n\nO código é válido por 10 minutos. Se não pediu esta reposição, ignore este email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px"><h2>Reposição da palavra-passe</h2><p>Use este código para definir uma nova palavra-passe:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px;text-align:center;padding:20px;background:#f3f4f6;border-radius:12px">${code}</p><p>O código é válido por 10 minutos. Se não pediu esta reposição, ignore este email.</p></div>`,
      });
    } catch (error) {
      await prisma.users_FO.updateMany({
        where: {
          id: user.id,
          password_reset_code_hash: codeHash,
        },
        data: {
          password_reset_code_hash: null,
          password_reset_expires_at: null,
          password_reset_attempts: 0,
          password_reset_requested_at: null,
          updated_at: new Date(),
        },
      });
      throw error;
    }

    return Response.json(genericResponse);
  } catch (error) {
    console.error("FO PASSWORD RESET REQUEST ERROR:", error);
    return Response.json(
      {
        success: false,
        message: "Não foi possível enviar o código. Tente novamente mais tarde.",
      },
      { status: 500 }
    );
  }
}
