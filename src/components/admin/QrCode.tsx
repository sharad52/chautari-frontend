import 'server-only';
import QRCode from 'qrcode';

const QUIET = 4; // the blank border scanners need, in modules

/** The module path of a QR code, drawn here so the secret never leaves our server. */
export function qrPath(value: string): { size: number; d: string } {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
  let d = '';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
    }
  }
  return { size: modules.size + QUIET * 2, d };
}

export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, d } = qrPath(value);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="size-52 rounded-control border border-stone-200 bg-stone-25 text-stone-900"
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}
