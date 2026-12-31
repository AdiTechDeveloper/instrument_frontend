import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useDispatch, useSelector } from "react-redux";
import { Clock, Loader2 } from "lucide-react";
import BrandLogo from "../componenets/layout/BrandLogo";
import { login } from "../../features/auth/authSlice";
import FormField from "../componenets/ui/FormField";
import { Link, useSearchParams } from "react-router-dom";

const schema = z.object({
  username: z.string().trim().min(1, "Enter your username or email"),
  password: z.string().min(1, "Password is required"),
});

// Too many wrong passwords: the server says how many seconds to wait (retry_after).
// Until then the button is disabled and a countdown runs. Kept in sessionStorage so a refresh remembers it.
const LOCK_KEY = "loginLockedUntil";
const readLock = () => Number(sessionStorage.getItem(LOCK_KEY)) || 0;
const formatLeft = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function useLockCountdown() {
  const [lockedUntil, setLockedUntil] = useState(readLock);
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.ceil((readLock() - Date.now()) / 1000)));

  useEffect(() => {
    if (!lockedUntil) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        sessionStorage.removeItem(LOCK_KEY);
        setLockedUntil(0);
      }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const lock = (seconds) => {
    const until = Date.now() + seconds * 1000;
    sessionStorage.setItem(LOCK_KEY, String(until));
    setLockedUntil(until);
    setSecondsLeft(seconds);
  };

  return { secondsLeft, locked: secondsLeft > 0, lock };
}

export default function LoginPage() {
  const dispatch = useDispatch();
  const { status, error } = useSelector((state) => state.auth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  const { secondsLeft, locked, lock } = useLockCountdown();

  // Back from the confirm-email link in the mail: ?email_verified=1 (confirmed) or 0 (wrong / expired link)
  const [searchParams] = useSearchParams();
  const emailVerified = searchParams.get("email_verified");

  const onSubmit = async (values) => {
    if (locked) return;
    try {
      await dispatch(login(values)).unwrap();
    } catch (payload) {
      if (payload?.retry_after) lock(payload.retry_after);
    }
  };

  // The lockout error is shown by the countdown, not the server's text
  const serverError = error?.retry_after ? null : error?.errors?.username?.[0] || error?.message;
  const loading = status === "loading";

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-slate-100 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <BrandLogo className="mx-auto mb-5 block w-fit" imgClassName="!h-14" />
          <p className="mt-1 text-sm text-slate-500">Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
          {emailVerified === "1" && !serverError && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              Email confirmed. You can sign in now.
            </div>
          )}
          {emailVerified === "0" && !serverError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              This link does not work any more (it has expired or is wrong). Sign in with your password: if your email is
              still not confirmed, we send you a new link.
            </div>
          )}
          {locked ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <Clock size={16} className="mt-0.5 shrink-0" />
              <span>
                Too many wrong attempts. You can try again in{" "}
                <span className="font-semibold tabular-nums">{formatLeft(secondsLeft)}</span>.
              </span>
            </div>
          ) : (
            serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {serverError}
              </div>
            )
          )}

          <FormField
            label="Username or email"
            registration={register("username")}
            error={errors.username}
            filter="login"
            maxLength={255}
            autoComplete="username"
            autoCapitalize="none"
          />

          <FormField
            label="Password"
            type="password"
            registration={register("password")}
            error={errors.password}
            autoComplete="current-password"
          />
          <div className="-mt-1 text-right">
            <Link to="/forgot-password" className="link-action text-sm">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading || locked}
            className="btn btn-primary w-full"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {locked ? `Try again in ${formatLeft(secondsLeft)}` : loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
