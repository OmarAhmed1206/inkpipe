"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Users,
  UserPlus,
  Trash2,
  LogOut,
  Crown,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Bookmark,
  Layers,
  MailCheck,
  KeyRound,
  CreditCard,
  ShieldAlert,
  ExternalLink,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/CommandPalette";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  type ApiPaymentProvider,
  type ApiRecipe,
  type ApiTeam,
} from "@/lib/api";
import { encodeRecipe } from "@/lib/utils";

function AccountInner() {
  const params = useSearchParams();
  const upgradeIntent = params.get("upgrade") as "pro" | "team" | null;
  const { user, loading, login, signup, logout, refreshUser } = useAuth();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "login" | "forgot">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Email verification
  const [verifyCode, setVerifyCode] = useState("");
  const [devVerifyPreview, setDevVerifyPreview] = useState<string | null>(null);

  // Password reset (forgot flow)
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devResetPreview, setDevResetPreview] = useState<string | null>(null);

  // Change password (logged in)
  const [curPass, setCurPass] = useState("");
  const [nextPass, setNextPass] = useState("");

  // Payments & Providers
  const [providers, setProviders] = useState<ApiPaymentProvider[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<"pro" | "team">(upgradeIntent || "pro");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("yearly");
  const [sandboxModal, setSandboxModal] = useState<{
    provider: string;
    provider_label: string;
    plan: "pro" | "team";
    billing_cycle: string;
    amount_display: string;
    message: string;
  } | null>(null);
  const [sandboxBusy, setSandboxBusy] = useState(false);

  // Team & Recipes
  const [team, setTeam] = useState<ApiTeam | null>(null);
  const [teamName, setTeamName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [myRecipes, setMyRecipes] = useState<ApiRecipe[]>([]);
  const [teamRecipes, setTeamRecipes] = useState<ApiRecipe[]>([]);

  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const flash = (type: "ok" | "err", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const loadAccountData = useCallback(async () => {
    try {
      const p = await apiFetch<{ providers: ApiPaymentProvider[] }>("/v1/billing/providers");
      setProviders(p.providers);
    } catch {
      setProviders([]);
    }
    if (!user) return;
    try {
      const mine = await apiFetch<ApiRecipe[]>("/v1/recipes/mine");
      setMyRecipes(mine);
    } catch {
      setMyRecipes([]);
    }
    if (user.team_id) {
      try {
        const [t, tr] = await Promise.all([
          apiFetch<ApiTeam>("/v1/teams/me"),
          apiFetch<ApiRecipe[]>("/v1/teams/recipes"),
        ]);
        setTeam(t);
        setTeamRecipes(tr);
      } catch {
        setTeam(null);
        setTeamRecipes([]);
      }
    } else {
      setTeam(null);
      setTeamRecipes([]);
    }
  }, [user]);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      if (authMode === "signup") {
        const res = await signup(email, password, fullName);
        if (res.devVerificationCode) setDevVerifyPreview(res.devVerificationCode);
        flash("ok", "Account created! Please enter your 6-digit email verification code.");
      } else if (authMode === "login") {
        await login(email, password);
        flash("ok", "Signed in successfully.");
      }
    } catch (err) {
      flash("err", (err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await apiFetch<{ message: string; dev_reset_code?: string | null }>(
        "/v1/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      if (res.dev_reset_code) setDevResetPreview(res.dev_reset_code);
      setResetStep("confirm");
      flash("ok", res.message);
    } catch (err) {
      flash("err", (err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code: resetCode, new_password: newPassword }),
      });
      flash("ok", res.message);
      setAuthMode("login");
      setResetStep("request");
      setResetCode("");
      setNewPassword("");
      setDevResetPreview(null);
    } catch (err) {
      flash("err", (err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/v1/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ code: verifyCode }),
      });
      setVerifyCode("");
      setDevVerifyPreview(null);
      await refreshUser();
      flash("ok", "Email verified! Your account is now fully active.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await apiFetch<{ dev_verification_code?: string | null }>(
        "/v1/auth/resend-verification",
        { method: "POST" }
      );
      if (res.dev_verification_code) setDevVerifyPreview(res.dev_verification_code);
      flash("ok", "Sent a fresh 6-digit verification code.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: curPass, new_password: nextPass }),
      });
      setCurPass("");
      setNextPass("");
      flash("ok", "Password changed successfully.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleCheckout = async (providerId: "paypal" | "lemonsqueezy" | "paymob") => {
    try {
      const res = await apiFetch<{
        configured: boolean;
        sandbox_available?: boolean;
        provider?: string;
        provider_label?: string;
        plan?: "pro" | "team";
        billing_cycle?: string;
        amount_display?: string;
        checkout_url?: string;
        message?: string;
      }>("/v1/billing/checkout", {
        method: "POST",
        body: JSON.stringify({
          plan: selectedPlan,
          billing_cycle: billingCycle,
          provider: providerId,
        }),
      });
      if (res.configured && res.checkout_url) {
        window.open(res.checkout_url, "_blank", "noopener,noreferrer");
      } else if (res.sandbox_available) {
        setSandboxModal({
          provider: res.provider || providerId,
          provider_label: res.provider_label || providerId,
          plan: res.plan || selectedPlan,
          billing_cycle: res.billing_cycle || billingCycle,
          amount_display: res.amount_display || "",
          message: res.message || "",
        });
      } else {
        flash("err", res.message || "Payment gateway is not configured yet.");
      }
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!sandboxModal) return;
    setSandboxBusy(true);
    try {
      await apiFetch("/v1/billing/dev/simulate-upgrade", {
        method: "POST",
        body: JSON.stringify({ plan: sandboxModal.plan }),
      });
      await refreshUser();
      flash(
        "ok",
        `Sandbox ${sandboxModal.provider_label} payment succeeded (${sandboxModal.amount_display})! You are now on ${sandboxModal.plan.toUpperCase()}.`
      );
      setSandboxModal(null);
    } catch (err) {
      flash("err", (err as Error).message);
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleSimulatePlan = async (plan: "free" | "pro" | "team") => {
    try {
      await apiFetch("/v1/billing/dev/simulate-upgrade", {
        method: "POST",
        body: JSON.stringify({ plan }),
      });
      await refreshUser();
      flash("ok", `Switched your plan to ${plan.toUpperCase()} (local test mode).`);
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<ApiTeam>("/v1/teams", {
        method: "POST",
        body: JSON.stringify({ name: teamName }),
      });
      setTeam(created);
      setTeamName("");
      await refreshUser();
      flash("ok", `Created team "${created.name}" with 5 seats!`);
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await apiFetch<ApiTeam>("/v1/teams/invite", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail }),
      });
      setTeam(updated);
      setInviteEmail("");
      flash("ok", "Invite saved! If they already have an account they joined now; otherwise they join automatically on signup.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      const updated = await apiFetch<ApiTeam>(`/v1/teams/invites/${inviteId}`, {
        method: "DELETE",
      });
      setTeam(updated);
      flash("ok", "Pending invite cancelled.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleRemove = async (memberId: string) => {
    try {
      const updated = await apiFetch<ApiTeam>(`/v1/teams/members/${memberId}`, {
        method: "DELETE",
      });
      setTeam(updated);
      flash("ok", "Teammate removed from your team.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    try {
      await apiFetch(`/v1/recipes/${recipeId}`, { method: "DELETE" });
      setMyRecipes((prev) => prev.filter((r) => r.id !== recipeId));
      setTeamRecipes((prev) => prev.filter((r) => r.id !== recipeId));
      flash("ok", "Recipe deleted.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("Delete your account and all saved cloud recipes permanently?")) return;
    try {
      await apiFetch("/v1/auth/me", { method: "DELETE" });
      logout();
      flash("ok", "Your account has been permanently deleted.");
    } catch (err) {
      flash("err", (err as Error).message);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-white";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar onOpenPalette={() => setPaletteOpen(true)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        {upgradeIntent && (
          <div className="mb-6 rounded-2xl border border-teal-500/30 bg-teal-500/10 p-4 text-xs text-teal-800 dark:text-teal-200">
            <strong>Selected Plan: {upgradeIntent.toUpperCase()}</strong> —{" "}
            {user
              ? "Choose PayPal, Cards (LemonSqueezy), or Paymob below—or use Local Test Mode to preview immediately."
              : "Sign up with a genuine email (like Gmail or Outlook) first to continue to checkout."}
          </div>
        )}

        {message && (
          <div
            className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              message.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            {message.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">Loading account...</div>
        ) : !user ? (
          <div className="mx-auto max-w-md glass-panel rounded-3xl p-6 sm:p-8">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {authMode === "signup"
                ? "Create your Inkpipe account"
                : authMode === "login"
                ? "Welcome back"
                : "Reset your password"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {authMode === "forgot"
                ? "Enter your account email and we'll send a 6-digit password reset code."
                : "We verify real mail domains (like Gmail, Outlook, or your work/university email) to keep accounts safe. Your PDFs still stay 100% on your computer."}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5">
              {(
                [
                  ["signup", "Sign Up"],
                  ["login", "Sign In"],
                  ["forgot", "Forgot"],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  onClick={() => {
                    setAuthMode(m);
                    setResetStep("request");
                  }}
                  className={`rounded-lg py-1.5 text-xs font-bold transition ${
                    authMode === m
                      ? "bg-white text-teal-700 shadow-sm dark:bg-slate-800 dark:text-teal-300"
                      : "text-slate-500"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {authMode === "forgot" ? (
              resetStep === "request" ? (
                <form onSubmit={handleForgotRequest} className="mt-5 space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Account Email
                    </label>
                    <input
                      type="email"
                      required
                      className={inputCls}
                      placeholder="you@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-teal-500/20 hover:brightness-110 disabled:opacity-60"
                  >
                    {authBusy ? "Sending..." : "Send 6-Digit Reset Code"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetConfirm} className="mt-5 space-y-3">
                  {devResetPreview && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                      <strong>Local Dev Mode Code:</strong>{" "}
                      <span className="font-mono font-black">{devResetPreview}</span>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      6-Digit Reset Code
                    </label>
                    <input
                      required
                      maxLength={6}
                      className={inputCls}
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      className={inputCls}
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-teal-500/20 hover:brightness-110 disabled:opacity-60"
                  >
                    {authBusy ? "Updating..." : "Update Password"}
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3">
                {authMode === "signup" && (
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Your Name
                    </label>
                    <input
                      className={inputCls}
                      placeholder="Omar Ahmed"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Real Email (Gmail, Outlook, Work, Uni)
                  </label>
                  <input
                    type="email"
                    required
                    className={inputCls}
                    placeholder="you@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    className={inputCls}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-teal-500/20 hover:brightness-110 disabled:opacity-60"
                >
                  {authBusy
                    ? "Checking email domain..."
                    : authMode === "signup"
                    ? "Create Free Account"
                    : "Sign In"}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile & Plan Header */}
            <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black text-slate-900 dark:text-white">
                    {user.full_name || user.email}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-teal-700 dark:text-teal-300">
                    <Crown className="h-3 w-3" /> {user.plan}
                  </span>
                  {user.email_verified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <MailCheck className="h-3 w-3" /> Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      <ShieldAlert className="h-3 w-3" /> Unverified Email
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
              </div>
              <button
                onClick={logout}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-rose-400 hover:text-rose-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>

            {/* Email Verification Box (if not yet verified) */}
            {!user.email_verified && (
              <div className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MailCheck className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                    <h2 className="text-sm font-extrabold text-amber-900 dark:text-amber-200">
                      Verify your email address
                    </h2>
                  </div>
                  <button
                    onClick={handleResendVerification}
                    className="text-xs font-bold text-teal-700 hover:underline dark:text-teal-300"
                  >
                    Resend code
                  </button>
                </div>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                  Enter the 6-digit code sent to <strong>{user.email}</strong>. Verification is
                  required before upgrading to a paid plan.
                </p>
                {devVerifyPreview && (
                  <div className="mt-2 rounded-lg bg-white/70 px-3 py-1.5 text-xs text-slate-800 dark:bg-slate-900/60 dark:text-amber-200">
                    Local Dev Verification Code:{" "}
                    <strong className="font-mono">{devVerifyPreview}</strong>
                  </div>
                )}
                <form onSubmit={handleVerifyEmail} className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    required
                    maxLength={6}
                    className={inputCls}
                    placeholder="Enter 6-digit code"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-amber-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-amber-500"
                  >
                    Verify Email
                  </button>
                </form>
              </div>
            )}

            {/* Real Payment Providers & Checkout */}
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-teal-500" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Upgrade &amp; Payment Options
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedPlan}
                    onChange={(e) => setSelectedPlan(e.target.value as "pro" | "team")}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold dark:border-white/10 dark:bg-slate-950"
                  >
                    <option value="pro">Pro Plan</option>
                    <option value="team">Team Plan (5 Seats)</option>
                  </select>
                  <select
                    value={billingCycle}
                    onChange={(e) => setBillingCycle(e.target.value as "monthly" | "yearly")}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold dark:border-white/10 dark:bg-slate-950"
                  >
                    <option value="yearly">Yearly (Save 33%)</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                {providers.map((prov) => (
                  <div
                    key={prov.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {prov.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                            prov.configured
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400"
                          }`}
                        >
                          {prov.configured ? "Live Ready" : "Needs API Keys"}
                        </span>
                      </div>
                      <div className="mt-1 text-[10.5px] font-semibold text-teal-600 dark:text-teal-300">
                        {prov.regions}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {prov.methods.map((m) => (
                          <span
                            key={m}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] text-slate-600 dark:bg-white/5 dark:text-slate-300"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCheckout(prov.id)}
                      className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2 text-xs font-extrabold text-white transition hover:bg-teal-500"
                    >
                      Pay with {prov.id === "paypal" ? "PayPal" : prov.id === "paymob" ? "Paymob" : "Card / Apple Pay"}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Local Test Mode Plan Switcher */}
              <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  Local Test Mode (No money charged — disabled automatically in production):
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(["free", "pro", "team"] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => handleSimulatePlan(p)}
                      className={`rounded-xl border px-4 py-1.5 text-xs font-extrabold uppercase transition ${
                        user.plan === p
                          ? "border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                      }`}
                    >
                      {p} {user.plan === p ? "(Current)" : ""}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Team Management (5 Seats) */}
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-teal-500" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Team Library (5 Seats)
                  </h2>
                </div>
                {team && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                    {team.used_seats} / {team.max_seats} seats used
                  </span>
                )}
              </div>

              {!team ? (
                user.plan === "team" ? (
                  <form onSubmit={handleCreateTeam} className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input
                      required
                      className={inputCls}
                      placeholder="Team name (e.g. Acme Finance)"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-teal-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-teal-500"
                    >
                      Create Team
                    </button>
                  </form>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Switch to the <strong>Team</strong> plan above to create a 5-seat workspace and
                    invite teammates.
                  </p>
                )
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {team.name}
                  </div>
                  <div className="space-y-2">
                    {team.members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {m.full_name || m.email}
                          </span>
                          <span className="ml-2 text-slate-500">{m.email}</span>
                          <span className="ml-2 rounded bg-teal-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-teal-700 dark:text-teal-300">
                            {m.team_role}
                          </span>
                        </div>
                        {user.team_role === "owner" && m.id !== user.id && (
                          <button
                            onClick={() => handleRemove(m.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                            title="Remove teammate"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {user.team_role === "owner" && team.used_seats < team.max_seats && (
                    <form onSubmit={handleInvite} className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="email"
                        required
                        className={inputCls}
                        placeholder="Teammate's real email address"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500"
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Invite Teammate
                      </button>
                    </form>
                  )}

                  {team.pending_invites && team.pending_invites.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Pending Invites (Auto-join on signup)
                      </div>
                      {team.pending_invites.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs"
                        >
                          <span className="font-semibold text-amber-900 dark:text-amber-200">
                            {inv.email}
                          </span>
                          {user.team_role === "owner" && (
                            <button
                              onClick={() => handleRevokeInvite(inv.id)}
                              className="text-[10.5px] font-bold text-rose-600 hover:underline"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-3 dark:border-white/10">
                    <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Shared Team Recipes ({teamRecipes.length})
                    </div>
                    {teamRecipes.length === 0 ? (
                      <p className="text-xs text-slate-500">No shared recipes yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {teamRecipes.map((r) => (
                          <Link
                            key={r.id}
                            href={`/studio?recipe=${encodeRecipe({ name: r.title, nodes: r.nodes_json })}`}
                            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-xs font-bold hover:border-teal-500 dark:border-white/10 dark:bg-white/[0.03]"
                          >
                            <span className="truncate">{r.title}</span>
                            <Layers className="h-3.5 w-3.5 shrink-0 text-teal-500" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Personal Cloud Recipes */}
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-teal-500" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  My Cloud Recipes ({myRecipes.length})
                </h2>
              </div>
              {myRecipes.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No cloud recipes saved yet. Build one in{" "}
                  <Link href="/studio" className="font-bold text-teal-600 hover:underline dark:text-teal-300">
                    Studio
                  </Link>{" "}
                  anytime!
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {myRecipes.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-bold dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <Link
                        href={`/studio?recipe=${encodeRecipe({ name: r.title, nodes: r.nodes_json })}`}
                        className="truncate hover:text-teal-600 dark:hover:text-teal-300"
                      >
                        {r.title}
                      </Link>
                      <button
                        onClick={() => handleDeleteRecipe(r.id)}
                        title="Delete recipe"
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Change Password */}
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-teal-500" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Change Password
                </h2>
              </div>
              <form onSubmit={handleChangePassword} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="password"
                  required
                  className={inputCls}
                  placeholder="Current password"
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  className={inputCls}
                  placeholder="New password (6+ chars)"
                  value={nextPass}
                  onChange={(e) => setNextPass(e.target.value)}
                />
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-slate-800 dark:bg-white/15 dark:hover:bg-white/25"
                >
                  Update Password
                </button>
              </form>
            </div>

            {/* Danger Zone */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-rose-500/25 bg-rose-500/[0.05] p-5">
              <div>
                <div className="text-xs font-extrabold text-rose-700 dark:text-rose-300">
                  Delete Account
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  Permanently removes your account and cloud recipes (your local PDFs are untouched).
                </div>
              </div>
              <button
                onClick={handleDeleteAccount}
                className="rounded-xl border border-rose-500/40 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-600 hover:text-white dark:bg-transparent"
              >
                Delete My Account
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Interactive Sandbox Checkout Modal (local testing when merchant keys aren't added yet) */}
      {sandboxModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-sm"
          onClick={() => !sandboxBusy && setSandboxModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-teal-500/30 bg-white p-6 shadow-2xl dark:bg-[#0b191b]"
          >
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
              Sandbox Checkout · Local Mode
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              {sandboxModal.provider_label}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {sandboxModal.message}
            </p>

            <div className="mt-4 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex justify-between">
                <span className="text-slate-500">Account</span>
                <strong className="text-slate-900 dark:text-white">{user?.email}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Plan</span>
                <strong className="uppercase text-teal-600 dark:text-teal-300">
                  {sandboxModal.plan} ({sandboxModal.billing_cycle})
                </strong>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 dark:border-white/10">
                <span className="font-bold text-slate-700 dark:text-slate-200">Total (Simulated)</span>
                <strong className="text-sm font-black text-slate-900 dark:text-white">
                  {sandboxModal.amount_display}
                </strong>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={sandboxBusy}
                onClick={() => setSandboxModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sandboxBusy}
                onClick={handleConfirmSandboxPayment}
                className="rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow-lg shadow-teal-500/20 hover:brightness-110 disabled:opacity-60"
              >
                {sandboxBusy ? "Processing..." : "Complete Sandbox Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#071112]" />}>
      <AccountInner />
    </Suspense>
  );
}
