import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'

import { authConfig } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { AuthLayout } from '@/pages/auth/AuthLayout'

const schema = z.object({
  email: z.email('invalidEmail'),
  password: z.string().min(1, 'passwordRequired'),
})

type FormData = z.infer<typeof schema>

export function LoginPage() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)

  const config = useQuery({ queryKey: ['auth', 'config'], queryFn: authConfig })

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setServerError(null)
    try {
      await login(data.email, data.password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? '/', { replace: true })
    } catch (error) {
      setServerError(error instanceof ApiError ? error.code : 'unknown_error')
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        {t('auth.loginTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t('auth.loginSubtitle')}</p>

      <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t('auth.email')}</Label>
          <Input id="email" type="email" autoComplete="email" autoFocus {...register('email')} />
          {errors.email ? (
            <p className="text-xs text-expense">{t(`auth.validation.${errors.email.message}`)}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">{t('auth.password')}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            {...register('password')}
          />
          {errors.password ? (
            <p className="text-xs text-expense">
              {t(`auth.validation.${errors.password.message}`)}
            </p>
          ) : null}
        </div>

        {serverError ? (
          <div className="rounded-md bg-expense-soft px-3 py-2 text-sm text-expense">
            {t([`errors.${serverError}`, 'errors.unknown_error'])}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('auth.submitLogin')}
        </Button>
      </form>

      {config.data?.allow_registration !== false ? (
        <p className="mt-6 text-sm text-muted-foreground">
          {t('auth.noAccount')}{' '}
          <Link
            to="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('auth.createOne')}
          </Link>
        </p>
      ) : null}
    </AuthLayout>
  )
}
