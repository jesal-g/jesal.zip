import LoginForm from "../tracker/LoginForm";
import { BigTitle } from "../ui/Title";
import { PRIVATE } from "./apps";
import { PHONE_MENU, useDesktopSize } from "./layout";
import { navigate } from "./router";
import { signedIn, stopAsking, useSession } from "./session";
import TitleBar from "./TitleBar";
import { useFront } from "./windows";

// The one way to sign in, on top of whatever you're doing. It's there when you ask for it, when a page is
// private, and when the sign-in ran out. After signing in you're where you were headed, because you never left.
const SignIn = () => {
  const { signedIn: already, checked, lapsed, asking, setUp } = useSession();
  const { phone } = useDesktopSize();
  const front = useFront();
  const locked = PRIVATE.includes(front) && checked && !already && !lapsed;
  if (already || !(asking || locked)) return null;

  const close = () => {
    stopAsking();
    // Nothing is open behind it when the page is private
    if (front && !document.querySelector(`[data-window="${front}"]`)) navigate("/");
  };
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex justify-center px-3 pt-3 sm:items-center sm:pb-20 sm:pt-7" style={phone ? { top: PHONE_MENU } : undefined}>
      <section role="dialog" aria-label="Sign in" onKeyDown={(e) => e.key === "Escape" && close()}
        className="site-window pointer-events-auto h-fit w-full max-w-sm overflow-hidden rounded-lg bg-white font-mono text-gray-900 shadow-2xl">
        <TitleBar title="sign in" close={close} />
        <div className="grid gap-4 p-5">
          <BigTitle className="text-3xl">Sign in</BigTitle>
          {lapsed && <p className="font-sans text-gray-700">Your sign-in ran out. Sign in again to carry on. What you typed is still there.</p>}
          {!lapsed && !asking && <p className="font-sans text-gray-700">This page is private.</p>}
          {setUp ? <LoginForm onSignedIn={signedIn} /> : <p className="font-sans text-gray-700">Sign-in isn&apos;t set up here. Connect the database and add TOTP_SECRET and SESSION_SECRET in Vercel, then redeploy.</p>}
        </div>
      </section>
    </div>
  );
};

export default SignIn;
