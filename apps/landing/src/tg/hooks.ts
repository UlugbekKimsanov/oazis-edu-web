import { useEffect, useRef, useState } from 'react';
import { applyTelegramColors, inTelegram, supports, webApp } from './telegram';

/**
 * Telegram'ning "Orqaga" tugmasi. `handler` null bo'lsa tugma yashiriladi.
 * Oxirgi handler ref'da saqlanadi — har renderda qayta obuna bo'lish shart emas.
 */
export function useBackButton(handler: (() => void) | null): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  const active = handler !== null;

  useEffect(() => {
    if (!supports('6.1') || !webApp) return;
    const button = webApp.BackButton;
    if (!active) {
      button.hide();
      return;
    }
    const onClick = () => ref.current?.();
    button.onClick(onClick);
    button.show();
    return () => {
      button.offClick(onClick);
      button.hide();
    };
  }, [active]);
}

/**
 * Telegram'ning pastki asosiy tugmasi (MainButton). Faqat Telegram ichida ishlaydi;
 * qaytgan qiymat `true` bo'lsa sahifadagi o'xshash tugmani yashirish mumkin.
 */
export function useMainButton({
  text,
  visible,
  loading = false,
  onClick,
}: {
  text: string;
  visible: boolean;
  loading?: boolean;
  onClick: () => void;
}): boolean {
  const ref = useRef(onClick);
  useEffect(() => {
    ref.current = onClick;
  });
  const enabled = inTelegram && webApp !== null;

  useEffect(() => {
    if (!enabled || !webApp) return;
    const button = webApp.MainButton;
    if (!visible) {
      button.hide();
      return;
    }
    const handle = () => ref.current();
    button.setParams({
      text,
      color: '#2E9E6E',
      text_color: '#ffffff',
      is_active: !loading,
      is_visible: true,
    });
    if (loading) button.showProgress(false);
    else button.hideProgress();
    button.onClick(handle);
    return () => {
      button.offClick(handle);
      button.hideProgress();
      button.hide();
    };
  }, [enabled, visible, text, loading]);

  return enabled;
}

/** Telegram rang sxemasi ('light' | 'dark'); brauzerda doim 'light' (brend ranglari). */
export function useColorScheme(): 'light' | 'dark' {
  const [scheme, setScheme] = useState<'light' | 'dark'>(() =>
    inTelegram && webApp?.colorScheme === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    if (!inTelegram || !webApp) return;
    const app = webApp;
    const onTheme = () => {
      setScheme(app.colorScheme === 'dark' ? 'dark' : 'light');
      applyTelegramColors();
    };
    app.onEvent('themeChanged', onTheme);
    return () => app.offEvent('themeChanged', onTheme);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.scheme = scheme;
    document.documentElement.style.colorScheme = scheme;
  }, [scheme]);

  return scheme;
}
