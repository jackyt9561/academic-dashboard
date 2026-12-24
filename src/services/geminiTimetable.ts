import type { DayOfWeek, TimetableSlot } from '../types';
import { createId } from '../utils/academicMath';

export const GEMINI_KEY_STORAGE = 'studydesk_gemini_api_key';

export interface ExtractedSlotDraft {
  id: string;
  courseCode: string;
  courseTitle: string;
  sessionType: 'Lecture' | 'Tutorial' | 'Lab' | 'Seminar';
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
  selected: boolean;
}

const VALID_DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function normalizeDay(raw: string): DayOfWeek {
  const cleaned = (raw || '').trim().toLowerCase();
  if (cleaned.startsWith('mon')) return 'Mon';
  if (cleaned.startsWith('tue')) return 'Tue';
  if (cleaned.startsWith('wed')) return 'Wed';
  if (cleaned.startsWith('thu')) return 'Thu';
  if (cleaned.startsWith('fri')) return 'Fri';
  if (cleaned.startsWith('sat')) return 'Sat';
  if (cleaned.startsWith('sun')) return 'Sun';
  return 'Mon';
}

function normalizeTime(raw: string, fallback: string): string {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, '0');
  return `${hh}:${mm}`;
}

function normalizeSessionType(raw: string): 'Lecture' | 'Tutorial' | 'Lab' | 'Seminar' {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('tut')) return 'Tutorial';
  if (lower.includes('lab') || lower.includes('prac')) return 'Lab';
  if (lower.includes('sem') || lower.includes('stu')) return 'Seminar';
  return 'Lecture';
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file preview.'));
    reader.readAsDataURL(file);
  });
}

export async function extractTimetableWithGemini(
  file: File,
  apiKey: string,
): Promise<ExtractedSlotDraft[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Please enter your Gemini API key to analyze timetable photos or PDFs.');
  }

  const [{ GoogleGenAI }, base64Data] = await Promise.all([
    import('@google/genai'),
    fileToBase64(file),
  ]);
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const mimeType = isPdf ? 'application/pdf' : file.type || 'image/png';

  const ai = new GoogleGenAI({ apiKey: trimmedKey });

  const mediaBlock = isPdf
    ? ({
        type: 'document',
        data: base64Data,
        mime_type: 'application/pdf',
      } as const)
    : ({
        type: 'image',
        data: base64Data,
        mime_type: mimeType,
      } as const);

  const prompt = `Extract every weekly class session from this student semester timetable.
Return a JSON object with a "classes" array where each item contains:
- courseCode: short course/subject code (e.g. "COMP 3211")
- courseTitle: full course name or descriptive title
- sessionType: one of "Lecture", "Tutorial", "Lab", "Seminar"
- day: one of "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"
- startTime: 24-hour HH:mm format (e.g. "09:30", "14:00")
- endTime: 24-hour HH:mm format (e.g. "11:20", "15:50")
- room: venue, room number, or building (use "TBA" if not visible)`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    input: [
      mediaBlock,
      {
        type: 'text',
        text: prompt,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          classes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                courseCode: { type: 'string' },
                courseTitle: { type: 'string' },
                sessionType: {
                  type: 'string',
                  enum: ['Lecture', 'Tutorial', 'Lab', 'Seminar'],
                },
                day: {
                  type: 'string',
                  enum: VALID_DAYS,
                },
                startTime: { type: 'string' },
                endTime: { type: 'string' },
                room: { type: 'string' },
              },
              required: ['courseCode', 'day', 'startTime', 'endTime'],
            },
          },
        },
        required: ['classes'],
      },
    },
  });

  const rawText = interaction.output_text || '{}';
  const parsed = JSON.parse(rawText) as {
    classes?: Array<Record<string, string>>;
  };
  const items = Array.isArray(parsed.classes) ? parsed.classes : [];

  return items.map((item) => ({
    id: createId('draft'),
    courseCode: (item.courseCode || 'COURSE').trim(),
    courseTitle: (item.courseTitle || item.courseCode || 'Class Session').trim(),
    sessionType: normalizeSessionType(item.sessionType || 'Lecture'),
    day: normalizeDay(item.day || 'Mon'),
    startTime: normalizeTime(item.startTime, '09:00'),
    endTime: normalizeTime(item.endTime, '10:30'),
    room: (item.room || 'TBA').trim(),
    selected: true,
  }));
}

/**
 * Local fallback parser for pasted university schedule lines, CSV rows, or quick text
 * e.g. "COMP 3211 | Software Engineering | Mon | 09:30-11:20 | CYM 105 | Lecture"
 */
export function parseScheduleTextLocally(text: string): ExtractedSlotDraft[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const drafts: ExtractedSlotDraft[] = [];

  for (const line of lines) {
    const dayMatch = line.match(/\b(Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b/i);
    const timeMatch = line.match(/(\d{1,2}:\d{2})\s*(?:-|–|to)\s*(\d{1,2}:\d{2})/i);
    if (!dayMatch || !timeMatch) continue;

    const codeMatch = line.match(/\b([A-Z]{2,5}\s?\d{3,4}[A-Z]?)\b/);
    const parts = line.split(/[|,;\t]/).map((p) => p.trim()).filter(Boolean);

    const courseCode = codeMatch ? codeMatch[1].toUpperCase() : parts[0] || 'COURSE 101';
    const courseTitle =
      parts.find(
        (p) =>
          p !== courseCode &&
          !p.match(/(\d{1,2}:\d{2})/) &&
          !p.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i) &&
          p.length > 4,
      ) || courseCode;

    const roomPart =
      parts.find(
        (p) =>
          p !== courseCode &&
          p !== courseTitle &&
          !p.match(/(\d{1,2}:\d{2})/) &&
          !p.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Lecture|Tutorial|Lab|Seminar)/i),
      ) || 'TBA';

    drafts.push({
      id: createId('draft'),
      courseCode,
      courseTitle,
      sessionType: normalizeSessionType(line),
      day: normalizeDay(dayMatch[1]),
      startTime: normalizeTime(timeMatch[1], '09:00'),
      endTime: normalizeTime(timeMatch[2], '10:30'),
      room: roomPart,
      selected: true,
    });
  }

  return drafts;
}

export function draftsToTimetableSlots(drafts: ExtractedSlotDraft[]): TimetableSlot[] {
  return drafts
    .filter((d) => d.selected)
    .map((d) => ({
      id: createId('tt'),
      courseCode: d.courseCode,
      courseTitle: d.courseTitle,
      sessionType: d.sessionType,
      day: d.day,
      startTime: d.startTime,
      endTime: d.endTime,
      room: d.room,
    }));
}
