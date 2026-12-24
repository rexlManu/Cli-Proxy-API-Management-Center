import type { ErrorLogFile } from '@/services/api/logs';
import { formatUnixTimestamp } from '@/utils/format';

/** "when · how big"; unknown parts are left out. */
export const formatLogFileMeta = (file: ErrorLogFile) =>
  [
    file.modified ? formatUnixTimestamp(file.modified) : '',
    file.size ? `${(file.size / 1024).toFixed(1)} KB` : '',
  ]
    .filter(Boolean)
    .join(' · ');
