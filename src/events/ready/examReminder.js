const cron = require('node-cron');
const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
} = require('discord.js');
const {
    readExams,
    getDaysRemaining,
    formatDaysRemaining,
    getTodayInRome,
    TIME_ZONE,
} = require('../../utils/examsStore');

const REMINDER_CRONS = ['0 9,12,17,19 * * *', '30 15 * * *'];
const MAX_DESCRIPTION_LENGTH = 4096;

let scheduledTasks = [];

function formatReminderLine(exam, today) {
    const days = getDaysRemaining(exam.date, today);
    const notePart = exam.note ? ` — *${exam.note}*` : '';

    if (days === 0) {
        return `🚨 **${exam.name}** — \`${exam.date}\` (**TODAY!**)${notePart}`;
    }
    if (days < 7) {
        return `⚠️ **${exam.name}** — \`${exam.date}\` (**${formatDaysRemaining(days)}**)${notePart}`;
    }
    return `📅 **${exam.name}** — \`${exam.date}\` (${formatDaysRemaining(days)})${notePart}`;
}

async function sendExamReminder(client) {
    const channelId = process.env.REMINDER_CHANNEL_ID?.trim();
    if (!channelId) {
        console.warn('[examReminder] REMINDER_CHANNEL_ID is not set. Skipping reminder.');
        return;
    }

    try {
        const today = getTodayInRome();
        const examsToNotify = readExams().filter(
            (exam) => !exam.completed && getDaysRemaining(exam.date, today) >= 0
        );

        if (examsToNotify.length === 0) {
            console.warn('[examReminder] No incomplete upcoming exams to notify.');
            return;
        }

        const channel = await client.channels.fetch(channelId);
        if (!channel || !channel.isTextBased()) {
            console.warn(
                `[examReminder] Channel ${channelId} not found or is not text-based.`
            );
            return;
        }

        const hasUrgent = examsToNotify.some(
            (exam) => getDaysRemaining(exam.date, today) < 7
        );
        const hasToday = examsToNotify.some(
            (exam) => getDaysRemaining(exam.date, today) === 0
        );

        let description = examsToNotify
            .map((exam) => formatReminderLine(exam, today))
            .join('\n');

        if (description.length > MAX_DESCRIPTION_LENGTH) {
            description = `${description.slice(0, MAX_DESCRIPTION_LENGTH - 3)}...`;
        }

        const embed = new EmbedBuilder()
            .setTitle('UNISA Exam Countdown')
            .setDescription(description)
            .setColor(hasToday ? 0xe53e3e : hasUrgent ? 0xdd6b20 : 0x2b6cb0)
            .setFooter({ text: `Reminder (${TIME_ZONE}): ${today}` });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('checkin_studied')
                .setLabel('✅ Studiato')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('checkin_snooze')
                .setLabel('😴 Snooze 2h')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('checkin_log')
                .setLabel('📝 Log veloce')
                .setStyle(ButtonStyle.Primary)
        );

        const nextExam = examsToNotify[0];
        const nextDays = getDaysRemaining(nextExam.date, today);
        const summary = `Next: ${nextExam.name} — ${formatDaysRemaining(nextDays)} (${nextExam.date})`;

        const reminderUserId = process.env.REMINDER_USER_ID?.trim();
        const content = reminderUserId ? `<@${reminderUserId}> ${summary}` : summary;
        const allowedMentions = reminderUserId
            ? { users: [reminderUserId] }
            : { parse: [] };

        await channel.send({
            content,
            embeds: [embed],
            components: [row],
            allowedMentions,
        });
    } catch (error) {
        console.error('[examReminder] Failed to send exam reminder:', error);
    }
}

module.exports = (client) => {
    const channelId = process.env.REMINDER_CHANNEL_ID?.trim();
    if (!channelId) {
        console.warn(
            '[examReminder] REMINDER_CHANNEL_ID is not set. Scheduled reminders are disabled.'
        );
        return;
    }

    scheduledTasks.forEach((task) => task.stop());
    scheduledTasks = REMINDER_CRONS.map((expr) =>
        cron.schedule(
            expr,
            () => {
                sendExamReminder(client);
            },
            {
                timezone: TIME_ZONE,
            }
        )
    );

    console.log(
        `[examReminder] Scheduled daily reminders (${REMINDER_CRONS.join(' | ')}, ${TIME_ZONE}) for channel ${channelId}.`
    );
};

module.exports.sendExamReminder = sendExamReminder;
