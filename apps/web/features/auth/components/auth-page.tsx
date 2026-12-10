import Link from "next/link";

type AuthPageProps = { mode: "login" | "register" };

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === "register";
  return (
    <main className="auth-screen">
      <section className="auth-story">
        <Link className="wordmark" href="/"><span className="brand-mark">P</span> PHOENIX</Link>
        <div className="auth-story-content"><span className="eyebrow"><span className="status-dot" /> YOUR LEARNING SPACE</span><h1>{isRegister ? "Build a study habit that lasts." : "Pick up right where you left off."}</h1><p>{isRegister ? "Set your goals, find your rhythm, and make progress one lesson at a time." : "Your plan, lessons, and progress are ready when you are."}</p><div className="keylight-art" aria-hidden="true"><div className="keylight-ring" /><div className="keylight-core" /></div><div className="quote-card"><span>“</span><p>A little progress, repeated often, adds up.</p><small>PHOENIX STUDY NOTE</small></div></div>
        <small className="auth-footnote">A focused space for students to learn and grow.</small>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand"><Link className="wordmark" href="/"><span className="brand-mark">P</span> PHOENIX</Link></div>
        <div className="auth-form-wrap">
          <span className="eyebrow">{isRegister ? "YOUR NEXT CHAPTER" : "WELCOME BACK"}</span>
          <h2>{isRegister ? "Create your account" : "Sign in to Phoenix"}</h2>
          <p className="auth-subtitle">{isRegister ? "Start building your study routine." : "Continue with your learning plan."}</p>
          <button className="social-button" type="button"><span className="social-glyph">G</span> Continue with Google</button>
          <div className="form-divider"><span>or use your email</span></div>
          <form className="auth-form">
            {isRegister && <div className="form-two"><label>First name<input autoComplete="given-name" placeholder="Your first name" /></label><label>Last name<input autoComplete="family-name" placeholder="Your last name" /></label></div>}
            <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" /></label>
            <label>Password<input type="password" autoComplete={isRegister ? "new-password" : "current-password"} placeholder="Enter your password" />{isRegister && <small>Use at least 8 characters.</small>}</label>
            {!isRegister && <div className="form-options"><label className="check-label"><input type="checkbox" /> Remember me</label><Link href="/forgot-password">Forgot password?</Link></div>}
            <button className="button button-dark button-full" type="button">{isRegister ? "Create account" : "Sign in"}<span aria-hidden="true">↗</span></button>
          </form>
          <p className="auth-switch">{isRegister ? "Already have an account?" : "New to Phoenix?"} <Link href={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
          <small className="terms-note">By continuing, you agree to Phoenix’s Terms and Privacy Policy.</small>
        </div>
      </section>
    </main>
  );
}
