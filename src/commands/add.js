const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const {
    isValidDateString,
    upsertExam,
    getDaysRemaining,
    formatDaysRemaining,
} = require('../utils/examsStore');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('add')
        .setDescription('Add a new exam or update an existing one by name')
        .addStringOption((option) =>
            option
                .setName('name')
                .setDescription('Exam name (e.g. Analisi Matematica I)')
                .setRequired(true)
        )
        .addStringOption((option) =>
            option
                .setName('date')
                .setDescription('Exam date in YYYY-MM-DD format (e.g. 2027-01-20)')
                .setRequired(true)
        )
        .addStringOption((option) =>
            option
                .setName('note')
                .setDescription('Optional notes (room, building, materials, etc.)')
                .setRequired(false)
        ),

    run: async ({ interaction }) => {
        try {
            const name = interaction.options.getString('name', true).trim();
            const date = interaction.options.getString('date', true).trim();
            const note = interaction.options.getString('note');

            if (!name) {
                return await interaction.reply({
                    content: 'Exam name cannot be empty.',
                    flags: MessageFlags.Ephemeral,
                });
            }

            if (!isValidDateString(date)) {
                return await interaction.reply({
                    content: `Invalid date \`${date}\`. Please use a valid calendar date in \`YYYY-MM-DD\` format (e.g. \`2027-01-20\`).`,
                    flags: MessageFlags.Ephemeral,
                });
            }

            const { exam, updated } = upsertExam({
                name,
                date,
                note: note === null ? undefined : note,
            });

            const days = getDaysRemaining(exam.date);

            const embed = new EmbedBuilder()
                .setTitle(updated ? `Updated Exam: ${exam.name}` : `Added Exam: ${exam.name}`)
                .setColor(updated ? 0xdd6b20 : 0x38a169)
                .addFields(
                    { name: 'Date', value: `\`${exam.date}\``, inline: true },
                    { name: 'Countdown', value: formatDaysRemaining(days), inline: true }
                );

            if (exam.note) {
                embed.addFields({ name: 'Notes', value: exam.note });
            }

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Error in /add:', error);
            const message = {
                content: 'Could not save the exam. Please verify the inputs and try again.',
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
