import { Avatar } from '../art/icons';
import { charName } from '../i18n/vi';

/**
 * A player's piece: the character portrait (or initial) with the player's colour ring.
 * Song nhân vật: the second character as a small portrait in the corner.
 */
export function Token({
  character,
  second,
  variant,
  name,
  color,
  size = 22,
  className = '',
}: {
  character: string | null;
  second?: string | null;
  /** Dân độ xe: which vehicle he drives (of either character). */
  variant?: number;
  name: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const token = (
    <span className={`token ${className}`} style={{ width: size, height: size, boxShadow: `0 0 0 2px ${color}` }} title={name}>
      <Avatar character={character} variant={variant} size={size} label={name} />
    </span>
  );
  if (!second) return token;
  const small = Math.round(size * 0.55);
  return (
    <span className="token-pair">
      {token}
      <span className="token token-second" style={{ width: small, height: small, boxShadow: `0 0 0 1.5px ${color}` }}>
        <Avatar character={second} variant={variant} size={small} label={charName(second)} />
      </span>
    </span>
  );
}
