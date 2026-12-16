import { useState } from "react";
import { useTranslations } from "@/app/hooks/useTranslations";
import { FiEye, FiEyeOff } from "react-icons/fi";

function PasswordInput({
  visible,
  onToggle,
  wrapperClassName,
  inputClassName,
  style,
  ...inputProps
}) {
  const t = useTranslations();

  return (
    <div className={`relative ${wrapperClassName || ""}`}>
      <input
        {...inputProps}
        type={visible ? "text" : "password"}
        className={`${inputClassName} pr-12`}
        style={style}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? t.geral.signValues.hidePassword : t.geral.signValues.showPassword}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex items-center px-4 opacity-70 hover:opacity-100"
      >
        {visible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
      </button>
    </div>
  );
}

function SignInModal({
  showSignInModal,
  setShowSignInModal,
  onCreateAccount,
  theme,
  signInStep,
  setSignInStep,
  accessCode,
  setAccessCode,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  passwordResetCode,
  setPasswordResetCode,
  handleSignIn,
  signingIn,
  signInMessage,
  setSignInMessage,
  signInError,
  setSignInError,
}) {
  const t = useTranslations();
  const [visiblePasswords, setVisiblePasswords] = useState({});

  function togglePasswordVisibility(field) {
    setVisiblePasswords((current) => ({
      ...current,
      [field]: !current[field],
    }));
  }

  if (!showSignInModal) return null;

  function closeModal() {
    if (signingIn) return;

    setShowSignInModal(false);
    setSignInStep("method");

    setAccessCode("");
    setPassword("");
    setConfirmPassword("");

    setLoginEmail("");
    setLoginPassword("");
    setPasswordResetCode("");
    setVisiblePasswords({});
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4"
      onClick={closeModal}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl p-6 shadow-2xl"
        style={{
          background: theme.background,
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ESCOLHER MÉTODO */}
        {signInStep === "method" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.signIn}
            </h2>

            <p className="text-sm opacity-70 mb-6">
              {t.signIn.description}
            </p>

            <button
              type="button"
              onClick={() => setSignInStep("login")}
              className="w-full px-5 py-4 rounded-xl font-medium transition hover:scale-[1.02]"
              style={{
                background: theme.primary,
                color: "#fff",
              }}
            >
              {t.signIn.signInInfo}
            </button>

            <button
              type="button"
              onClick={() => setSignInStep("code")}
              className="w-full mt-3 px-5 py-4 rounded-xl font-medium transition hover:scale-[1.02] border"
              style={{
                borderColor: `${theme.text}33`,
                color: theme.text,
              }}
            >
              {t.signIn.signInCode}
            </button>

            <button
              type="button"
              onClick={() => {
                closeModal();
                onCreateAccount();
              }}
              className="w-full mt-4 text-sm font-medium underline"
              style={{ color: theme.primary }}
            >
              {t.signIn.createAccountPrompt}
            </button>

            <button
              type="button"
              onClick={closeModal}
              className="w-full mt-3 px-5 py-3 rounded-xl border"
              style={{
                borderColor: `${theme.text}33`,
                color: theme.text,
              }}
            >
              {t.geral.buttons.cancel}
            </button>
          </>
        )}

        {/* LOGIN COM EMAIL + PASSWORD */}
        {signInStep === "login" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.signIn}
            </h2>

            <p className="text-sm opacity-70 mb-6">
              {t.signIn.signInPathInfo}
            </p>

            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder={t.geral.signValues.email}
              disabled={signingIn}
              autoFocus
              className="w-full px-4 py-3 rounded-xl border outline-none mb-3 disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            <PasswordInput
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder={t.geral.signValues.password}
              disabled={signingIn}
              visible={Boolean(visiblePasswords.login)}
              onToggle={() => togglePasswordVisibility("login")}
              wrapperClassName="mb-4"
              inputClassName="w-full px-4 py-3 rounded-xl border outline-none disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !signingIn) {
                  handleSignIn();
                }
              }}
            />

            <button
              type="button"
              onClick={() => {
                setSignInStep("password_reset_request");
                setPasswordResetCode("");
                setPassword("");
                setConfirmPassword("");
                setSignInError("");
                setSignInMessage("");
              }}
              disabled={signingIn}
              className="mb-4 text-sm underline disabled:opacity-50"
              style={{ color: theme.primary }}
            >
              {t.signIn.forgotPassword}
            </button>

            {signInError && (
              <p className="text-sm text-red-500 mb-4">
                {signInError}
              </p>
            )}

            {signInMessage && (
              <p className="text-sm text-green-600 mb-4">
                {signInMessage}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setSignInStep("method");
                  setLoginEmail("");
                  setLoginPassword("");
                }}
                disabled={signingIn}
                className="px-5 py-3 rounded-xl border"
                style={{
                  borderColor: `${theme.text}33`,
                  color: theme.text,
                }}
              >
                {t.geral.buttons.back}
              </button>

              <button
                type="button"
                onClick={handleSignIn}
                disabled={
                  signingIn ||
                  !loginEmail.trim() ||
                  !loginPassword
                }
                className="px-5 py-3 rounded-xl font-medium disabled:opacity-50"
                style={{
                  background: theme.primary,
                  color: "#fff",
                }}
              >
                {signingIn ? t.signIn.signingIn : t.signIn.enter}
              </button>
            </div>
          </>
        )}

        {signInStep === "password_reset_request" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.resetPasswordTitle}
            </h2>
            <p className="text-sm opacity-70 mb-6">
              {t.signIn.resetPasswordDescription}
            </p>

            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder={t.geral.signValues.email}
              disabled={signingIn}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && !signingIn) handleSignIn();
              }}
              className="mb-4 w-full rounded-xl border px-4 py-3 outline-none disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            {signInError && (
              <p className="mb-4 text-sm text-red-500">{signInError}</p>
            )}
            {signInMessage && (
              <p className="mb-4 text-sm text-green-600">{signInMessage}</p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setSignInStep("login");
                  setSignInError("");
                  setSignInMessage("");
                }}
                disabled={signingIn}
                className="rounded-xl border px-5 py-3"
                style={{
                  borderColor: `${theme.text}33`,
                  color: theme.text,
                }}
              >
                {t.geral.buttons.back}
              </button>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn || !loginEmail.trim()}
                className="rounded-xl px-5 py-3 font-medium disabled:opacity-50"
                style={{ background: theme.primary, color: "#fff" }}
              >
                {signingIn
                  ? t.signIn.sendResetCodeLoading
                  : t.signIn.sendResetCode}
              </button>
            </div>
          </>
        )}

        {signInStep === "password_reset" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.resetPasswordTitle}
            </h2>
            <p className="text-sm opacity-70 mb-4">
              {t.signIn.resetCodePrompt} {loginEmail}.{" "}
              {t.signIn.resetCodeValidity}
            </p>

            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={passwordResetCode}
              onChange={(e) =>
                setPasswordResetCode(e.target.value.replace(/\D/g, ""))
              }
              placeholder={t.signIn.resetCodePlaceholder}
              disabled={signingIn}
              autoFocus
              className="mb-3 w-full rounded-xl border px-4 py-3 text-center text-xl tracking-[0.4em] outline-none disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.signIn.newPasswordPlaceholder}
              disabled={signingIn}
              minLength={8}
              autoComplete="new-password"
              visible={Boolean(visiblePasswords.reset)}
              onToggle={() => togglePasswordVisibility("reset")}
              wrapperClassName="mb-3"
              inputClassName="w-full rounded-xl border px-4 py-3 outline-none disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t.geral.signValues.confirmPassword}
              disabled={signingIn}
              minLength={8}
              autoComplete="new-password"
              visible={Boolean(visiblePasswords.resetConfirm)}
              onToggle={() => togglePasswordVisibility("resetConfirm")}
              wrapperClassName="mb-4"
              inputClassName="w-full rounded-xl border px-4 py-3 outline-none disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            {signInError && (
              <p className="mb-4 text-sm text-red-500">{signInError}</p>
            )}
            {signInMessage && (
              <p className="mb-4 text-sm text-green-600">{signInMessage}</p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setSignInStep("password_reset_request");
                  setPasswordResetCode("");
                  setPassword("");
                  setConfirmPassword("");
                  setSignInError("");
                  setSignInMessage("");
                }}
                disabled={signingIn}
                className="rounded-xl border px-5 py-3"
                style={{
                  borderColor: `${theme.text}33`,
                  color: theme.text,
                }}
              >
                {t.signIn.requestAnotherCode}
              </button>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={
                  signingIn ||
                  passwordResetCode.length !== 6 ||
                  !password ||
                  !confirmPassword
                }
                className="rounded-xl px-5 py-3 font-medium disabled:opacity-50"
                style={{ background: theme.primary, color: "#fff" }}
              >
                {signingIn
                  ? t.signIn.resetPasswordLoading
                  : t.signIn.resetPasswordButton}
              </button>
            </div>
          </>
        )}

        {/* INTRODUZIR CÓDIGO */}
        {signInStep === "code" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.accessCode}
            </h2>

            <p className="text-sm opacity-70 mb-6">
              {t.signIn.accessCodeInfo}
            </p>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={accessCode}
              onChange={(e) =>
                setAccessCode(
                  e.target.value.replace(/\D/g, "")
                )
              }
              placeholder="------"
              disabled={signingIn}
              autoFocus
              className="w-full px-4 py-4 rounded-xl border outline-none mb-4 text-center text-2xl tracking-[0.5em]"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            {signInError && (
              <p className="text-sm text-red-500 mb-4">
                {signInError}
              </p>
            )}

            {signInMessage && (
              <p className="text-sm text-green-600 mb-4">
                {signInMessage}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSignInStep("method")}
                disabled={signingIn}
                className="px-5 py-3 rounded-xl border"
                style={{
                  borderColor: `${theme.text}33`,
                  color: theme.text,
                }}
              >
                {t.geral.buttons.back}
              </button>

              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn || accessCode.length !== 6}
                className="px-5 py-3 rounded-xl font-medium disabled:opacity-50"
                style={{
                  background: theme.primary,
                  color: "#fff",
                }}
              >
                {signingIn ? t.geral.buttons.checking : t.geral.buttons.continue}
              </button>
            </div>
          </>
        )}

        {/* DEFINIR EMAIL + PASSWORD */}
        {signInStep === "account_setup" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.setPassword}
            </h2>

            <p className="text-sm opacity-70 mb-6">
              {t.signIn.incompleteCodeSetup}
            </p>

            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder={t.geral.signValues.email}
              disabled={signingIn}
              autoFocus
              className="w-full px-4 py-3 rounded-xl border outline-none mb-3 disabled:opacity-50"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.geral.signValues.password}
              disabled={signingIn}
              visible={Boolean(visiblePasswords.setup)}
              onToggle={() => togglePasswordVisibility("setup")}
              wrapperClassName="mb-3"
              inputClassName="w-full px-4 py-3 rounded-xl border outline-none"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t.geral.signValues.confirmPassword}
              disabled={signingIn}
              visible={Boolean(visiblePasswords.confirmSetup)}
              onToggle={() => togglePasswordVisibility("confirmSetup")}
              wrapperClassName="mb-4"
              inputClassName="w-full px-4 py-3 rounded-xl border outline-none"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            {signInError && (
              <p className="text-sm text-red-500 mb-4">
                {signInError}
              </p>
            )}

            {signInMessage && (
              <p className="text-sm text-green-600 mb-4">
                {signInMessage}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSignInStep("method")}
                disabled={signingIn}
                className="px-5 py-3 rounded-xl border"
                style={{
                  borderColor: `${theme.text}33`,
                  color: theme.text,
                }}
              >
                {t.geral.buttons.back}
              </button>

              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="px-5 py-3 rounded-xl font-medium disabled:opacity-50"
                style={{
                  background: theme.primary,
                  color: "#fff",
                }}
              >
                {signingIn ? t.geral.buttons.saving : t.signIn.setPassword}
              </button>
            </div>
          </>
        )}

        {/* DEFINIR PASSWORD */}
        {signInStep === "password" && (
          <>
            <h2 className="text-2xl font-semibold mb-2">
              {t.signIn.setPassword}
            </h2>

            <p className="text-sm opacity-70 mb-6">
              {t.signIn.setPasswordInfo}
            </p>

            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.geral.signValues.password}
              disabled={signingIn}
              autoFocus
              visible={Boolean(visiblePasswords.password)}
              onToggle={() => togglePasswordVisibility("password")}
              wrapperClassName="mb-3"
              inputClassName="w-full px-4 py-3 rounded-xl border outline-none"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t.geral.signValues.confirmPassword}
              disabled={signingIn}
              visible={Boolean(visiblePasswords.confirmPassword)}
              onToggle={() => togglePasswordVisibility("confirmPassword")}
              wrapperClassName="mb-4"
              inputClassName="w-full px-4 py-3 rounded-xl border outline-none"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: theme.text,
                borderColor: `${theme.text}33`,
              }}
            />

            {signInError && (
              <p className="text-sm text-red-500 mb-4">
                {signInError}
              </p>
            )}

            {signInMessage && (
              <p className="text-sm text-green-600 mb-4">
                {signInMessage}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSignInStep("code")}
                disabled={signingIn}
                className="px-5 py-3 rounded-xl border"
                style={{
                  borderColor: `${theme.text}33`,
                  color: theme.text,
                }}
              >
                {t.geral.buttons.back}
              </button>

              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="px-5 py-3 rounded-xl font-medium disabled:opacity-50"
                style={{
                  background: theme.primary,
                  color: "#fff",
                }}
              >
                {signingIn ? t.geral.buttons.saving : t.signIn.setPassword}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SignInModal;