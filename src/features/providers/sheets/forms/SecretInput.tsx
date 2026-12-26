import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { IconEye, IconEyeOff } from '@/components/ui/icons';

interface SecretInputProps {
  id: string;
  value: string;
  placeholder: string;
  disabled: boolean;
  /** Tells the reveal buttons of several keys apart. */
  name?: string;
  onChange: (value: string) => void;
}

/** An upstream key: hidden until asked for, and kept away from password managers. */
export function SecretInput({
  id,
  value,
  placeholder,
  disabled,
  name,
  onChange,
}: SecretInputProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const toggleLabel = [
    t(visible ? 'providersPage.form.hideApiKey' : 'providersPage.form.showApiKey'),
    name,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete="new-password"
        data-1p-ignore="true"
        data-lpignore="true"
        data-bwignore="true"
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          disabled={disabled}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <IconEyeOff /> : <IconEye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
