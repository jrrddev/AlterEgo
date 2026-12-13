import type { CSSProperties } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Persona, PersonaId } from '@/lib/personas';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PersonaSigilProps {
  personaId: PersonaId;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function PersonaSigil({
  personaId,
  size = 20,
  className,
  style,
}: PersonaSigilProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('shrink-0', className)}
      style={style}
    >
      {personaId === 'sarcastic_mentor' && (
        <>
          <path d="M4 8.2H9.5" />
          <path d="M14.5 7.8C16.2 5.4 18.8 5.4 20.5 7.4" />
          <path d="M2.5 11.5H10" />
          <path d="M14 11.5H21.5" />
          <path d="M3.5 11.5V14C3.5 15.8 4.9 17 6.75 17C8.6 17 10 15.8 10 14V11.5" />
          <path d="M14 11.5V14C14 15.8 15.4 17 17.25 17C19.1 17 20.5 15.8 20.5 14V11.5" />
          <path d="M10 12.2C11.2 11.3 12.8 11.3 14 12.2" />
        </>
      )}

      {personaId === 'hype_coach' && (
        <>
          <path d="M12 2.5L14 4.75L12 7L10 4.75Z" />
          <path d="M7.5 13L12 8.5L16.5 13" />
          <path d="M5.5 17.5L12 11.5L18.5 17.5" />
          <path d="M4.5 20.5H19.5" />
        </>
      )}

      {personaId === 'zen_master' && (
        <>
          <path d="M15.6 4.3A8.5 8.5 0 1 0 19.7 8.4" />
          <circle cx="12" cy="12" r="4.6" strokeOpacity="0.55" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        </>
      )}

      {personaId === 'noir_detective' && (
        <>
          <path d="M7 11.2L8.2 5.2C8.5 4.4 9.5 4.2 10.5 4.8L12 5.8L13.5 4.8C14.5 4.2 15.5 4.4 15.8 5.2L17 11.2" />
          <path d="M7.4 9.4H16.6" />
          <path d="M2.5 11.5Q12 13.2 21.5 11.2" />
          <path d="M5 16H19" strokeOpacity="0.5" />
          <path d="M7 19.2H17" strokeOpacity="0.5" />
        </>
      )}

      {personaId === 'paranoid_conspiracist' && (
        <>
          <path d="M12 2.5V4.2" strokeOpacity="0.55" />
          <path d="M7.5 4L8.7 5.3" strokeOpacity="0.55" />
          <path d="M16.5 4L15.3 5.3" strokeOpacity="0.55" />
          <path d="M12 6L20.5 20H3.5Z" />
          <path d="M7.5 15.2C9 13.2 15 13.2 16.5 15.2C15 17.2 9 17.2 7.5 15.2Z" />
          <circle cx="12" cy="15.2" r="1.1" fill="currentColor" stroke="none" />
        </>
      )}

      {personaId === 'sassy_teen' && (
        <>
          <path d="M13.5 5H6C4.6 5 3.5 6.1 3.5 7.5V14.5C3.5 15.9 4.6 17 6 17V20.5L9.8 17H17C18.4 17 19.5 15.9 19.5 14.5V11.5" />
          <circle cx="8.2" cy="11" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="11.5" cy="11" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="11" r="0.9" fill="currentColor" stroke="none" />
          <path d="M18.2 2.8L19 5L21.2 5.8L19 6.6L18.2 8.8L17.4 6.6L15.2 5.8L17.4 5Z" />
        </>
      )}

      {personaId === 'victorian_aristocrat' && (
        <>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="M8 8.2A3.5 3.5 0 0 1 11.5 7" strokeOpacity="0.5" />
          <path d="M16.5 10.5H18.2" />
          <path d="M18.2 10.5C19.8 12.5 19.5 17 15.5 19.2C13.5 20.3 11 20.2 9.5 19.5" />
          <circle cx="9.2" cy="19.3" r="1" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
type AvatarShape = 'circle' | 'rounded';
type AvatarVariant = 'tinted' | 'surface' | 'subtle';

const SIZE_CONFIG: Record<AvatarSize, { box: string; icon: number }> = {
  xs: { box: 'w-7 h-7', icon: 14 },
  sm: { box: 'w-8 h-8', icon: 16 },
  md: { box: 'w-10 h-10', icon: 20 },
  lg: { box: 'w-11 h-11', icon: 22 },
  xl: { box: 'w-16 h-16', icon: 32 },
};

interface PersonaAvatarProps {
  persona: Persona;
  size?: AvatarSize;
  shape?: AvatarShape;
  variant?: AvatarVariant;
  className?: string;
}

export function PersonaAvatar({
  persona,
  size = 'md',
  shape = 'circle',
  variant = 'tinted',
  className,
}: PersonaAvatarProps) {
  const { box, icon } = SIZE_CONFIG[size];
  const radiusClass =
    shape === 'circle'
      ? 'rounded-full'
      : size === 'xl'
        ? 'rounded-2xl'
        : 'rounded-xl';

  const variantStyle: CSSProperties =
    variant === 'tinted'
      ? {
          backgroundColor: `${persona.primaryColor}1f`,
          borderColor: `${persona.primaryColor}55`,
          color: '#fafafa',
          boxShadow: `0 0 18px ${persona.primaryColor}2b`,
        }
      : variant === 'surface'
        ? {
            backgroundColor: 'rgba(24, 24, 27, 0.92)',
            borderColor: `${persona.primaryColor}55`,
            color: '#f4f4f5',
            boxShadow: `0 0 16px ${persona.primaryColor}30`,
          }
        : {
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
            color: 'rgba(255, 255, 255, 0.72)',
          };

  return (
    <div
      className={cn(
        'flex items-center justify-center shrink-0 border transition-all duration-300',
        box,
        radiusClass,
        className
      )}
      style={variantStyle}
    >
      <PersonaSigil personaId={persona.id} size={icon} />
    </div>
  );
}
