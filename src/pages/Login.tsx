import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useLogin } from '@/components/auth/useAuth'
import { useCurrentUser } from '@/components/support/useSupport'
import { Tip } from '@/components/ui/DetailSection'
import { cn } from '@/lib/cn'
import { APP_VERSION } from '@/lib/nav'
import { ApiError } from '@/services/http'

/** Outlined field with its label on the border (like the original's login fields). */
function Field({
  id,
  label,
  error,
  filled,
  children,
}: {
  id: string
  label: string
  error?: string
  filled: boolean
  children: (props: { className: string; describedBy?: string }) => ReactNode
}) {
  return (
    <div>
      <div className="group relative">
        {children({
          className: cn(
            'peer block h-14 w-full rounded border bg-surface px-3.5 text-base text-text outline-none transition-colors duration-150 focus:border-accent focus:ring-1 focus:ring-accent lg:hover:border-text-faint',
            error ? 'border-danger' : 'border-border',
          ),
          describedBy: error ? `${id}-error` : undefined,
        })}
        <label
          htmlFor={id}
          className={cn(
            'pointer-events-none absolute left-2.5 bg-surface px-1 transition-all duration-150',
            'group-focus-within:-top-2 group-focus-within:translate-y-0 group-focus-within:text-[12px] group-focus-within:leading-4 group-focus-within:text-accent',
            filled ? '-top-2 text-[12px] leading-4' : 'top-1/2 -translate-y-1/2 text-base',
            error ? 'text-danger' : 'text-text-muted',
          )}
        >
          {label}
        </label>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 px-3.5 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** The login page: email and password only (no registration). */
export function Login() {
  const id = useId()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const login = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Logging in always opens the dashboard.
  if (me.data) return <Navigate to="/" replace />

  const error = login.error instanceof ApiError ? login.error : null
  const fieldErrors = error?.fieldErrors ?? {}
  const message = login.error ? (error ? (error.fieldErrors ? null : error.message) : "Can't reach the server. Check your connection and try again.") : null

  function submit(e: FormEvent) {
    e.preventDefault()
    login.mutate({ email, password }, { onSuccess: () => navigate('/', { replace: true }) })
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <main className="flex min-h-dvh flex-col items-center bg-bg px-4 pt-[clamp(2rem,6vh,4rem)] pb-10">
        <h1 className="text-[28px] font-bold text-text">Login</h1>
        <p className="mt-1 text-lg text-text-muted">to your bakestreet account</p>

        <div className="mt-8 w-full max-w-[608px]">
          <form noValidate onSubmit={submit} className="rounded bg-surface px-5 py-10 shadow-sm sm:px-[52px] sm:pt-[52px] sm:pb-14" aria-label="Login">
            <div className="space-y-7">
              <Field id={`${id}-email`} label="Email" error={fieldErrors.email} filled={email !== ''}>
                {({ className, describedBy }) => (
                  <input
                    id={`${id}-email`}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={describedBy}
                    className={className}
                  />
                )}
              </Field>

              <Field id={`${id}-password`} label="Password" error={fieldErrors.password} filled={password !== ''}>
                {({ className, describedBy }) => (
                  <div className="relative">
                    <input
                      id={`${id}-password`}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={describedBy}
                      className={cn(className, 'pr-14')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute top-1/2 right-1.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
                    >
                      {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
                    </button>
                  </div>
                )}
              </Field>
            </div>

            {message ? (
              <p role="alert" className="mt-5 text-sm text-danger">
                {message}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={login.isPending}
              className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded bg-accent text-[15px] font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 enabled:active:bg-accent-hover disabled:opacity-70 lg:enabled:hover:bg-accent-hover"
            >
              {login.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
              Log in
            </button>

            <div className="mt-4 flex justify-center">
              <Tip label="Coming soon">
                <button
                  type="button"
                  aria-disabled="true"
                  aria-label="forgot password? (coming soon)"
                  className="min-h-11 rounded px-2 text-lg text-accent aria-disabled:cursor-default lg:min-h-0 lg:hover:underline"
                >
                  forgot password?
                </button>
              </Tip>
            </div>
          </form>
          <p className="mt-16 text-xs tracking-wider text-text tabular">{APP_VERSION}</p>
        </div>
      </main>
    </Tooltip.Provider>
  )
}
