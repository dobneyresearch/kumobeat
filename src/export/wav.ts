// WAV encoding: interleaved PCM, 16 or 24 bit.

export function encodeWav(channels: readonly Float32Array[], sampleRate: number, bits: 16 | 24 = 24): Uint8Array {
  const n = channels[0]?.length ?? 0;
  const count = channels.length;
  const bytes = bits / 8;
  const dataSize = n * count * bytes;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * count * bytes, true);
  view.setUint16(32, count * bytes, true);
  view.setUint16(34, bits, true);
  text(36, 'data');
  view.setUint32(40, dataSize, true);

  const max = 2 ** (bits - 1) - 1;
  let offset = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < count; c++) {
      const v = Math.max(-1, Math.min(1, channels[c]![i]!));
      const q = Math.round(v * max);
      if (bits === 16) {
        view.setInt16(offset, q, true);
      } else {
        view.setUint8(offset, q & 0xff);
        view.setUint8(offset + 1, (q >> 8) & 0xff);
        view.setUint8(offset + 2, (q >> 16) & 0xff);
      }
      offset += bytes;
    }
  }
  return new Uint8Array(buffer);
}
