import { useState } from "react";
import {
  apiRequest,
  isBackendUnavailable,
  findLocalStudentLogin,
  registerLocalStudent,
  setAuthSession,
} from "../../services/api";

export default function AuthPage({ onAuthSuccess, onBrowseOpportunities }) {
  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Register state
  const [role, setRole] = useState("student");
  const [fullName, setFullName] = useState("");
  const [universityOrIndustry, setUniversityOrIndustry] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regMessage, setRegMessage] = useState("");
  const [regError, setRegError] = useState("");
  const [regLoading, setRegLoading] = useState(false);

  // Email-code (OTP) step after a student signs up
  const [pendingEmail, setPendingEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      setAuthSession(data);
      onAuthSuccess(data);
    } catch (err) {
      if (isBackendUnavailable(err)) {
        const localMatch = findLocalStudentLogin(loginEmail, loginPassword);
        if (localMatch?.error) {
          setLoginError(localMatch.error);
          return;
        }
        if (localMatch?.session) {
          setAuthSession(localMatch.session);
          onAuthSuccess(localMatch.session);
          return;
        }
        setLoginError(
          "Backend is not running, so account lookup is unavailable. Use Create an account on the right to create a new student account."
        );
      } else {
        setLoginError(
          err?.message ||
            "No account found with these credentials. Please create an account first."
        );
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegError("");
    setRegMessage("");
    setRegLoading(true);

    try {
      if (role === "student") {
        const res = await apiRequest("/auth/register/student", {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName.trim(),
            university: universityOrIndustry.trim() || null,
            email: regEmail.trim(),
            password: regPassword,
          }),
        });
        if (res?.access_token) {
          setAuthSession(res);
          onAuthSuccess(res);
          return;
        }
        setPendingEmail(regEmail.trim());
        setOtp("");
        setOtpError("");
        setOtpMessage(
          res?.message || "Registration successful. Please check your email for the code."
        );
        return;
      } else {
        const res = await apiRequest("/auth/register/organization", {
          method: "POST",
          body: JSON.stringify({
            organization_name: fullName.trim(),
            industry: universityOrIndustry.trim() || "Technology",
            contact_email: regEmail.trim(),
            password: regPassword,
          }),
        });
        setRegMessage(
          res?.message || "Organization registered and pending admin approval."
        );
      }
    } catch (err) {
      if (isBackendUnavailable(err) && role === "student") {
        const created = registerLocalStudent({
          full_name: fullName.trim(),
          university: universityOrIndustry.trim(),
          email: regEmail.trim(),
          password: regPassword,
        });
        const demoSession = {
          access_token: "demo-token",
          user_id: created?.user_id || Date.now(),
          full_name: fullName.trim(),
          university: universityOrIndustry.trim(),
          email: regEmail.trim(),
          role: "student",
        };
        setAuthSession(demoSession);
        onAuthSuccess(demoSession);
        return;
      }
      setRegError(err.message);
    } finally {
      setRegLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      await apiRequest("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: pendingEmail, otp: otp.trim() }),
      });
      setLoginEmail(pendingEmail);
      setLoginPassword("");
      setLoginError("");
      setPendingEmail("");
      setRegPassword("");
      setRegMessage("Email verified! You can now log in.");
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResend = async () => {
    setOtpError("");
    setOtpMessage("");
    try {
      const res = await apiRequest("/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email: pendingEmail }),
      });
      setOtpMessage(res?.message || "A new code has been sent.");
    } catch (err) {
      setOtpError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-7">
            <button
              type="button"
              onClick={onBrowseOpportunities}
              className="text-xl font-bold tracking-tight text-slate-900 cursor-pointer"
            >
              Bloom
            </button>
            <button
              type="button"
              onClick={onBrowseOpportunities}
              className="text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Opportunities
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-slate-400 px-3.5 py-1 text-xs font-medium text-slate-800">
              Log in
            </span>
            <span className="rounded-full border border-slate-400 px-3.5 py-1 text-xs font-medium text-slate-800">
              Register
            </span>
          </div>
        </div>
      </header>

      {/* Two-column Auth Cards */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Left Card: Log in */}
          <section className="md:col-span-5 rounded-xl border border-slate-300 bg-white p-6 self-start">
            <h1 className="text-2xl font-bold text-slate-900">Log in</h1>
            <p className="mt-1 text-sm text-slate-500">Welcome back to Bloom</p>

            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                />
                {loginError && (
                  <p className="mt-1.5 text-xs text-red-600">{loginError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="rounded-md border border-slate-700 bg-slate-200 px-5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-300 disabled:opacity-50 cursor-pointer"
              >
                {loginLoading ? "Logging in..." : "Log in"}
              </button>

              <p className="text-xs text-slate-500">
                Demo student: <span className="font-mono">faisal.alotaibi@bloom.test</span>
              </p>
            </form>
          </section>

          {/* Right Card: email code (shown after a student signs up) */}
          {pendingEmail && (
            <section className="md:col-span-7 rounded-xl border border-slate-300 bg-white p-6 self-start">
              <h2 className="text-2xl font-bold text-slate-900">
                Check your email
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                We sent a 6-digit code to{" "}
                <span className="font-semibold">{pendingEmail}</span>. It
                expires in 10 minutes.
              </p>
              <form onSubmit={handleVerify} className="mt-5 space-y-4">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  minLength={6}
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-40 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-center font-mono text-lg tracking-widest text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                />
                {otpError && <p className="text-xs text-red-600">{otpError}</p>}
                {otpMessage && (
                  <p className="text-xs text-emerald-700 font-medium">
                    {otpMessage}
                  </p>
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={otpLoading}
                    className="rounded-md border border-slate-700 bg-slate-200 px-5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-300 disabled:opacity-50 cursor-pointer"
                  >
                    {otpLoading ? "Verifying..." : "Verify email"}
                  </button>
                  <button
                    type="button"
                    onClick={handleResend}
                    className="text-xs text-slate-600 underline cursor-pointer"
                  >
                    Send a new code
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingEmail("")}
                    className="text-xs text-slate-600 underline cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Right Card: Create an account */}
          {!pendingEmail && (
          <section className="md:col-span-7 rounded-xl border border-slate-300 bg-white p-6">
            <h2 className="text-2xl font-bold text-slate-900">
              Create an account
            </h2>
            <p className="mt-1 text-sm text-slate-500">Choose your role</p>

            {/* Role Toggle Pills */}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
                  role === "student"
                    ? "border-slate-700 bg-slate-200 text-slate-900"
                    : "border-slate-300 bg-white text-slate-600"
                }`}
              >
                ● Student
              </button>
              <button
                type="button"
                onClick={() => setRole("organization")}
                className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
                  role === "organization"
                    ? "border-slate-700 bg-slate-200 text-slate-900"
                    : "border-slate-300 bg-white text-slate-600"
                }`}
              >
                ○ Organization
              </button>
            </div>

            <form onSubmit={handleRegister} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    {role === "student" ? "Full name" : "Organization name"}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={
                      role === "student" ? "Full name" : "Organization name"
                    }
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    {role === "student" ? "University" : "Industry"}
                  </label>
                  <input
                    type="text"
                    value={universityOrIndustry}
                    onChange={(e) => setUniversityOrIndustry(e.target.value)}
                    placeholder={
                      role === "student" ? "University" : "e.g., Technology"
                    }
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={20}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="At least 8 characters (max 20)"
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
                />
              </div>

              {regError && (
                <p className="text-xs text-red-600">{regError}</p>
              )}
              {regMessage && (
                <p className="text-xs text-emerald-700 font-medium">
                  {regMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={regLoading}
                className="rounded-md border border-slate-700 bg-slate-200 px-5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-300 disabled:opacity-50 cursor-pointer"
              >
                {regLoading ? "Creating account..." : "Create account"}
              </button>
            </form>
          </section>
          )}
        </div>
      </main>
    </div>
  );
}