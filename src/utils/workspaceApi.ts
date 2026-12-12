import { VivaScorecard, VivaTurn } from '../types';

export interface CalendarScheduleResult {
  htmlLink: string;
  eventId: string;
  summary: string;
  startIso: string;
  endIso: string;
}

export interface GoogleDocsExportResult {
  documentId: string;
  docUrl: string;
  title: string;
}

function getTomorrowRevisionWindow(): { start: Date; end: Date; timeZone: string } {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);

  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return { start, end, timeZone };
}

function formatIcsDateUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildRevisionEventDetails(params: {
  courseName: string;
  courseCode: string;
  materialName: string;
  scorecard: VivaScorecard;
}) {
  const { courseName, courseCode, materialName, scorecard } = params;
  const topBlindspot =
    scorecard.conceptBlindspots[0]?.concept || 'Deep Mastery & Edge Cases';
  const summary = `StudyQuest Revision: ${courseName} - ${topBlindspot}`;

  const blindspotsList =
    scorecard.conceptBlindspots.length > 0
      ? scorecard.conceptBlindspots
          .map((b, idx) => `${idx + 1}. ${b.concept} [${b.citation}]\n   ${b.explanation}`)
          .join('\n')
      : 'No critical blindspots flagged — focus on advanced edge-case mastery.';

  const resourcesList =
    scorecard.groundedResources && scorecard.groundedResources.length > 0
      ? '\n\nRecommended Study Resources:\n' +
        scorecard.groundedResources
          .slice(0, 4)
          .map((r) => `- ${r.title}: ${r.uri}`)
          .join('\n')
      : '';

  const description = [
    `Course: ${courseCode ? `${courseCode} - ` : ''}${courseName}`,
    `Defended Material: ${materialName}`,
    `Oral Viva Comprehension Score: ${scorecard.trueComprehensionScore}% (${scorecard.verdict})`,
    `Verification ID: ${scorecard.verificationId}`,
    '',
    'Focus Blindspots to Revise:',
    blindspotsList,
    resourcesList,
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .trim();

  return { summary, description, topBlindspot };
}

export async function scheduleRevisionInGoogleCalendar(params: {
  accessToken: string;
  courseName: string;
  courseCode: string;
  materialName: string;
  scorecard: VivaScorecard;
}): Promise<CalendarScheduleResult> {
  const { start, end, timeZone } = getTomorrowRevisionWindow();
  const { summary, description } = buildRevisionEventDetails(params);

  const response = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary,
        description,
        start: {
          dateTime: start.toISOString(),
          timeZone,
        },
        end: {
          dateTime: end.toISOString(),
          timeZone,
        },
        reminders: {
          useDefault: true,
        },
      }),
    }
  );

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    const err = new Error(
      `Google Calendar API returned ${response.status}: ${errBody || response.statusText}`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  const data = (await response.json()) as {
    id?: string;
    htmlLink?: string;
    summary?: string;
  };

  const safeHtmlLink =
    data.htmlLink && /^https:\/\/(www\.)?calendar\.google\.com\//i.test(data.htmlLink)
      ? data.htmlLink
      : 'https://calendar.google.com/calendar/r';

  return {
    htmlLink: safeHtmlLink,
    eventId: data.id || '',
    summary: data.summary || summary,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function buildFallbackCalendarAssets(params: {
  courseName: string;
  courseCode: string;
  materialName: string;
  scorecard: VivaScorecard;
}) {
  const { start, end } = getTomorrowRevisionWindow();
  const { summary, description } = buildRevisionEventDetails(params);

  const startUtc = formatIcsDateUtc(start);
  const endUtc = formatIcsDateUtc(end);
  const stampUtc = formatIcsDateUtc(new Date());

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyQuest//Oral Viva Revision//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${params.scorecard.verificationId}@studyquest.app`,
    `DTSTAMP:${stampUtc}`,
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const templateParams = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    details: description,
    dates: `${startUtc}/${endUtc}`,
  });

  const googleCalendarTemplateUrl = `https://calendar.google.com/calendar/render?${templateParams.toString()}`;

  return {
    summary,
    startIso: start.toISOString(),
    icsContent,
    googleCalendarTemplateUrl,
  };
}

export function downloadIcsFile(icsContent: string, filename: string): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildPlainTextScorecardDocument(params: {
  courseName: string;
  courseCode: string;
  materialName: string;
  scorecard: VivaScorecard;
  transcript: VivaTurn[];
}): string {
  const { courseName, courseCode, materialName, scorecard, transcript } = params;
  const blindspots =
    scorecard.conceptBlindspots.length > 0
      ? scorecard.conceptBlindspots
          .map((b, i) => `${i + 1}. ${b.concept} [${b.citation}]\n   ${b.explanation}`)
          .join('\n\n')
      : 'None detected — perfect conceptual defense.';

  const strengths =
    scorecard.strengths.length > 0
      ? scorecard.strengths.map((s) => `• ${s}`).join('\n')
      : '• Engaged with examiner questions.';

  const turns =
    transcript.length > 0
      ? transcript
          .map(
            (t) =>
              `Q${t.questionNumber}: ${t.question}\nAnswer: ${t.answer}\nEvaluation: ${
                t.bluffDetected ? 'Bluff Alert' : `Verified (${t.depthScore}%)`
              } — ${t.bluffReason}`
          )
          .join('\n\n')
      : 'No turn transcript available.';

  const resources =
    scorecard.groundedResources && scorecard.groundedResources.length > 0
      ? scorecard.groundedResources
          .map((r, i) => `${i + 1}. ${r.title} (${r.domain})\n   ${r.uri}`)
          .join('\n')
      : 'No external links attached.';

  return [
    'STUDYQUEST FORENSIC COMPETENCY SCORECARD',
    '======================================',
    `Verification ID: ${scorecard.verificationId}`,
    `Course: ${courseCode ? `${courseCode} — ` : ''}${courseName}`,
    `Material Defended: ${materialName}`,
    `Issued: ${new Date(scorecard.generatedAt).toLocaleString()}`,
    `Verdict: ${scorecard.verdict}`,
    '',
    'COMPREHENSION BREAKDOWN',
    `• True Comprehension Score: ${scorecard.trueComprehensionScore}% (${
      scorecard.passedMastery ? 'Passed 70%+ Mastery Bar' : 'Below 70% Mastery Bar'
    })`,
    `• Deep Understanding: ${scorecard.deepUnderstandingPct}%`,
    `• Surface Memorization: ${scorecard.surfaceMemorizationPct}%`,
    '',
    `Executive Summary:\n${scorecard.summary}`,
    '',
    'IDENTIFIED CONCEPT BLINDSPOTS',
    blindspots,
    '',
    'DEMONSTRATED STRENGTHS',
    strengths,
    '',
    '4-QUESTION ORAL DEFENSE AUDIT',
    turns,
    '',
    'VERIFIED STUDY RESOURCES',
    resources,
  ].join('\n');
}

export async function exportScorecardToGoogleDocs(params: {
  accessToken: string;
  courseName: string;
  courseCode: string;
  materialName: string;
  scorecard: VivaScorecard;
  transcript: VivaTurn[];
}): Promise<GoogleDocsExportResult> {
  const { accessToken, courseName, courseCode, materialName, scorecard, transcript } = params;
  const docTitle = `StudyQuest Scorecard - ${courseCode || 'COURSE'} (${scorecard.verificationId})`;

  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: docTitle }),
  });

  if (!createRes.ok) {
    const errBody = await createRes.text().catch(() => '');
    const err = new Error(
      `Google Docs API create returned ${createRes.status}: ${errBody || createRes.statusText}`
    ) as Error & { status?: number };
    err.status = createRes.status;
    throw err;
  }

  const createdDoc = (await createRes.json()) as { documentId?: string };
  const documentId = createdDoc.documentId;
  if (!documentId) {
    throw new Error('Google Docs API did not return a documentId.');
  }

  // Build formatted sections cleanly with exact character offsets starting at index 1
  type ParagraphBlock = { text: string; heading?: 'HEADING_1' | 'HEADING_2'; boldPrefix?: string };
  const blocks: ParagraphBlock[] = [
    { text: 'StudyQuest Forensic Competency Scorecard\n', heading: 'HEADING_1' },
    { text: `Verification ID: ${scorecard.verificationId}\n`, boldPrefix: 'Verification ID:' },
    {
      text: `Course: ${courseCode ? `${courseCode} — ` : ''}${courseName}\n`,
      boldPrefix: 'Course:',
    },
    { text: `Material Defended: ${materialName}\n`, boldPrefix: 'Material Defended:' },
    {
      text: `Issued: ${new Date(scorecard.generatedAt).toLocaleString()}\n`,
      boldPrefix: 'Issued:',
    },
    { text: `Verdict: ${scorecard.verdict}\n\n`, boldPrefix: 'Verdict:' },

    { text: 'Comprehension Breakdown\n', heading: 'HEADING_2' },
    {
      text: `True Comprehension Score: ${scorecard.trueComprehensionScore}% (${
        scorecard.passedMastery ? 'Passed 70%+ Mastery Bar' : 'Below 70% Mastery Bar'
      })\n`,
      boldPrefix: 'True Comprehension Score:',
    },
    {
      text: `Deep Understanding vs. Surface Memorization: ${scorecard.deepUnderstandingPct}% Deep / ${scorecard.surfaceMemorizationPct}% Surface\n`,
      boldPrefix: 'Deep Understanding vs. Surface Memorization:',
    },
    { text: `${scorecard.summary}\n\n` },

    { text: 'Identified Concept Blindspots\n', heading: 'HEADING_2' },
  ];

  if (scorecard.conceptBlindspots.length === 0) {
    blocks.push({ text: 'No critical concept blindspots identified.\n\n' });
  } else {
    scorecard.conceptBlindspots.forEach((b, idx) => {
      blocks.push({
        text: `${idx + 1}. ${b.concept} [${b.citation}]\n${b.explanation}\n\n`,
        boldPrefix: `${idx + 1}. ${b.concept} [${b.citation}]`,
      });
    });
  }

  blocks.push({ text: 'Demonstrated Strengths\n', heading: 'HEADING_2' });
  scorecard.strengths.forEach((s) => {
    blocks.push({ text: `• ${s}\n` });
  });
  blocks.push({ text: '\n' });

  if (transcript.length > 0) {
    blocks.push({ text: '4-Question Oral Defense Audit\n', heading: 'HEADING_2' });
    transcript.forEach((t) => {
      blocks.push({
        text: `Q${t.questionNumber}: ${t.question}\n`,
        boldPrefix: `Q${t.questionNumber}:`,
      });
      blocks.push({ text: `Your Answer: ${t.answer}\n`, boldPrefix: 'Your Answer:' });
      blocks.push({
        text: `Examiner Assessment: ${
          t.bluffDetected ? 'Bluff Alert' : `Depth Verified (${t.depthScore}%)`
        } — ${t.bluffReason}\n\n`,
        boldPrefix: 'Examiner Assessment:',
      });
    });
  }

  if (scorecard.groundedResources && scorecard.groundedResources.length > 0) {
    blocks.push({ text: 'Verified Study Resources\n', heading: 'HEADING_2' });
    scorecard.groundedResources.forEach((r, idx) => {
      blocks.push({ text: `${idx + 1}. ${r.title} (${r.domain}) — ${r.uri}\n` });
    });
  }

  const fullText = blocks.map((b) => b.text).join('');
  const requests: Record<string, unknown>[] = [
    {
      insertText: {
        location: { index: 1 },
        text: fullText,
      },
    },
  ];

  let cursor = 1;
  for (const block of blocks) {
    const start = cursor;
    const end = cursor + block.text.length;
    if (block.heading && block.text.trim().length > 0) {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: start, endIndex: end },
          paragraphStyle: { namedStyleType: block.heading },
          fields: 'namedStyleType',
        },
      });
    }
    if (block.boldPrefix && block.text.startsWith(block.boldPrefix)) {
      requests.push({
        updateTextStyle: {
          range: { startIndex: start, endIndex: start + block.boldPrefix.length },
          textStyle: { bold: true },
          fields: 'bold',
        },
      });
    }
    cursor = end;
  }

  const updateRes = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (!updateRes.ok) {
    const errBody = await updateRes.text().catch(() => '');
    const err = new Error(
      `Google Docs API batchUpdate returned ${updateRes.status}: ${errBody || updateRes.statusText}`
    ) as Error & { status?: number };
    err.status = updateRes.status;
    throw err;
  }

  return {
    documentId,
    docUrl: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
    title: docTitle,
  };
}
