const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const {
    readExams,
    getDaysRemaining,
    formatDaysRemaining,
    TIME_ZONE,
    getTodayInRome,
} = require('../utils/examsStore');

function getEmbedColor(days) {
    if (days === 0) return 0xe53e3e; // Red
    if (days < 7) return 0xdd6b20;   // Orange
    return 0x38a169;                 // Green
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('today')
        .setDescription('Show the nearest upcoming exam and days remaining'),

    run: async ({ interaction }) => {
        try {
            const exams = readExams();
            const today = getTodayInRome();

            const incomplete = exams.filter((e) => !e.completed);
            const upcoming = incomplete.filter((e) => getDaysRemaining(e.date, today) >= 0);

            if (upcoming.length === 0) {
                const overdueCount = incomplete.length;
                const extra = overdueCount > 0
                    ? ` You still have ${overdueCount} past exam(s) not marked as done — check \`/exams\`.`
                    : '';

                return await interaction.reply({
                    content: `No upcoming exams found.${extra}`,
                });
            }

            const nextExam = upcoming[0];
            const days = getDaysRemaining(nextExam.date, today);
            const prefix = days === 0 ? '🚨' : days < 7 ? '⚠️' : '📅';

            const embed = new EmbedBuilder()
                .setTitle(`${prefix} Next Exam: ${nextExam.name}`)
                .setColor(getEmbedColor(days))
                .addFields(
                    { name: 'Date', value: `\`${nextExam.date}\``, inline: true },
                    { name: 'Countdown', value: `**${formatDaysRemaining(days)}**`, inline: true }
                )
                .setFooter({ text: `Today (${TIME_ZONE}): ${today}` });

            if (nextExam.note) {
                embed.addFields({ name: 'Notes', value: nextExam.note });
            }

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Error in /today:', error);
            const message = {
                content: 'Could not retrieve the next exam right now.',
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
