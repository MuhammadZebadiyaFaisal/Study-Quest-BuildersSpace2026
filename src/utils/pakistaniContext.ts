export interface WhatsAppDigestParams {
  studentName: string;
  level: number;
  title: string;
  todayMinutes: number;
  totalMinutes: number;
  streakDays: number;
  passedViva?: {
    courseCode: string;
    courseName: string;
    score: number;
    verificationId: string;
  } | null;
}

function formatHoursDecimal(minutes: number): string {
  const hrs = minutes / 60;
  if (hrs < 0.1 && minutes > 0) {
    return `${minutes}m`;
  }
  return `${hrs.toFixed(1)}h`;
}

export function buildWhatsAppDigestUrl(params: WhatsAppDigestParams): string {
  const todayStr = formatHoursDecimal(params.todayMinutes);
  const totalStr = formatHoursDecimal(params.totalMinutes);

  const lines: string[] = [
    `*StudyQuest Progress Digest*`,
    `Student: ${params.studentName || 'Scholar'}`,
    `Level: Lv.${params.level} (${params.title}) | Streak: ${params.streakDays}d`,
    `Study Hours: ${todayStr} today (${totalStr} total logged)`,
  ];

  if (params.passedViva) {
    lines.push(
      `Oral Viva Passed: ${params.passedViva.courseCode} - ${params.passedViva.courseName} (${params.passedViva.score}%)`,
      `Verified ID: ${params.passedViva.verificationId}`
    );
  }

  lines.push(
    ``,
    `Consistent effort builds real mastery — Shabash! Mehnat jari rakhein, rozana ki thori si lagan bari kamyabi dilati hai.`
  );

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function compressImageToJpegDataUrl(
  dataUrl: string,
  maxWidth = 800,
  quality = 0.6
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !dataUrl.startsWith('data:image/')) {
      resolve({ dataUrl, mimeType: 'image/jpeg' });
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;
        if (!naturalWidth || !naturalHeight) {
          resolve({ dataUrl, mimeType: 'image/jpeg' });
          return;
        }

        const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
        const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
        const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl, mimeType: 'image/jpeg' });
          return;
        }

        // Fill white canvas before JPEG encode in case source image had transparency
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
      } catch {
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      }
    };
    img.onerror = () => {
      resolve({ dataUrl, mimeType: 'image/jpeg' });
    };
    img.src = dataUrl;
  });
}
