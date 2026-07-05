import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { updateMe } from '@/api/auth'
import type { UpdateMePayload } from '@/api/auth'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useTheme } from '@/lib/theme'
import type { Theme } from '@/lib/theme'

const LANGUAGES = [
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'en', label: 'English' },
]

const CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP', 'ARS', 'CAD', 'AUD', 'JPY']

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'passwordRequired'),
    newPassword: z.string().min(8, 'passwordMin'),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'passwordMismatch',
    path: ['confirmNewPassword'],
  })

type PasswordFormData = z.infer<typeof passwordSchema>

export function SettingsPage() {
  const { t } = useTranslation()
  const { user, setUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const [name, setName] = useState(user?.name ?? '')

  const mutation = useMutation({
    mutationFn: (payload: UpdateMePayload) => updateMe(payload),
    onSuccess: (updated) => {
      setUser(updated)
      toast.success(t('common.saved'))
    },
    onError: (error) => {
      const code = error instanceof ApiError ? error.code : 'unknown_error'
      toast.error(t([`errors.${code}`, 'errors.unknown_error']))
    },
  })

  const passwordForm = useForm<PasswordFormData>({ resolver: zodResolver(passwordSchema) })

  const submitPassword = (data: PasswordFormData) => {
    mutation.mutate(
      { current_password: data.currentPassword, new_password: data.newPassword },
      { onSuccess: () => passwordForm.reset() },
    )
  }

  if (!user) return null

  const themeOptions: { value: Theme; icon: typeof Sun; label: string }[] = [
    { value: 'light', icon: Sun, label: t('common.themeLight') },
    { value: 'dark', icon: Moon, label: t('common.themeDark') },
    { value: 'system', icon: Monitor, label: t('common.themeSystem') },
  ]

  return (
    <div>
      <PageHeader title={t('nav.settings')} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('settings.profile')}</CardTitle>
            <CardDescription>{t('settings.profileHint')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">{t('auth.name')}</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('auth.email')}</Label>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <Button
              onClick={() => mutation.mutate({ name })}
              disabled={mutation.isPending || !name.trim() || name === user.name}
            >
              {t('common.save')}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.preferences')}</CardTitle>
            <CardDescription>{t('settings.preferencesHint')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t('common.language')}</Label>
              <Select
                value={user.locale}
                onValueChange={(locale) => mutation.mutate({ locale })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((language) => (
                    <SelectItem key={language.value} value={language.value}>
                      {language.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{t('settings.currency')}</Label>
              <Select
                value={user.currency}
                onValueChange={(currency) => mutation.mutate({ currency })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((currency) => (
                    <SelectItem key={currency} value={currency}>
                      {currency}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{t('settings.currencyHint')}</p>
            </div>

            <div className="space-y-1.5">
              <Label>{t('common.theme')}</Label>
              <div className="flex gap-2">
                {themeOptions.map((option) => (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={theme === option.value ? 'default' : 'outline'}
                    onClick={() => setTheme(option.value)}
                    className="flex-1"
                  >
                    <option.icon className="size-4" />
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('settings.security')}</CardTitle>
            <CardDescription>{t('settings.securityHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4 sm:grid-cols-3"
              onSubmit={passwordForm.handleSubmit(submitPassword)}
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="current-password">{t('auth.currentPassword')}</Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  {...passwordForm.register('currentPassword')}
                />
                {passwordForm.formState.errors.currentPassword ? (
                  <p className="text-xs text-expense">
                    {t(
                      `auth.validation.${passwordForm.formState.errors.currentPassword.message}`,
                    )}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">{t('auth.newPassword')}</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('newPassword')}
                />
                {passwordForm.formState.errors.newPassword ? (
                  <p className="text-xs text-expense">
                    {t(`auth.validation.${passwordForm.formState.errors.newPassword.message}`)}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">{t('auth.confirmNewPassword')}</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('confirmNewPassword')}
                />
                {passwordForm.formState.errors.confirmNewPassword ? (
                  <p className="text-xs text-expense">
                    {t(
                      `auth.validation.${passwordForm.formState.errors.confirmNewPassword.message}`,
                    )}
                  </p>
                ) : null}
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" disabled={mutation.isPending}>
                  {t('settings.changePassword')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
