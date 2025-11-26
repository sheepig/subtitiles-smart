export interface SubtitleItem {
    start: number; // ms
    end: number; // ms
    text: string;
}

const timeToMs = (timeStr: string): number => {
    // Supports 00:00:01,000 (SRT) and 00:00:01.000 (VTT)
    const [time, msStr] = timeStr.split(/[,\.]/);
    const [hours, minutes, seconds] = time.split(':').map(Number);
    const ms = Number(msStr || 0);
    return (hours * 3600 + minutes * 60 + seconds) * 1000 + ms;
};

const msToTime = (ms: number, separator: ',' | '.'): string => {
    const date = new Date(0, 0, 0, 0, 0, 0, ms);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    const millis = date.getMilliseconds().toString().padStart(3, '0');
    return `${hours}:${minutes}:${seconds}${separator}${millis}`;
};

export const parseSubtitles = (content: string): SubtitleItem[] => {
    const items: SubtitleItem[] = [];
    const normalized = content.replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');

    // Regex for SRT/VTT timestamp: 00:00:00[,.]000 --> 00:00:00[,.]000
    const srtVttRegex = /(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/;

    // Regex for ASS Dialogue: Dialogue: 0,0:00:00.00,0:00:00.00,Default,,0,0,0,,Text
    // ASS time is H:MM:SS.cc (centiseconds)
    const assRegex = /^Dialogue: [^,]*,\s*(\d+:\d{2}:\d{2}\.\d{2}),\s*(\d+:\d{2}:\d{2}\.\d{2}),[^,]*,[^,]*,[^,]*,[^,]*,[^,]*,[^,]*,?(.*)/;

    let currentItem: Partial<SubtitleItem> | null = null;
    let buffer: string[] = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        // Check for ASS Dialogue
        const assMatch = line.match(assRegex);
        if (assMatch) {
            // ASS is single line usually
            const startStr = assMatch[1]; // H:MM:SS.cc
            const endStr = assMatch[2];
            const text = assMatch[3];

            // Convert ASS time to standard format for timeToMs (HH:MM:SS.mmm)
            // ASS: 0:00:05.10 -> 00:00:05.100
            const normalizeAssTime = (t: string) => {
                const parts = t.split('.');
                const timeParts = parts[0].split(':');
                const h = timeParts[0].padStart(2, '0');
                const m = timeParts[1];
                const s = timeParts[2];
                const ms = (parts[1] + '0').padEnd(3, '0'); // .10 -> 100ms
                return `${h}:${m}:${s}.${ms}`;
            };

            items.push({
                start: timeToMs(normalizeAssTime(startStr)),
                end: timeToMs(normalizeAssTime(endStr)),
                text: text.replace(/\\N/g, '\n').replace(/\{.*?\}/g, '') // Handle ASS newlines and tags
            });
            continue;
        }

        // Check for SRT/VTT timestamp
        const match = line.match(srtVttRegex);
        if (match) {
            if (currentItem && buffer.length > 0) {
                currentItem.text = buffer.join(' ').trim();
                items.push(currentItem as SubtitleItem);
            }

            currentItem = {
                start: timeToMs(match[1]),
                end: timeToMs(match[2]),
            };
            buffer = [];
        } else if (currentItem && line) {
            if (/^\d+$/.test(line) && buffer.length === 0) {
                // Index line, ignore
            } else {
                buffer.push(line);
            }
        } else if (!line && currentItem && buffer.length > 0) {
            currentItem.text = buffer.join(' ').trim();
            items.push(currentItem as SubtitleItem);
            currentItem = null;
            buffer = [];
        }
    }

    if (currentItem && buffer.length > 0) {
        currentItem.text = buffer.join(' ').trim();
        items.push(currentItem as SubtitleItem);
    }

    return items;
};

export const stringifySubtitles = (items: SubtitleItem[], format: 'srt' | 'vtt' = 'srt', startIndex: number = 1): string => {
    const separator = format === 'srt' ? ',' : '.';
    let output = format === 'vtt' ? 'WEBVTT\n\n' : '';

    items.forEach((item, index) => {
        if (format === 'srt') output += `${startIndex + index}\n`;
        output += `${msToTime(item.start, separator)} --> ${msToTime(item.end, separator)}\n`;
        output += `${item.text}\n\n`;
    });

    return output;
};

export const detectStartIndex = (content: string): number => {
    const normalized = content.replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (/^\d+$/.test(line)) {
            return parseInt(line, 10);
        }
    }
    return 1;
};

/**
 * Default built-in cleaning patterns
 * Users can remove or customize these in Settings
 */
export const DEFAULT_CLEAN_PATTERNS = [
    '<[^>]*>',           // HTML tags
    '\\{\\\\[^}]*\\}',   // ASS style tags
    '♪',                 // Music notes
    '\\[.*?\\]',         // Square brackets content
    '\\(.*?\\)',         // Half-width parentheses (sound effects)
    '（.*?）',           // Full-width parentheses (Japanese subtitles)
];

/**
 * Patterns to apply BEFORE sending to LLM (Pre-merge)
 * Goal: Reduce tokens and noise, but keep potential speaker info for context
 */
export const DEFAULT_PRE_LLM_PATTERNS = [
    '<[^>]*>',           // HTML tags
    '\\{\\\\[^}]*\\}',   // ASS style tags
    '♪',                 // Music notes
    '\\d{1,2}:\\d{2}:\\d{2}', // Timestamps in text
];

/**
 * Patterns to apply AFTER LLM processing (Post-merge)
 * Goal: Final cleanup, removing speaker labels if desired
 */
export const DEFAULT_POST_LLM_PATTERNS = [
    '^[A-Z][a-z]+:\\s*', // Speaker names like "John: "
    '^-\\s*',            // Leading dashes
];

export const cleanSubtitleText = (text: string, patterns: string[] = []): string => {
    let cleaned = text;

    // Apply all patterns (both default and custom)
    for (const pattern of patterns) {
        try {
            const regex = new RegExp(pattern, 'g');
            cleaned = cleaned.replace(regex, '');
        } catch (err) {
            console.warn(`Invalid pattern: ${pattern}`, err);
        }
    }

    // Clean up extra whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim();

    return cleaned;
};
