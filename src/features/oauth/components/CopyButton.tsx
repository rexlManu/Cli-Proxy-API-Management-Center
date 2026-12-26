import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import { IconCheck, IconCopy } from '@/components/ui/icons';
import { useNotificationStore } from '@/stores';
import { copyToClipboard } from '@/utils/clipboard';

const COPIED_RESET_MS = 1400;

/**
 * 复制按钮：成功时图标就地变成对勾（反馈贴着动作发生，不弹 toast），
 * 失败才走全局通知。屏幕阅读器通过 role=status 听到「已复制」。
 */
export function CopyButton({
  value,
  label,
  showLabel = false,
}: {
  value: string;
  label: string;
  showLabel?: boolean;
}) {
  const { t } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (!ok) {
      showNotification(t('notification.copy_failed'), 'error');
      return;
    }
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
  };

  return (
    <Button
      variant={showLabel ? 'default' : 'ghost'}
      size={showLabel ? 'sm' : 'icon-sm'}
      onClick={() => void handleCopy()}
      aria-label={showLabel ? undefined : label}
      title={showLabel ? undefined : label}
    >
      {copied ? <IconCheck aria-hidden="true" /> : <IconCopy aria-hidden="true" />}
      {showLabel && <span>{label}</span>}
      <span className="sr-only" role="status">
        {copied ? t('auth_login.copied') : ''}
      </span>
    </Button>
  );
}
