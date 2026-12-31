import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  BatteryCharging,
  BatteryFull,
  Eye,
  EyeOff,
  LockKeyhole,
  User,
  Zap,
  Activity,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import batteryLogo from "../assets/BatteryImage.png"

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || "/";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!loginId.trim() || !password) {
      setError("Please enter your login ID and password.");
      return;
    }

    try {
      setSubmitting(true);
      await login(loginId.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to login. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };
  
  return (
    <div className="min-h-screen flex bg-white">
      {/* LEFT BRANDING PANEL */}

      {/* LEFT BRANDING PANEL */}
      <section className="hidden lg:flex lg:w-[65%] relative overflow-hidden flex-col justify-between p-12 xl:p-16">
        {/* Battery background image */}
        <img
          src={batteryLogo}
          alt="Industrial battery energy storage"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Image overlay for readability */}
        <div className="absolute inset-0" />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-lg">
            <BatteryCharging size={28} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-800">
              BATTERY OPERATIONS
            </h1>
            <p className="text-[11px] tracking-[3px] font-semibold text-emerald-700">
              INTELLIGENT ENERGY MANAGEMENT
            </p>
          </div>
        </div>

        {/* Center content */}
        {/* <div className="relative z-10 text-center max-w-2xl mx-auto">
          <div className="mx-auto mb-7 w-20 h-20 rounded-3xl bg-emerald-600/90 text-white flex items-center justify-center shadow-xl">
            <BatteryCharging size={48} />
          </div>

          <h2 className="text-4xl xl:text-5xl font-bold text-slate-800">
            Powering Smarter Operations
          </h2>

          <p className="max-w-xl mx-auto mt-5 text-base text-slate-600 leading-7">
            Track battery health, monitor live telemetry and manage battery
            operations from one intelligent platform.
          </p>
        </div> */}

        {/* Bottom features */}
        <div className="relative z-10 flex justify-center gap-10 text-sm text-slate-700">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-emerald-700" />
            Secure Access
          </div>

          <div className="flex items-center gap-2">
            <Activity size={17} className="text-emerald-700" />
            Live Monitoring
          </div>

          <div className="flex items-center gap-2">
            <BatteryCharging size={17} className="text-emerald-700" />
            Battery Intelligence
          </div>
        </div>
      </section>

      {/* RIGHT LOGIN PANEL */}
      <section className="w-full lg:w-[40%] min-h-screen flex items-center justify-center px-6 sm:px-12 xl:px-16 bg-white">
        <div className="w-full max-w-md">
          {/* Mobile branding */}
          <div className="flex lg:hidden items-center gap-3 mb-12">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white">
              <BatteryCharging size={25} />
            </div>
            <div>
              <h1 className="font-bold text-slate-800">BATTERY OPERATIONS</h1>
              <p className="text-[10px] tracking-widest text-emerald-700">
                ENERGY MANAGEMENT
              </p>
            </div>
          </div>

          <div className="mb-9">
            <h2 className="text-3xl font-bold text-slate-800">Sign In</h2>
            <p className="mt-2 text-sm text-slate-500">
              Enter your credentials to access Battery Operations.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Login ID */}
            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Login ID <span className="text-red-500">*</span>
              </label>

              <div className="relative">
                <User
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Enter your login ID"
                  autoComplete="username"
                  className="w-full h-12 pl-11 pr-4 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Password <span className="text-red-500">*</span>
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full h-12 pl-11 pr-12 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-700 text-white text-sm font-semibold shadow-md shadow-emerald-700/20 hover:from-emerald-700 hover:to-teal-800 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-9 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck size={15} />
            Secure Battery Operations Management
          </div>
        </div>
      </section>
    </div>
  );
}
