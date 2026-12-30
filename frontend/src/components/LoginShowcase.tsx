import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const SLIDES = [
  `${import.meta.env.BASE_URL}images/img1.jpg`,
  `${import.meta.env.BASE_URL}images/img2.jpg`,
  `${import.meta.env.BASE_URL}images/img3.jpg`,
  `${import.meta.env.BASE_URL}images/img4.jpg`,
]

/** 登录页左侧轮播，对照现网 el-carousel（5 秒、悬停箭头、无指示点） */
export function LoginShowcase() {
  const { t } = useTranslation('auth')
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [index])

  return (
    <div className="showcase group relative hidden aspect-[4/3] w-[min(640px,calc(100%-496px))] shrink overflow-hidden rounded-xl border border-[var(--ledger-line)] min-[1181px]:block">
      {SLIDES.map((src, i) => (
        <div
          key={src}
          className="absolute inset-0 bg-cover bg-center transition-opacity duration-500"
          style={{ backgroundImage: `url(${src})`, opacity: i === index ? 1 : 0 }}
        />
      ))}
      <button
        type="button"
        className="absolute top-1/2 left-3 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-lg text-muted-foreground group-hover:flex hover:bg-white"
        onClick={() => setIndex((prev) => (prev + SLIDES.length - 1) % SLIDES.length)}
        aria-label={t('login.prevSlide')}
      >
        ‹
      </button>
      <button
        type="button"
        className="absolute top-1/2 right-3 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-lg text-muted-foreground group-hover:flex hover:bg-white"
        onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
        aria-label={t('login.nextSlide')}
      >
        ›
      </button>
    </div>
  )
}
