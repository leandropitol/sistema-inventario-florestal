import { useEffect, useState } from 'react';

interface Props {
  valor: string;
  tamanho?: number;
}

/**
 * QR code gerado 100% no navegador (pacote `qrcode`, import dinâmico —
 * só baixa quando a página Apoie é visitada). Nada é enviado a nenhum
 * serviço externo para gerar o código.
 */
export default function QrCode({ valor, tamanho = 148 }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const QRCode = await import('qrcode');
      const url = await QRCode.toDataURL(valor, {
        width: tamanho,
        margin: 1,
        color: { dark: '#12341a', light: '#ffffff' },
      });
      if (!cancelado) setDataUrl(url);
    })();
    return () => {
      cancelado = true;
    };
  }, [valor, tamanho]);

  return (
    <div
      style={{
        width: tamanho,
        height: tamanho,
        background: '#ffffff',
        borderRadius: '0.6rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        border: '1px solid var(--cor-borda)',
      }}
    >
      {dataUrl ? (
        <img src={dataUrl} alt="QR code para copiar o endereço" width={tamanho} height={tamanho} />
      ) : (
        <span className="text-xs" style={{ color: '#8a8a8a' }}>
          Gerando…
        </span>
      )}
    </div>
  );
}
