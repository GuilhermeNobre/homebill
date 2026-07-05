import { PencilLine } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/layout/PageHeader'

export function UnderConstruction({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation()
  return (
    <div>
      <PageHeader title={t(titleKey)} />
      <div className="ruled rounded-lg border border-dashed bg-card/60 p-10 text-center">
        <PencilLine className="mx-auto size-8 text-muted-foreground/70" strokeWidth={1.5} />
        <p className="mt-4 text-sm text-muted-foreground">{t('common.underConstruction')}</p>
      </div>
    </div>
  )
}
