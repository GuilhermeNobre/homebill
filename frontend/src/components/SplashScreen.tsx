import { BrandMark } from '@/components/brand'

export function SplashScreen() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <BrandMark className="size-12 animate-pulse" />
    </div>
  )
}
