import React from 'react';
import { Contrast } from 'lucide-react';
import { useTheme } from '../lib/theme';
import { useI18n } from '../lib/i18n';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();

  const label = theme === 'dark' ? t.switchToLight : t.switchToDark;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.05] text-white/55 hover:bg-white/10 hover:text-white transition"
    >
      <Contrast className="h-4 w-4" />
    </button>
  );
};
