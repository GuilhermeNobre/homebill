import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'

import { authConfig } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { AuthLayout } from '@/pages/auth/AuthLayout'

const schema = z
  .object({
    name: z.string().min(1, 'nameRequired'),
    email: z.email('invalidEmail'),
    password: z.string().min(8, 'passwordMin'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'passwordMismatch',
    path: ['confirmPassword'],
  })

type FormData = z.infer<typeof schema>

export function RegisterPage() {
  const { t } = useTranslation()
  const { registerUser } = useAuth()
  const navigate = useNavigate()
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
      await registerUser({ name: data.name, email: data.email, password: data.password })
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(error instanceof ApiError ? error.code : 'unknown_error')
    }
  }

  if (config.data?.allow_registration === false) {
    return (
      <AuthLayout>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {t('auth.registerTitle')}
        </h1>
        <div className="mt-6 rounded-md bg-warning-soft px-4 py-3 text-sm">
          {t('auth.registrationDisabled')}
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            {t('auth.signIn')}
          </Link>
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        {t('auth.registerTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t('auth.registerSubtitle')}</p>

      <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">{t('auth.name')}</Label>
          <Input id="name" autoComplete="name" autoFocus {...register('name')} />
          {errors.name ? (
            <p className="text-xs text-expense">{t(`auth.validation.${errors.name.message}`)}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">{t('auth.email')}</Label>
          <Input id="email" type="email" autoComplete="email" {...register('email')} />
          {errors.email ? (
            <p className="text-xs text-expense">{t(`auth.validation.${errors.email.message}`)}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">{t('auth.password')}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            {...register('password')}
          />
          {errors.password ? (
            <p className="text-xs text-expense">
              {t(`auth.validation.${errors.password.message}`)}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">{t('auth.confirmPassword')}</Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword ? (
            <p className="text-xs text-expense">
              {t(`auth.validation.${errors.confirmPassword.message}`)}
            </p>
          ) : null}
        </div>

        {serverError ? (
          <div className="rounded-md bg-expense-soft px-3 py-2 text-sm text-expense">
            {t([`errors.${serverError}`, 'errors.unknown_error'])}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('auth.submitRegister')}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        {t('auth.haveAccount')}{' '}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          {t('auth.signIn')}
        </Link>
      </p>
    </AuthLayout>
  )
}
