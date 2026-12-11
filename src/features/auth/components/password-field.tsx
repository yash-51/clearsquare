'use client';

import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './password-field.module.css';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & { label: string };

export function PasswordField({ label, ...input }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className={workspace.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <input {...input} id={id} type={visible ? 'text' : 'password'} />
        <button
          type="button"
          className={styles.toggle}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-controls={id}
          aria-pressed={visible}
          disabled={input.disabled}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => setVisible((previous) => !previous)}
        >
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
