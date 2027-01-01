import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QRCodeCardProps {
  value: string;
  size?: number;
}

export const QRCodeCard: React.FC<QRCodeCardProps> = ({ value, size = 168 }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0B0C0E',
        light: '#F4F6F2',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className="inline-flex items-center justify-center rounded-2xl bg-[#F4F6F2] p-2.5">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt="Room invite QR code"
          width={size}
          height={size}
          className="rounded-lg block"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center rounded-lg bg-[#E2E8F0] text-xs font-medium text-[#0B0C0E]"
        >
          Generating QR
        </div>
      )}
    </div>
  );
};
