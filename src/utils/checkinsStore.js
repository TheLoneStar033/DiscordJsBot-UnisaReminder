const fs = require('fs');
const path = require('path');
const { getTodayInRome } = require('./examsStore');

const CHECKINS_FILE_PATH = path.resolve(__dirname, '..', '..', 'checkins.json');
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const DEFAULT_DATA = {
    streak: 0,
    lastCheckinDate: null,
    logs: [],
};

/**
 * Returns YYYY-MM-DD for the day before todayStr.
 * @param {string} todayStr
 * @returns {string}
 */
function getYesterdayDate(todayStr) {
    const [year, month, day] = todayStr.split('-').map(Number);
    const yesterdayUtc = new Date(Date.UTC(year, month - 1, day) - MS_PER_DAY);
    return yesterdayUtc.toISOString().slice(0, 10);
}

/**
 * Ensures checkins.json exists, creating it with default structure if missing.
 */
function ensureFileExists() {
    if (!fs.existsSync(CHECKINS_FILE_PATH)) {
        fs.writeFileSync(CHECKINS_FILE_PATH, `${JSON.stringify(DEFAULT_DATA, null, 2)}\n`, 'utf8');
    }
}

/**
 * Safely reads checkins.json.
 * @returns {{ streak: number, lastCheckinDate: string | null, logs: Array<{ date: string, note: string }> }}
 */
function readCheckins() {
    try {
        ensureFileExists();
        const raw = fs.readFileSync(CHECKINS_FILE_PATH, 'utf8').trim();
        if (!raw) {
            return { ...DEFAULT_DATA, logs: [] };
        }

        const parsed = JSON.parse(raw);
        return {
            streak: Number.isFinite(parsed.streak) ? parsed.streak : 0,
            lastCheckinDate: typeof parsed.lastCheckinDate === 'string' ? parsed.lastCheckinDate : null,
            logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        };
    } catch (error) {
        console.error('[checkinsStore] Failed to read checkins.json:', error);
        return { ...DEFAULT_DATA, logs: [] };
    }
}

/**
 * Safely writes checkins.json atomically.
 * @param {{ streak: number, lastCheckinDate: string | null, logs: Array<{ date: string, note: string }> }} data
 */
function writeCheckins(data) {
    const tempPath = `${CHECKINS_FILE_PATH}.tmp`;
    const serialized = `${JSON.stringify(data, null, 2)}\n`;

    try {
        fs.writeFileSync(tempPath, serialized, 'utf8');
        fs.renameSync(tempPath, CHECKINS_FILE_PATH);
    } catch (error) {
        try {
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
        } catch (_) {
            // Ignore cleanup failure
        }
        console.error('[checkinsStore] Failed to write checkins.json:', error);
        throw error;
    }
}

/**
 * Records a daily study check-in using Europe/Rome date.
 * @param {string} [todayStr]
 * @returns {{ streak: number, lastCheckinDate: string, alreadyCheckedIn: boolean }}
 */
function recordCheckin(todayStr = getTodayInRome()) {
    const data = readCheckins();
    const yesterdayStr = getYesterdayDate(todayStr);

    if (data.lastCheckinDate === todayStr) {
        return {
            streak: data.streak,
            lastCheckinDate: todayStr,
            alreadyCheckedIn: true,
        };
    }

    const nextStreak = data.lastCheckinDate === yesterdayStr ? data.streak + 1 : 1;
    data.streak = nextStreak;
    data.lastCheckinDate = todayStr;

    writeCheckins(data);

    return {
        streak: nextStreak,
        lastCheckinDate: todayStr,
        alreadyCheckedIn: false,
    };
}

/**
 * Appends a quick study log entry { date, note }.
 * @param {string} note
 * @param {string} [todayStr]
 * @returns {{ date: string, note: string }}
 */
function addStudyLog(note, todayStr = getTodayInRome()) {
    const cleanNote = String(note || '').trim();
    if (!cleanNote) {
        throw new Error('Study log note cannot be empty.');
    }

    const data = readCheckins();
    const entry = { date: todayStr, note: cleanNote };
    data.logs.push(entry);
    writeCheckins(data);

    return entry;
}

module.exports = {
    CHECKINS_FILE_PATH,
    readCheckins,
    writeCheckins,
    recordCheckin,
    addStudyLog,
};
