const fs = require('fs');
const path = require('path');

const EXAMS_FILE_PATH = path.resolve(__dirname, '..', '..', 'esami.json');
const TIME_ZONE = 'Europe/Rome';
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns today's date string in YYYY-MM-DD format for Europe/Rome.
 * @returns {string}
 */
function getTodayInRome() {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const year = parts.find((p) => p.type === 'year').value;
    const month = parts.find((p) => p.type === 'month').value;
    const day = parts.find((p) => p.type === 'day').value;

    return `${year}-${month}-${day}`;
}

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 * @param {string} dateStr
 * @returns {boolean}
 */
function isValidDateString(dateStr) {
    if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
        return false;
    }

    const [year, month, day] = dateStr.split('-').map(Number);
    const utcDate = new Date(Date.UTC(year, month - 1, day));

    return (
        utcDate.getUTCFullYear() === year &&
        utcDate.getUTCMonth() === month - 1 &&
        utcDate.getUTCDate() === day
    );
}

/**
 * Converts a YYYY-MM-DD string into a UTC midnight timestamp.
 * @param {string} dateStr
 * @returns {number}
 */
function toUtcMidnight(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
}

/**
 * Calculates days remaining until dateStr relative to today in Europe/Rome.
 * Positive = upcoming, 0 = today, negative = past.
 * @param {string} dateStr
 * @param {string} [todayStr]
 * @returns {number}
 */
function getDaysRemaining(dateStr, todayStr = getTodayInRome()) {
    return Math.round((toUtcMidnight(dateStr) - toUtcMidnight(todayStr)) / MS_PER_DAY);
}

/**
 * Formats a days-remaining integer into a short, mobile-friendly label.
 * @param {number} days
 * @returns {string}
 */
function formatDaysRemaining(days) {
    if (days === 0) return 'TODAY';
    if (days === 1) return 'Tomorrow (1 day)';
    if (days > 1) return `In ${days} days`;
    if (days === -1) return '1 day ago';
    return `${Math.abs(days)} days ago`;
}

/**
 * Generates a readable slug ID from an exam name.
 * @param {string} name
 * @param {Array<object>} existingExams
 * @returns {string}
 */
function generateId(name, existingExams) {
    const base = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'exam';

    const existingIds = new Set(existingExams.map((e) => e.id));
    if (!existingIds.has(base)) {
        return base;
    }

    let counter = 2;
    while (existingIds.has(`${base}-${counter}`)) {
        counter += 1;
    }
    return `${base}-${counter}`;
}

/**
 * Ensures esami.json exists, creating it with an empty array if missing.
 */
function ensureFileExists() {
    if (!fs.existsSync(EXAMS_FILE_PATH)) {
        fs.writeFileSync(EXAMS_FILE_PATH, '[]\n', 'utf8');
    }
}

/**
 * Sorts exams by ascending date, then alphabetically by name.
 * @param {Array<object>} exams
 * @returns {Array<object>}
 */
function sortExamsByDate(exams) {
    return [...exams].sort((a, b) => {
        const dateCompare = String(a.date || '').localeCompare(String(b.date || ''));
        if (dateCompare !== 0) return dateCompare;
        return String(a.name || '').localeCompare(String(b.name || ''));
    });
}

/**
 * Safely reads all exams from esami.json, sorted by ascending date.
 * @returns {Array<object>}
 */
function readExams() {
    try {
        ensureFileExists();
        const raw = fs.readFileSync(EXAMS_FILE_PATH, 'utf8').trim();
        if (!raw) {
            return [];
        }

        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            console.error('[examsStore] esami.json does not contain a JSON array.');
            return [];
        }

        return sortExamsByDate(parsed);
    } catch (error) {
        console.error('[examsStore] Failed to read esami.json:', error);
        throw error;
    }
}

/**
 * Safely writes exams to esami.json, sorted by ascending date.
 * Uses a temporary file rename to avoid partial writes.
 * @param {Array<object>} exams
 * @returns {Array<object>}
 */
function writeExams(exams) {
    const sorted = sortExamsByDate(exams);
    const tempPath = `${EXAMS_FILE_PATH}.tmp`;
    const serialized = `${JSON.stringify(sorted, null, 2)}\n`;

    try {
        fs.writeFileSync(tempPath, serialized, 'utf8');
        fs.renameSync(tempPath, EXAMS_FILE_PATH);
        return sorted;
    } catch (error) {
        try {
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
        } catch (_) {
            // Ignore cleanup failure
        }
        console.error('[examsStore] Failed to write esami.json:', error);
        throw error;
    }
}

/**
 * Adds a new exam or updates an existing exam matching by name (case-insensitive).
 * @param {{ name: string, date: string, note?: string | null }} input
 * @returns {{ exam: object, updated: boolean }}
 */
function upsertExam({ name, date, note }) {
    const cleanName = name.trim();
    if (!cleanName) {
        throw new Error('Exam name cannot be empty.');
    }
    if (!isValidDateString(date)) {
        throw new Error('Invalid date format. Please use YYYY-MM-DD.');
    }

    const exams = readExams();
    const index = exams.findIndex((e) => e.name.toLowerCase() === cleanName.toLowerCase());

    if (index !== -1) {
        const existing = exams[index];
        const updatedExam = {
            ...existing,
            name: cleanName,
            date,
        };

        if (note !== undefined && note !== null) {
            const cleanNote = note.trim();
            if (cleanNote) {
                updatedExam.note = cleanNote;
            } else {
                delete updatedExam.note;
            }
        }

        exams[index] = updatedExam;
        writeExams(exams);
        return { exam: updatedExam, updated: true };
    }

    const newExam = {
        id: generateId(cleanName, exams),
        name: cleanName,
        date,
        completed: false,
    };

    if (typeof note === 'string' && note.trim()) {
        newExam.note = note.trim();
    }

    exams.push(newExam);
    writeExams(exams);
    return { exam: newExam, updated: false };
}

/**
 * Marks an exam as completed by name (case-insensitive).
 * @param {string} name
 * @returns {object | null}
 */
function markExamCompleted(name) {
    const cleanName = name.trim().toLowerCase();
    const exams = readExams();
    const index = exams.findIndex((e) => e.name.toLowerCase() === cleanName);

    if (index === -1) {
        return null;
    }

    exams[index] = {
        ...exams[index],
        completed: true,
    };

    writeExams(exams);
    return exams[index];
}

/**
 * Removes an exam from esami.json by name (case-insensitive).
 * @param {string} name
 * @returns {object | null}
 */
function removeExam(name) {
    const cleanName = name.trim().toLowerCase();
    const exams = readExams();
    const index = exams.findIndex((e) => e.name.toLowerCase() === cleanName);

    if (index === -1) {
        return null;
    }

    const [removed] = exams.splice(index, 1);
    writeExams(exams);
    return removed;
}

module.exports = {
    EXAMS_FILE_PATH,
    TIME_ZONE,
    getTodayInRome,
    isValidDateString,
    getDaysRemaining,
    formatDaysRemaining,
    readExams,
    writeExams,
    upsertExam,
    markExamCompleted,
    removeExam,
};
