import React, {
  useState,
  useRef,
  useLayoutEffect,
  useCallback,
  useEffect,
} from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../../context/AuthContext";

const NAVY = "#201E64";

// ======================================================
// HOOK: MEASURE ELEMENT WIDTH (rounded to 10px steps)
// ======================================================

function useElementWidth(ref) {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width / 10) * 10;
      setWidth((prev) => (prev === w ? prev : w));
    };

    update();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(el);

    return () => observer.disconnect();
  }, [ref]);

  return width;
}

// ======================================================
// FLOATING INPUT COMPONENT
// ======================================================

function FloatingInput({
  id,
  label,
  type = "text",
  value,
  onChange,
  autoComplete,
  error,
  trailing,
  disabled = false,
}) {
  return (
    <div className="w-full">
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder=" "
          aria-invalid={!!error}
          className={`
            peer h-12 w-full min-w-0
            rounded-none border bg-white
            pl-4 pt-3.5 text-base text-neutral-900
            outline-none transition
            sm:h-[52px] sm:pl-5 sm:text-sm
            disabled:cursor-not-allowed
            disabled:bg-neutral-50
            ${trailing ? "pr-12" : "pr-4"}
            ${
              error
                ? "border-red-500 focus:ring-1 focus:ring-red-200"
                : "border-neutral-300 hover:border-neutral-400 focus:border-[#201E64] focus:ring-1 focus:ring-[#201E64]/15"
            }
          `}
        />

        <label
          htmlFor={id}
          className={`
            pointer-events-none absolute
            left-4 top-1/2 -translate-y-1/2
            truncate text-base text-neutral-500
            transition-all duration-150
            sm:left-5 sm:text-sm
            peer-focus:top-2
            peer-focus:translate-y-0
            peer-focus:text-[10px]
            peer-[:not(:placeholder-shown)]:top-2
            peer-[:not(:placeholder-shown)]:translate-y-0
            peer-[:not(:placeholder-shown)]:text-[10px]
            ${trailing ? "max-w-[calc(100%-4rem)]" : "max-w-[calc(100%-2rem)]"}
          `}
        >
          {label}
        </label>

        {trailing && (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 sm:right-2">
            {trailing}
          </div>
        )}
      </div>

      {error && <p className="mt-1 ml-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

// ======================================================
// ROLE-BASED REDIRECTION
// ======================================================

function redirectByRole(navigate, userDetails) {
  const roleId = Number(userDetails.role_id);

  switch (roleId) {
    case 1:
      navigate("/Smmedashboard", { replace: true });
      break;
    case 2:
      navigate("/EDTeamDashboard", { replace: true });
      break;
    case 3:
      navigate("/unauthorized", { replace: true });
      break;
    case 4:
      navigate("/super-admin", { replace: true });
      break;
    default:
      navigate("/unauthorized", { replace: true });
  }
}

// ======================================================
// LOGIN COMPONENT
// ======================================================

export default function Login() {
  const navigate = useNavigate();
  const { login, googleLogin } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Responsive Google button width (Google allows 200–400px)
  const googleWrapRef = useRef(null);
  const googleWrapWidth = useElementWidth(googleWrapRef);
  const googleButtonWidth = Math.min(
    400,
    Math.max(200, googleWrapWidth || 300)
  );

  // ======================================================
  // NORMAL EMAIL/PASSWORD LOGIN
  // ======================================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    const email = identifier.trim().toLowerCase();
    const nextErrors = {};

    if (!email) {
      nextErrors.identifier = "Email address is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.identifier = "Enter a valid email address";
    }

    if (!password) {
      nextErrors.password = "Password is required";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);

    try {
      const userDetails = await login(email, password);

      if (!userDetails) {
        throw new Error("Login failed. No user details returned.");
      }

      redirectByRole(navigate, userDetails);
    } catch (error) {
      console.error("Login failed:", error);

      setErrors({
        general:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "Unable to log in. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  // ======================================================
  // GOOGLE LOGIN (stable callbacks so GoogleLogin does not
  // re-run google.accounts.id.initialize() on every render)
  // ======================================================

  const handleGoogleSuccessRef = useRef();

  handleGoogleSuccessRef.current = async (credentialResponse) => {
    setErrors({});

    if (!credentialResponse?.credential) {
      setErrors({
        general: "Google did not return a valid credential. Please try again.",
      });
      return;
    }

    setGoogleLoading(true);

    try {
      const userDetails = await googleLogin(credentialResponse.credential);

      if (!userDetails) {
        throw new Error("No user details returned from Google login.");
      }

      redirectByRole(navigate, userDetails);
    } catch (error) {
      console.error("Google login error:", error);

      setErrors({
        general:
          error.response?.data?.message ||
          error.message ||
          "Google sign-in failed. Please try again.",
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  // These two never change identity, so GoogleLogin's effect runs once.
  const onGoogleSuccess = useCallback(
    (credentialResponse) => handleGoogleSuccessRef.current(credentialResponse),
    []
  );

  const onGoogleError = useCallback(() => {
    setGoogleLoading(false);
    setErrors({
      general: "Google sign-in was unsuccessful. Please try again.",
    });
  }, []);

  // ======================================================
  // USER INTERFACE
  // ======================================================

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-[#F5F6FA] text-neutral-900">
      <div className="flex min-h-[100dvh] w-full">
        {/* LEFT BRANDING PANEL */}

        <aside
          className="
            relative hidden min-h-[100dvh]
            w-[42%] shrink-0 overflow-hidden
            bg-[#201E64]
            lg:flex xl:w-[45%]
          "
        >
          <div
            className="
              absolute -left-32 -top-32
              h-80 w-80 rounded-full bg-white/5
              xl:h-96 xl:w-96
            "
          />

          <div
            className="
              absolute -bottom-40 -right-32
              h-[420px] w-[420px]
              rounded-full bg-white/5
              xl:h-[500px] xl:w-[500px]
            "
          />

          <div
            className="
              relative z-10 flex min-h-[100dvh]
              w-full flex-col justify-between gap-8
              p-8 lg:p-10 xl:p-12 2xl:p-16
            "
          >
            <div>
              <img
                src="/Tongaat-Huletts-Logo.png"
                alt="Tongaat Hulett"
                className="h-auto w-[180px] lg:w-[210px] xl:w-[260px] 2xl:w-[300px]"
                draggable="false"
              />
            </div>

            <div className="max-w-sm text-white xl:max-w-md">
              <div className="mb-5 h-1 w-10 rounded-full bg-white/80 xl:mb-6 xl:w-12" />

              <h2
                className="
                  text-3xl font-bold leading-tight
                  tracking-tight xl:text-4xl 2xl:text-5xl
                "
              >
                Empowering businesses.
                <br />
                Growing communities.
              </h2>

              <p
                className="
                  mt-4 max-w-md text-sm leading-6
                  text-white/75 xl:mt-5
                  xl:text-base xl:leading-7
                  2xl:text-lg
                "
              >
                Access your Tongaat Hulett business support platform and manage
                your opportunities, applications and business activities in one
                place.
              </p>
            </div>

            <div className="text-xs text-white/50 xl:text-sm">
              © {new Date().getFullYear()} Tongaat Hulett
            </div>
          </div>
        </aside>

        {/* RIGHT LOGIN SECTION */}

        <main
          className="
            flex min-h-[100dvh] min-w-0 flex-1
            items-center justify-center
            px-4 py-6 sm:px-6 sm:py-8
            md:px-10 lg:px-8 xl:px-12
            pb-[max(1.5rem,env(safe-area-inset-bottom))]
            pt-[max(1.5rem,env(safe-area-inset-top))]
          "
        >
          <div className="mx-auto w-full max-w-[420px] md:max-w-[460px] lg:max-w-[420px]">
            {/* MOBILE / TABLET LOGO */}

            <div className="mb-5 flex justify-center sm:mb-6 lg:hidden">
              <img
                src="/Tongaat-Huletts-Logo.png"
                alt="Tongaat Hulett"
                className="
                  h-auto w-[150px]
                  min-[360px]:w-[170px]
                  sm:w-[200px] md:w-[230px]
                "
                draggable="false"
              />
            </div>

            {/* LOGIN CARD */}

            <div
              className="
                w-full rounded-none
                border border-neutral-200
                bg-white p-4 shadow-sm
                min-[360px]:p-5
                sm:p-7 md:p-8
              "
            >
              <div className="mb-5 text-center sm:mb-6">
                <h1
                  className="text-2xl font-bold tracking-tight sm:text-3xl"
                  style={{ color: NAVY }}
                >
                  Welcome Back!
                </h1>

                <p className="mt-1 text-xs text-neutral-500 sm:mt-2 sm:text-sm">
                  Sign in to your account to continue.
                </p>
              </div>

              {/* ERROR MESSAGE */}

              {errors.general && (
                <div
                  role="alert"
                  className="
                    mb-5 break-words border border-red-200
                    bg-red-50 px-3 py-3 text-sm text-red-700
                    sm:px-4
                  "
                >
                  {errors.general}
                </div>
              )}

              {/* LOGIN FORM */}

              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4 sm:space-y-5"
              >
                <FloatingInput
                  id="identifier"
                  label="Email Address"
                  type="email"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (Object.keys(errors).length) setErrors({});
                  }}
                  autoComplete="email"
                  error={errors.identifier}
                  disabled={loading || googleLoading}
                />

                <FloatingInput
                  id="password"
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (Object.keys(errors).length) setErrors({});
                  }}
                  autoComplete="current-password"
                  error={errors.password}
                  disabled={loading || googleLoading}
                  trailing={
                    <button
                      type="button"
                      disabled={loading || googleLoading}
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="
                        flex h-10 w-10 items-center justify-center
                        text-neutral-500 transition
                        hover:bg-neutral-100 hover:text-[#201E64]
                        focus:outline-none focus-visible:ring-2
                        focus-visible:ring-[#201E64]
                      "
                    >
                      {showPassword ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                  }
                />

                {/* FORGOT PASSWORD */}

                <div className="flex items-center justify-end px-0.5">
                  <button
                    type="button"
                    onClick={() => navigate("/forgot-password")}
                    className="
                      -my-1 py-2 pl-2 text-xs font-medium text-[#201E64]
                      hover:underline focus:outline-none
                      focus-visible:ring-2 focus-visible:ring-[#201E64]
                      sm:text-sm
                    "
                  >
                    Forgot Password?
                  </button>
                </div>

                {/* LOGIN BUTTON */}

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="
                    flex h-12 w-full items-center
                    justify-center gap-2
                    rounded-none bg-[#201E64]
                    text-sm font-semibold text-white
                    shadow-sm transition-all duration-200
                    hover:bg-[#2B2889] hover:shadow-md
                    active:scale-[0.99]
                    focus:outline-none focus-visible:ring-2
                    focus-visible:ring-[#201E64]
                    focus-visible:ring-offset-2
                    disabled:cursor-not-allowed disabled:opacity-60
                  "
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Log In"
                  )}
                </button>
              </form>

              {/* DIVIDER */}

              <div className="my-5 flex items-center gap-3 sm:my-6 sm:gap-4">
                <span className="h-px flex-1 bg-neutral-200" />
                <span className="text-[10px] font-medium text-neutral-400">
                  OR
                </span>
                <span className="h-px flex-1 bg-neutral-200" />
              </div>

              {/* GOOGLE LOGIN */}

              <div ref={googleWrapRef} className="w-full min-w-0">
                {googleLoading && (
                  <div
                    className="
                      flex h-12 w-full items-center
                      justify-center gap-2 border border-neutral-300
                      text-sm text-neutral-600
                    "
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in with Google...
                  </div>
                )}

                {/* Stays mounted (just hidden) so it is not re-initialized */}
                <div
                  className={`w-full justify-center overflow-hidden ${
                    googleLoading ? "hidden" : "flex"
                  }`}
                >
                  <GoogleLogin
                    onSuccess={onGoogleSuccess}
                    onError={onGoogleError}
                    theme="outline"
                    size="large"
                    shape="rectangular"
                    text="continue_with"
                    width={googleButtonWidth}
                  />
                </div>
              </div>

              {/* REGISTER */}

              <p
                className="
                  mt-5 text-center text-xs
                  leading-5 text-neutral-500
                  sm:mt-6 sm:text-sm
                "
              >
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/createaccount")}
                  className="
                    px-1 py-1.5 font-semibold text-[#201E64]
                    hover:underline focus:outline-none
                    focus-visible:ring-2 focus-visible:ring-[#201E64]
                  "
                >
                  Register
                </button>
              </p>
            </div>

            {/* MOBILE FOOTER */}

            <p
              className="
                mt-4 text-center text-[10px]
                text-neutral-400 sm:text-xs lg:hidden
              "
            >
              © {new Date().getFullYear()} Tongaat Hulett
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}