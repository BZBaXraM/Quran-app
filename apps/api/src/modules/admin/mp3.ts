/** Начинается ли звук MP3 там, где должен: сразу или после тега ID3v2. */
export function isMp3(bytes: Uint8Array): boolean {
  let at = 0;
  if (bytes.length > 10 && String.fromCharCode(...bytes.subarray(0, 3)) === "ID3") {
    // Размер тега записан четырьмя байтами по семь бит.
    const size = bytes.subarray(6, 10).reduce((sum, byte) => sum * 128 + (byte & 0x7f), 0);
    at = 10 + size;
  }
  const [first = 0, second = 0, third = 0] = bytes.subarray(at, at + 3);
  const isSync = first === 0xff && (second & 0xe0) === 0xe0;
  const isLayer3 = (second & 0x06) === 0x02;
  const hasVersion = (second & 0x18) !== 0x08;
  const hasBitrate = (third & 0xf0) !== 0xf0 && (third & 0x0c) !== 0x0c;
  return isSync && isLayer3 && hasVersion && hasBitrate;
}
