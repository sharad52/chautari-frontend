import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { qrPath } from './QrCode';

describe('qrPath', () => {
  it('draws every dark module of the QR code, inside a quiet border', () => {
    const uri = 'otpauth://totp/himalayanstoriestrek:owner%40example.test?secret=GEZDGNBVGY3TQOJQ';
    const { modules } = QRCode.create(uri, { errorCorrectionLevel: 'M' });
    const dark = [...modules.data].filter(Boolean).length;
    const { size, d } = qrPath(uri);
    expect(size).toBe(modules.size + 8);
    expect(d.match(/M/g)).toHaveLength(dark);
    // The top-left finder pattern starts at the first module after the border.
    expect(d.startsWith('M4 4h1v1h-1z')).toBe(true);
  });
});
