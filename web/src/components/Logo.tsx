import { useTheme } from '../lib/theme';

interface Props {
  className?: string;
}

/** Logo do projeto — troca de arquivo conforme o tema (colorida/branca). */
export default function Logo({ className }: Props) {
  const [tema] = useTheme();
  const src = tema === 'escuro' ? '/logo-branco.png' : '/logo-colorido.png';
  return (
    <img
      src={src}
      alt="Inventário Florestal — dados, análises, decisões"
      className={className}
      style={{ objectFit: 'contain' }}
    />
  );
}
