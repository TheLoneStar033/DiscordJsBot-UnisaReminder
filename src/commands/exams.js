const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const {
    readExams,
    getDaysRemaining,
    formatDaysRemaining,
    TIME_ZONE,
    getTodayInRome,
} = require('../utils/examsStore');

const MAX_FIELD_LENGTH = 1024;

function getStatusEmoji(days) {
    if (days < 0) return '⌛';
    if (days === 0) return '🚨';
    if (days < 7) return '⚠️';
    return '📅';
}

function formatExamLine(exam, today, isCompleted = false) {
    if (isCompleted) {
        const notePart = exam.note ? `\n  *${exam.note}*` : '';
        return `✅ **${exam.name}** — \`${exam.date}\`${notePart}`;
    }

    const days = getDaysRemaining(exam.date, today);
    const emoji = getStatusEmoji(days);
    const notePart = exam.note ? `\n  *${exam.note}*` : '';
    return `${emoji} **${exam.name}** — \`${exam.date}\` (**${formatDaysRemaining(days)}**)${notePart}`;
}

function chunkLines(lines, maxLength = MAX_FIELD_LENGTH) {
    const chunks = [];
    let current = '';

    for (const line of lines) {
        const safeLine = line.length > maxLength ? `${line.slice(0, maxLength - 3)}...` : line;
        const candidate = current ? `${current}\n${safeLine}` : safeLine;

        if (candidate.length > maxLength) {
            if (current) chunks.push(current);
            current = safeLine;
        } else {
            current = candidate;
        }
    }

    if (current) {
        chunks.push(current);
    }

    return chunks;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('exams')
        .setDescription('Show all upcoming and completed UNISA exams'),

    run: async ({ interaction }) => {
        try {
            const exams = readExams();
            const today = getTodayInRome();

            if (exams.length === 0) {
                return await interaction.reply({
                    content: 'No exams tracked yet. Use `/add` to add your first exam.',
                });
            }

            const incomplete = exams.filter((e) => !e.completed);
            const completed = exams.filter((e) => e.completed);

            const embed = new EmbedBuilder()
                .setTitle('UNISA Exams')
                .setColor(0x2b6cb0)
                .setFooter({ text: `Today (${TIME_ZONE}): ${today}` });

            if (incomplete.length > 0) {
                const lines = incomplete.map((exam) => formatExamLine(exam, today, false));
                const chunks = chunkLines(lines);

                chunks.forEach((value, idx) => {
                    embed.addFields({
                        name: idx === 0 ? `Upcoming (${incomplete.length})` : '\u200b',
                        value,
                    });
                });
            } else {
                embed.setDescription('All tracked exams are completed!');
            }

            if (completed.length > 0) {
                const lines = completed.map((exam) => formatExamLine(exam, today, true));
                const chunks = chunkLines(lines);

                chunks.forEach((value, idx) => {
                    embed.addFields({
                        name: idx === 0 ? `Completed (${completed.length})` : '\u200b',
                        value,
                    });
                });
            }

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Error in /exams:', error);
            const message = {
                content: 'Could not load exams right now. Please check `esami.json` and try again.',
                flags: MessageFlags.Ephemeral,
            };

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(message).catch(() => {});
            } else {
                await interaction.reply(message).catch(() => {});
            }
        }
    },
};
