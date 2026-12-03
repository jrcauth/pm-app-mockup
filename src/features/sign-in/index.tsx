import { useNavigate } from "react-router-dom";
import type { ScreenOption } from "@/app/mockup";
import { Button, TextInput, useToast } from "@/ui";

// Sign-in (README §10). Email + password; no Microsoft SSO in v1 (D30). New accounts (D101). Reset is the only email (D85).
function SignIn() {
  const nav = useNavigate();
  const toast = useToast();
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-canvas p-8">
      <div className="flex w-[400px] max-w-full flex-col gap-5">
        <div className="flex items-baseline justify-center gap-1.5">
          <span className="text-[22px] font-bold tracking-[.06em] text-ink">URBAN</span>
          <span className="text-section font-semibold text-brand">PM</span>
        </div>

        <form
          noValidate
          onSubmit={(e) => { e.preventDefault(); nav("/"); }}
          className="flex flex-col gap-4 rounded-card border border-line bg-surface p-7"
        >
          <div className="flex flex-col gap-1">
            <b className="text-page text-ink">Sign in</b>
            <span className="text-muted">Work orders, schedule and time in one place.</span>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="label-caps">Email</span>
            <TextInput type="email" autoComplete="username" defaultValue="maya.kim@" autoFocus className="!h-9 !px-3" />
          </label>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline">
              <label htmlFor="pw" className="label-caps">Password</label>
              <button
                type="button"
                onClick={() => toast.show("Reset link sent. It's the only email the app sends.")}
                className="ml-auto text-small font-semibold text-brand hover:text-brand-dark hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <TextInput id="pw" type="password" autoComplete="current-password" defaultValue="sample-pass" className="!h-9 !px-3" />
          </div>
          <Button type="submit" variant="primary" className="!h-10 w-full !text-[14px]">Sign in</Button>
        </form>

        <div className="rounded-card bg-mist px-4 py-3 text-small leading-normal text-slate">
          New system, new account: old tracker logins don't carry over. Your manager sends the invite. Password reset is the only email the app sends.
        </div>
      </div>
    </div>
  );
}

export const signInOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: SignIn }];
