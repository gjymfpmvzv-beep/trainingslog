/** Barcode-Scan über die Kamera. Nutzt die eingebaute BarcodeDetector-API, sonst eine WebAssembly-Variante (ZXing). */

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const;

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (Native) {
    try {
      return new Native({ formats: [...FORMATS] });
    } catch {
      // Fällt auf die WebAssembly-Variante zurück.
    }
  }
  const { BarcodeDetector } = await import('barcode-detector/ponyfill');
  return new BarcodeDetector({ formats: [...FORMATS] }) as unknown as Detector;
}

export class ScanError extends Error {}

/**
 * Startet Kamera und Erkennung. Ruft onCode einmal mit dem ersten gültigen Code auf.
 * Gibt eine Stopp-Funktion zurück.
 */
export async function startScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new ScanError('Dieser Browser erlaubt keinen Kamerazugriff.');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch {
    throw new ScanError('Kein Kamerazugriff. In den iPhone-Einstellungen für Safari die Kamera erlauben.');
  }
  video.srcObject = stream;
  video.setAttribute('playsinline', 'true');
  video.muted = true;
  await video.play().catch(() => undefined);

  let stopped = false;
  const stop = () => {
    stopped = true;
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };

  let detector: Detector;
  try {
    detector = await createDetector();
  } catch {
    stop();
    throw new ScanError('Der Scanner konnte nicht geladen werden. Barcode bitte eintippen.');
  }

  const tick = async () => {
    if (stopped) return;
    try {
      if (video.readyState >= 2) {
        const found = await detector.detect(video);
        const code = found.map((f) => f.rawValue.trim()).find((c) => /^\d{8,14}$/.test(c));
        if (code && !stopped) {
          stop();
          onCode(code);
          return;
        }
      }
    } catch {
      // Einzelner Fehlversuch: einfach weiter scannen.
    }
    setTimeout(tick, 200);
  };
  void tick();
  return stop;
}
