interface AlterEgoLogoProps {
  size?: number;
  className?: string;
  ariaLabel?: string;
}

export function AlterEgoLogo({
  size = 36,
  className,
  ariaLabel = 'AlterEgo Logo',
}: AlterEgoLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      className={className}
    >
      <path d="M30 17A20 20 0 0 0 30 57Z" fill="#FAFAFA" />
      <path d="M34 7A20 20 0 0 1 34 47V37A10 10 0 0 0 34 17Z" fill="#FAFAFA" />
    </svg>
  );
}
