import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '@/api/categories'
import type { Category, CategoryPayload } from '@/api/categories'
import { ColorSwatches } from '@/components/ColorSwatches'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { errorCode } from '@/lib/api'
import { cn } from '@/lib/utils'

type CategoryType = 'income' | 'expense'

interface EditorState {
  type: CategoryType
  category: Category | null
}

function CategoryForm({
  category,
  pending,
  onSubmit,
}: {
  category: Category | null
  pending: boolean
  onSubmit: (payload: CategoryPayload) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(category?.name ?? '')
  const [color, setColor] = useState<string | null>(category?.color ?? null)

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onSubmit({ name: name.trim(), color })
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="category-name">{t('categories.name')}</Label>
        <Input
          id="category-name"
          value={name}
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label>{t('categories.color')}</Label>
        <ColorSwatches value={color} onChange={setColor} />
      </div>
      <Button type="submit" className="w-full" disabled={pending || !name.trim()}>
        {t('common.save')}
      </Button>
    </form>
  )
}

export function CategoriesPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })

  const [editor, setEditor] = useState<EditorState | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['categories'] })
  const notifyError = (error: unknown) =>
    toast.error(t([`errors.${errorCode(error)}`, 'errors.unknown_error']))

  const saveMutation = useMutation({
    mutationFn: (vars: { editor: EditorState; payload: CategoryPayload }) =>
      vars.editor.category
        ? updateCategory(vars.editor.category.id, vars.payload)
        : createCategory({ ...vars.payload, type: vars.editor.type }),
    onSuccess: () => {
      invalidate()
      setEditor(null)
      toast.success(t('common.saved'))
    },
    onError: notifyError,
  })

  const archiveMutation = useMutation({
    mutationFn: (category: Category) =>
      updateCategory(category.id, { archived: !category.archived }),
    onSuccess: invalidate,
    onError: notifyError,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
    onError: (error) => {
      notifyError(error)
      setDeleting(null)
    },
  })

  const categories = categoriesQuery.data ?? []

  const section = (type: CategoryType) => {
    const items = categories.filter((category) => category.type === type)
    const sorted = [...items.filter((c) => !c.archived), ...items.filter((c) => c.archived)]
    const title = type === 'expense' ? t('categories.expenses') : t('categories.incomeTitle')

    return (
      <section className="rounded-lg border bg-card">
        <header className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-display text-lg font-semibold">
            {title}{' '}
            <span className="ml-1 text-sm font-normal text-muted-foreground">{items.length}</span>
          </h2>
          <Button size="sm" variant="outline" onClick={() => setEditor({ type, category: null })}>
            <Plus className="size-4" /> {t('categories.new')}
          </Button>
        </header>
        {sorted.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {t('categories.empty')}
          </p>
        ) : (
          <ul>
            {sorted.map((category) => (
              <li
                key={category.id}
                className="flex items-center gap-3 border-b border-paper-line px-4 py-2.5 last:border-0"
              >
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: category.color ?? 'var(--muted-foreground)' }}
                />
                <span
                  className={cn(
                    'flex-1 truncate text-sm',
                    category.archived && 'text-muted-foreground line-through',
                  )}
                >
                  {category.name}
                </span>
                {category.archived ? (
                  <Badge variant="outline" className="text-[10px]">
                    {t('categories.archivedBadge')}
                  </Badge>
                ) : null}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-8">
                      <MoreVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditor({ type, category })}>
                      <Pencil className="size-4" /> {t('common.edit')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => archiveMutation.mutate(category)}>
                      {category.archived ? (
                        <>
                          <ArchiveRestore className="size-4" /> {t('accounts.unarchive')}
                        </>
                      ) : (
                        <>
                          <Archive className="size-4" /> {t('accounts.archive')}
                        </>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => setDeleting(category)}>
                      <Trash2 className="size-4" /> {t('common.delete')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }

  return (
    <div>
      <PageHeader title={t('nav.categories')} />

      {categoriesQuery.isLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {section('expense')}
          {section('income')}
        </div>
      )}

      <Dialog open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {editor?.category ? t('categories.edit') : t('categories.new')}
            </DialogTitle>
          </DialogHeader>
          {editor ? (
            <CategoryForm
              key={editor.category?.id ?? `new-${editor.type}`}
              category={editor.category}
              pending={saveMutation.isPending}
              onSubmit={(payload) => saveMutation.mutate({ editor, payload })}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('categories.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('categories.deleteDescription', { name: deleting?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
