"use client";

import { QRCodeSVG } from "qrcode.react";

import { cn } from "../../lib";

/**
 * A scannable QR code, drawn black on a white tile in either theme: scanners
 * read dark-on-light far more reliably than the reverse.
 */
export const QrCode = ({
  value,
  size = 176,
  label,
  className,
}: {
  value: string;
  size?: number;
  /** Read out instead of the pattern. */
  label: string;
  className?: string;
}) => (
  <div
    role="img"
    aria-label={label}
    className={cn("inline-block rounded-xs border bg-white p-3", className)}
  >
    <QRCodeSVG
      aria-hidden="true"
      value={value}
      size={size}
      level="M"
      bgColor="#ffffff"
      fgColor="#000000"
    />
  </div>
);
