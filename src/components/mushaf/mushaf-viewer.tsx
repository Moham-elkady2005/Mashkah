'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  ExpandIcon,
  PaletteIcon,
  PauseIcon,
  PlayIcon,
  ShareIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '@/components/icons';
import { useTheme } from '@/components/providers';
import {
  MUSHAF_IMAGE_SIZE,
  mushafPageImageUrl,
  mushafPagePath,
  type MushafVariant,
} from '@/lib/mushaf-pages';
import { toArabicDigits } from '@/lib/quran';
import { useMushafAudio } from './mushaf-audio';

type PageSurah = {
  number: number;
  name: string;
  fromAyah: number;
  toAyah: number;
};

type MushafViewerProps = {
  page: number;
  totalPages: number;
  variant?: MushafVariant;
  meta: {
    juz: number;
    surahs: PageSurah[];
    firstAyah: { surah: number; ayah: number };
  };
  surahStarts: { number: number; name: string; page: number }[];
  juzStarts: { juz: number; page: number }[];
};

const ZOOM_LEVELS = [100, 125, 150, 175, 200];

const SELECT_CLASS =
  'h-10 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-[11px] text-foreground outline-none transition-colors focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/40 sm:text-xs';

function PageNavLink({
  target,
  basePath,
  disabled,
  label,
  children,
  compact = false,
}: {
  target: number;
  basePath: string;
  disabled: boolean;
  label: string;
  children: ReactNode;
  compact?: boolean;
}) {
  const className = compact
    ? 'icon-btn size-10 shrink-0'
    : 'btn btn-outline gap-1.5 !px-3 !py-2 text-xs';

  if (disabled) {
    return (
      <span
        className={`${className} pointer-events-none opacity-35`}
        aria-disabled="true"
        aria-label={label}
      >
        {children}
      </span>
    );
  }

  return (
    <Link
      href={`${basePath}/${target}`}
      className={className}
      aria-label={label}
      title={label}
      prefetch
    >
      {children}
    </Link>
  );
}

export function MushafViewer({
  page,
  totalPages,
  variant = 'plain',
  meta,
  surahStarts,
  juzStarts,
}: MushafViewerProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const {
    page: audioPage,
    isPlaying: audioPlaying,
    isLoading: audioLoading,
    playPage,
    toggle: toggleAudio,
    isVisible: audioVisible,
  } = useMushafAudio();
  // Track which image URL finished loading/failing, so swapping the theme or
  // the mushaf variant shows the loader again without a reset effect.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [jump, setJump] = useState(String(page));
  const [jumpOpen, setJumpOpen] = useState(false);
  const [shared, setShared] = useState(false);
  const [uiPage, setUiPage] = useState(page);
  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const pageSurfaceRef = useRef<HTMLDivElement>(null);
  const expandedSurfaceRef = useRef<HTMLDivElement>(null);

  // Reset viewer-only state when the page changes, without an effect. The
  // fullscreen view stays open so swiping there turns pages in place.
  if (uiPage !== page) {
    setUiPage(page);
    setZoomIndex(0);
    setJump(String(page));
    setJumpOpen(false);
    setShared(false);
  }

  const isTajweed = variant === 'tajweed';
  const basePath = isTajweed ? '/mushaf/tajweed' : '/mushaf';
  const imageUrl = mushafPageImageUrl(page, variant, theme);
  const prevImageUrl = page > 1 ? mushafPageImageUrl(page - 1, variant, theme) : null;
  const nextImageUrl =
    page < totalPages ? mushafPageImageUrl(page + 1, variant, theme) : null;
  const imageSize = MUSHAF_IMAGE_SIZE[variant];
  const imageAlt = isTajweed
    ? `صفحة ${toArabicDigits(page)} من المصحف الملون بأحكام التجويد`
    : `صفحة ${toArabicDigits(page)} من المصحف الشريف`;
  const loaded = loadedUrl === imageUrl;
  const failed = failedUrl === imageUrl;

  const zoom = ZOOM_LEVELS[zoomIndex];
  const readingHref = `/surah/${meta.firstAyah.surah}?ayah=${meta.firstAyah.ayah}`;
  const startingSurah = surahStarts.find((surah) => surah.page === page);
  const selectedSurah = String(startingSurah?.number ?? meta.surahs[0]?.number ?? '');
  const listeningThisPage = audioPage === page;
  const playingThisPage = listeningThisPage && audioPlaying;

  // Warm the neighbours so the next/previous page opens instantly.
  useEffect(() => {
    for (const url of [prevImageUrl, nextImageUrl]) {
      if (!url) continue;
      const image = new window.Image();
      image.src = url;
    }
  }, [prevImageUrl, nextImageUrl]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;

      if (event.key === 'Escape') {
        setExpanded(false);
        return;
      }

      // RTL reading: the next page is to the left.
      if (event.key === 'ArrowLeft' && page < totalPages) {
        router.push(`${basePath}/${page + 1}`);
      }
      if (event.key === 'ArrowRight' && page > 1) {
        router.push(`${basePath}/${page - 1}`);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [basePath, page, totalPages, router]);

  useEffect(() => {
    if (!expanded) return;

    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [expanded]);

  const goToPage = (value: number) => {
    const target = Math.min(totalPages, Math.max(1, Math.round(value)));
    if (target !== page) router.push(`${basePath}/${target}`);
  };

  const handleJump = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(jump);
    if (Number.isFinite(value)) goToPage(value);
  };

  const handleListen = () => {
    if (listeningThisPage) {
      toggleAudio();
      return;
    }

    // The player moves to this page as soon as the last ayah ends; warming the
    // route makes that page turn instant.
    if (page < totalPages) router.prefetch(`${basePath}/${page + 1}`);
    playPage(page);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}${basePath}/${page}`;
    const title = isTajweed
      ? `صفحة ${toArabicDigits(page)} من المصحف الملون`
      : `صفحة ${toArabicDigits(page)} من المصحف الشريف`;
    const surahNames = meta.surahs.map((surah) => `سورة ${surah.name}`).join(' و');
    const text = `${surahNames} — صفحة ${toArabicDigits(page)}`;

    // Native share sheet on supported devices (mostly mobile).
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        // The user dismissing the sheet is not an error — stop quietly.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }

    // Desktop fallback: copy the page link to the clipboard.
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 1600);
    } catch {
      setShared(false);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent) => {
    // Touch is handled by the native touch listeners below; pointer events can
    // be cancelled by the browser as soon as a swipe drifts vertically.
    if (event.pointerType === 'touch') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swipeStart.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
  };

  const handlePointerUp = (event: ReactPointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;

    if (!start || start.pointerId !== event.pointerId) return;
    if (!expanded && zoom > 100) return;

    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;

    // Ignore vertical scrolling and short taps; a page turn needs a deliberate
    // horizontal drag.
    if (Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY) * 1.4) return;

    if (deltaX < 0 && page < totalPages) goToPage(page + 1);
    if (deltaX > 0 && page > 1) goToPage(page - 1);
  };

  const handlePointerCancel = () => {
    swipeStart.current = null;
  };

  // Finger swipes: decide the gesture direction in the first few pixels of
  // movement and stop vertical scrolling once it is clearly horizontal. This
  // keeps a slightly diagonal thumb swipe working on phones, which browser
  // pointer events otherwise cancel the moment scrolling starts.
  useEffect(() => {
    const surfaces = [pageSurfaceRef.current, expandedSurfaceRef.current].filter(
      (surface): surface is HTMLDivElement => surface !== null,
    );

    const cleanups = surfaces.map((surface) => {
      const image = surface.querySelector('img');
      let tracking = false;
      let axis: 'h' | 'v' | null = null;
      let startX = 0;
      let startY = 0;
      let lastX = 0;
      let lastY = 0;

      const clearTransform = () => {
        if (image) image.style.transform = '';
      };

      const onTouchStart = (event: TouchEvent) => {
        if (event.touches.length !== 1) {
          tracking = false;
          clearTransform();
          return;
        }
        if (!expanded && zoom > 100) return;
        const touch = event.touches[0];
        startX = lastX = touch.clientX;
        startY = lastY = touch.clientY;
        axis = null;
        tracking = true;
      };

      const onTouchMove = (event: TouchEvent) => {
        if (!tracking) return;
        const touch = event.touches[0];
        if (!touch) return;
        lastX = touch.clientX;
        lastY = touch.clientY;
        const dx = lastX - startX;
        const dy = lastY - startY;

        if (!axis) {
          if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
          axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v';
        }

        if (axis === 'v') return;
        if (event.cancelable) event.preventDefault();
        if (image) {
          image.style.transform = `translateX(${Math.max(-72, Math.min(72, dx))}px)`;
        }
      };

      const finish = (event: TouchEvent) => {
        if (!tracking) return;
        tracking = false;
        clearTransform();

        const touch = event.changedTouches[0];
        if (touch) {
          lastX = touch.clientX;
          lastY = touch.clientY;
        }
        if (axis === 'v') return;

        const dx = lastX - startX;
        const dy = lastY - startY;
        if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.2) return;

        // RTL: the next page lies to the left, so dragging left turns forward.
        if (dx < 0 && page < totalPages) goToPage(page + 1);
        if (dx > 0 && page > 1) goToPage(page - 1);
      };

      const onTouchCancel = () => {
        tracking = false;
        axis = null;
        clearTransform();
      };

      surface.addEventListener('touchstart', onTouchStart, { passive: true });
      surface.addEventListener('touchmove', onTouchMove, { passive: false });
      surface.addEventListener('touchend', finish, { passive: true });
      surface.addEventListener('touchcancel', onTouchCancel, { passive: true });

      return () => {
        clearTransform();
        surface.removeEventListener('touchstart', onTouchStart);
        surface.removeEventListener('touchmove', onTouchMove);
        surface.removeEventListener('touchend', finish);
        surface.removeEventListener('touchcancel', onTouchCancel);
      };
    });

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  });

  // Zoom + fullscreen + share. Rendered inside the toolbar on desktop and
  // under the page on phones, where vertical space is scarce.
  const viewControls = (
    <>
      <div className="flex items-center gap-0.5 rounded-full border border-border/70 px-1 py-0.5">
        <button
          type="button"
          onClick={() => setZoomIndex((index) => Math.max(0, index - 1))}
          disabled={zoomIndex === 0}
          className="icon-btn size-8 disabled:pointer-events-none disabled:opacity-35"
          aria-label="تصغير الصفحة"
          title="تصغير"
        >
          <ZoomOutIcon size={15} />
        </button>

        <span className="w-9 text-center text-[10px] font-medium text-muted">
          {toArabicDigits(zoom)}٪
        </span>

        <button
          type="button"
          onClick={() => setZoomIndex((index) => Math.min(ZOOM_LEVELS.length - 1, index + 1))}
          disabled={zoomIndex === ZOOM_LEVELS.length - 1}
          className="icon-btn size-8 disabled:pointer-events-none disabled:opacity-35"
          aria-label="تكبير الصفحة"
          title="تكبير"
        >
          <ZoomInIcon size={15} />
        </button>
      </div>

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="icon-btn size-9"
          aria-label="عرض الصفحة بحجم كبير"
          title="عرض كبير"
        >
          <ExpandIcon size={16} />
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="icon-btn size-9"
          aria-label={shared ? 'تم نسخ رابط الصفحة' : 'مشاركة الصفحة'}
          title={shared ? 'تم نسخ الرابط' : 'مشاركة الصفحة'}
        >
          {shared ? <CheckIcon size={16} className="text-primary" /> : <ShareIcon size={16} />}
        </button>
        <span className="sr-only" role="status">
          {shared ? 'تم نسخ رابط الصفحة' : ''}
        </span>
      </div>
    </>
  );

  const swipeHint = (
    <p className="mx-auto mt-3 flex w-fit items-center justify-center gap-1.5 rounded-full border border-accent/25 bg-accent/[0.07] px-3 py-1.5 text-[11px] font-medium text-accent sm:hidden">
      <ArrowRightIcon size={13} />
      اسحب بيدك يمينًا أو يسارًا لتقليب الصفحة
      <ArrowLeftIcon size={13} />
    </p>
  );

  return (
    <div
      className={`mx-auto w-full max-w-5xl px-3 pt-4 sm:px-6 sm:pt-6 ${
        audioVisible ? 'pb-44 sm:pb-36' : 'pb-12 sm:pb-16'
      }`}
    >
      <div className="surface-card p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <PageNavLink
            target={page - 1}
            basePath={basePath}
            disabled={page <= 1}
            label="الصفحة السابقة"
            compact
          >
            <ArrowRightIcon size={18} />
          </PageNavLink>

          <div className="flex min-w-0 flex-1 flex-col items-center">
            <span className="text-xs font-semibold text-foreground sm:text-sm">
              صفحة {toArabicDigits(page)}{' '}
              <span className="font-normal text-muted">/ {toArabicDigits(totalPages)}</span>
            </span>
            <span className="mt-0.5 truncate text-[10px] text-muted">
              الجزء {toArabicDigits(meta.juz)} ·{' '}
              {meta.surahs.map((surah) => surah.name).join(' · ')}
            </span>
          </div>

          <PageNavLink
            target={page + 1}
            basePath={basePath}
            disabled={page >= totalPages}
            label="الصفحة التالية"
            compact
          >
            <ArrowLeftIcon size={18} />
          </PageNavLink>
        </div>

        <button
          type="button"
          onClick={() => setJumpOpen((open) => !open)}
          aria-expanded={jumpOpen}
          aria-controls="mushaf-jump"
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border/70 py-1.5 text-[10px] font-medium text-muted transition-colors hover:text-foreground sm:hidden"
        >
          الانتقال إلى صفحة أو جزء أو سورة
          <ChevronDownIcon
            size={13}
            className={`transition-transform ${jumpOpen ? 'rotate-180' : ''}`}
          />
        </button>

        <div id="mushaf-jump" className={`mt-3 ${jumpOpen ? 'block' : 'hidden'} sm:block`}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <select
              value={selectedSurah}
              onChange={(event) => {
                const surah = surahStarts.find((item) => String(item.number) === event.target.value);
                if (surah) goToPage(surah.page);
              }}
              className={SELECT_CLASS}
              aria-label="الانتقال إلى سورة"
            >
              {surahStarts.map((surah) => (
                <option key={surah.number} value={String(surah.number)}>
                  سورة {surah.name} — ص {toArabicDigits(surah.page)}
                </option>
              ))}
            </select>

            <select
              value={String(meta.juz)}
              onChange={(event) => {
                const juz = juzStarts.find((item) => String(item.juz) === event.target.value);
                if (juz) goToPage(juz.page);
              }}
              className={SELECT_CLASS}
              aria-label="الانتقال إلى جزء"
            >
              {juzStarts.map((juz) => (
                <option key={juz.juz} value={String(juz.juz)}>
                  الجزء {toArabicDigits(juz.juz)} — ص {toArabicDigits(juz.page)}
                </option>
              ))}
            </select>

            <form onSubmit={handleJump} className="col-span-2 flex items-center gap-1.5 sm:col-span-1">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={totalPages}
                value={jump}
                onChange={(event) => setJump(event.target.value)}
                className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-center text-xs text-foreground outline-none transition-colors focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/40 sm:w-20 sm:flex-none"
                aria-label="رقم الصفحة"
                title="رقم الصفحة"
                placeholder="صفحة"
              />
              <button type="submit" className="btn btn-outline h-10 shrink-0 !px-4 text-[11px]">
                انتقال
              </button>
            </form>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:mt-3 sm:gap-2">
          <Link
            href={mushafPagePath(page, isTajweed ? 'plain' : 'tajweed')}
            className={`btn h-9 justify-center gap-1.5 !px-2 text-[10px] sm:h-10 sm:text-xs ${
              isTajweed ? 'btn-outline' : 'btn-outline border-accent/40 text-accent'
            }`}
            prefetch
          >
            {isTajweed ? <BookOpenIcon size={14} /> : <PaletteIcon size={14} />}
            <span className="truncate">
              {isTajweed ? (
                <>
                  <span className="sm:hidden">العادي</span>
                  <span className="hidden sm:inline">الوضع العادي</span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">الملون</span>
                  <span className="hidden sm:inline">المصحف الملون</span>
                </>
              )}
            </span>
          </Link>

          <button
            type="button"
            onClick={handleListen}
            className="btn btn-outline h-9 justify-center gap-1.5 !px-2 text-[10px] sm:h-10 sm:text-xs"
            aria-label={
              playingThisPage
                ? 'إيقاف الاستماع للصفحة'
                : listeningThisPage
                  ? 'متابعة الاستماع للصفحة'
                  : 'الاستماع إلى الصفحة'
            }
          >
            {audioLoading && listeningThisPage ? (
              <span className="size-3.5 animate-spin rounded-full border-2 border-foreground/25 border-t-foreground" />
            ) : playingThisPage ? (
              <PauseIcon size={14} />
            ) : (
              <PlayIcon size={14} />
            )}
            <span className="truncate">
              {playingThisPage ? 'إيقاف' : listeningThisPage ? 'متابعة' : 'استمع'}
            </span>
          </button>

          <Link
            href={readingHref}
            className="btn btn-primary h-9 justify-center gap-1.5 !px-2 text-[10px] sm:h-10 sm:text-xs"
          >
            <BookOpenIcon size={14} />
            <span className="truncate">اقرأ واستمع</span>
          </Link>
        </div>

        <div className="mt-2 hidden items-center justify-between gap-2 sm:flex">{viewControls}</div>

        <div className="mt-2 hidden items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex">
          {meta.surahs.map((surah) => (
            <span key={surah.number} className="chip shrink-0">
              سورة {surah.name} · {toArabicDigits(surah.fromAyah)}–{toArabicDigits(surah.toAyah)}
            </span>
          ))}
        </div>
      </div>

      <div
        className={`relative mx-auto mt-3 w-full overflow-hidden rounded-[1.35rem] border border-border p-1.5 shadow-2xl shadow-black/10 sm:mt-4 sm:rounded-[1.5rem] sm:p-3 ${
          isTajweed ? 'max-w-xl' : 'max-w-3xl'
        } ${isTajweed && theme === 'dark' ? 'bg-[#0D0F12]' : 'bg-white'}`}
      >
        {!loaded && !failed ? (
          <div
            className="pointer-events-none absolute inset-1.5 z-10 animate-pulse rounded-[1.1rem] bg-foreground/[0.06] sm:inset-3"
            aria-hidden="true"
          />
        ) : null}

        {failed ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="max-w-sm text-sm text-foreground/70">
              تعذّر تحميل صورة الصفحة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة، أو افتح وضع
              القراءة النصية.
            </p>
            <Link href={readingHref} className="btn btn-primary text-sm">
              افتح وضع القراءة
            </Link>
          </div>
        ) : (
          <div
            ref={pageSurfaceRef}
            className="overflow-x-auto"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            style={{ touchAction: zoom > 100 ? 'pan-x pan-y' : 'pan-y' }}
          >
            <img
              key={imageUrl}
              src={imageUrl}
              alt={imageAlt}
              width={imageSize.width}
              height={imageSize.height}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              draggable={false}
              // A cached image can finish loading before hydration, in which
              // case onLoad never fires and the page would stay transparent.
              ref={(node) => {
                if (node?.complete && node.naturalWidth > 0) setLoadedUrl(imageUrl);
              }}
              onLoad={() => setLoadedUrl(imageUrl)}
              onError={() => setFailedUrl(imageUrl)}
              className={`block h-auto max-h-[calc(100dvh-17rem)] max-w-none select-none rounded-[1.1rem] object-contain transition-opacity duration-300 sm:max-h-none ${
                loaded ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ width: `${zoom}%` }}
            />
          </div>
        )}
      </div>

      {swipeHint}

      <div className="mt-3 flex items-center justify-between gap-2 sm:hidden">{viewControls}</div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <PageNavLink
          target={page - 1}
          basePath={basePath}
          disabled={page <= 1}
          label="الصفحة السابقة"
        >
          <ArrowRightIcon size={15} />
          الصفحة السابقة
        </PageNavLink>

        <span className="text-[11px] text-muted">
          {toArabicDigits(page)} / {toArabicDigits(totalPages)}
        </span>

        <PageNavLink
          target={page + 1}
          basePath={basePath}
          disabled={page >= totalPages}
          label="الصفحة التالية"
        >
          الصفحة التالية
          <ArrowLeftIcon size={15} />
        </PageNavLink>
      </div>

      {isTajweed ? (
        <details className="mx-auto mt-5 max-w-lg rounded-xl border border-border bg-surface px-4 py-2.5 text-[11px] text-muted">
          <summary className="cursor-pointer text-center font-medium text-foreground">
            ما معنى الألوان؟
          </summary>
          <p className="mt-2 leading-relaxed">
            الألوان تحدّد أحكام التجويد في الصفحة — المدود، والغنة، والقلقلة، والإخفاء،
            والإدغام وغيرها — وهي جزء من ملف الصفحة نفسه كما أصدره مجمع الملك فهد لطباعة
            المصحف الشريف.
          </p>
        </details>
      ) : null}

      <p className="mt-5 text-center text-[10px] leading-relaxed text-muted/80 sm:mt-6 sm:text-[11px]">
        {isTajweed
          ? 'صور المصحف الملون (تجويد KFGQPC V4) من مجمع الملك فهد لطباعة المصحف الشريف، عبر Quranic Universal Library — ترقيم المصحف المدني ٦٠٤ صفحة.'
          : 'صور صفحات المصحف من مشروع Quran SVG (رخصة MIT)، مشتقة من صفحات مجمع الملك فهد لطباعة المصحف الشريف — ترقيم المصحف المدني ٦٠٤ صفحة.'}
      </p>

      {expanded ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-2 backdrop-blur-sm sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-label={`صفحة ${toArabicDigits(page)} ${
            isTajweed ? 'الملونة ' : ''
          }مكبّرة`}
        >
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="إغلاق العرض المكبّر"
            onClick={() => setExpanded(false)}
          />

          <div
            ref={expandedSurfaceRef}
            className="relative flex max-h-[94dvh] w-full items-center justify-center"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            style={{ touchAction: 'pan-y' }}
          >
            <img
              src={imageUrl}
              alt={imageAlt}
              draggable={false}
              className={`max-h-[92dvh] w-auto max-w-full select-none rounded-lg object-contain shadow-2xl ${
                isTajweed && theme === 'dark' ? 'bg-[#0D0F12]' : 'bg-white'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="icon-btn absolute end-3 top-3 bg-black/55 text-white hover:bg-black/75 hover:text-white"
            aria-label="إغلاق"
            title="إغلاق (Esc)"
          >
            <CloseIcon size={18} />
          </button>

          <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-3 text-white/80">
            <PageNavLink
              target={page - 1}
              basePath={basePath}
              disabled={page <= 1}
              label="الصفحة السابقة"
              compact
            >
              <ArrowRightIcon size={18} />
            </PageNavLink>
            <span className="text-[11px]">
              {toArabicDigits(page)} / {toArabicDigits(totalPages)}
            </span>
            <PageNavLink
              target={page + 1}
              basePath={basePath}
              disabled={page >= totalPages}
              label="الصفحة التالية"
              compact
            >
              <ArrowLeftIcon size={18} />
            </PageNavLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
