"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { useTranslations } from "@/app/hooks/useTranslations";

export default function Login() {
  const t = useTranslations();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await signIn("credentials", {
      redirect: false,
      username,
      password,
    });

    setLoading(false);

    if (res?.error) {
      setError(t.backend.login.invalidCredentials);
      return;
    }

    window.location.href = "/backend";
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-tr from-red-500 via-white to-white px-4">

      {/* CARD (GLASS EFFECT) */}
      <div className="w-full max-w-sm bg-white/60 backdrop-blur-xl border border-white/40 rounded-3xl shadow-2xl p-6">

        {/* HEADER */}
        <div className="flex flex-col items-center gap-3 mb-6">
          <div className="text-3xl font-extrabold text-gray-900">
            {t.backend.login.title}
          </div>

          <p className="text-sm text-gray-600 text-center">
            {t.backend.login.subtitle}
          </p>
        </div>

        {/* FORM */}
        <form onSubmit={handleLogin} className="flex flex-col gap-4">

          {/* USERNAME */}
          <input
            type="text"
            placeholder={t.backend.login.username}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-11 w-full border border-gray-200 rounded-lg px-3 text-sm outline-none focus:border-red-500 bg-white/70"
          />

          {/* PASSWORD */}
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              placeholder={t.geral.signValues.password}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full border border-gray-200 rounded-lg bg-white/70 px-3 pr-10 text-sm outline-none focus:border-red-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? t.geral.signValues.hidePassword : t.geral.signValues.showPassword}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-700"
            >
              {showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
            </button>
          </div>

          {/* ERROR */}
          {error && (
            <div className="text-red-500 text-sm text-center">
              {error}
            </div>
          )}

          {/* BUTTON */}
          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition"
          >
            {loading ? t.signIn.signingIn : t.signIn.enter}
          </button>

        </form>

      </div>
    </div>
  );
}