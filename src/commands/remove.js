const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { readExams, removeExam } = require('../utils/examsStore');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('remove')
        .setDescription('Delete an exam from the list')
        .addStringOption((option) =>
            option
                .setName('name')
                .setDescription('Name of the exam to delete')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    autocomplete: async ({ interaction }) => {
        try {
            const focusedValue = interaction.options.getFocused().toLowerCase();
            const exams = readExams();

            const choices = exams
                .filter((exam) => exam.name.toLowerCase().includes(focusedValue))
                .slice(0, 25)
                .map((exam) => ({
                    name: `${exam.name} (${exam.date})`.slice(0, 100),
                    value: exam.name.slice(0, 100),
                }));

            await interaction.respond(choices);
        } catch (error) {
            console.error('Error in /remove autocomplete:', error);
            await interaction.respond([]).catch(() => {});
        }
    },

    run: async ({ interaction }) => {
        try {
            const name = interaction.options.getString('name', true).trim();
            const removed = removeExam(name);

            if (!removed) {
                return await interaction.reply({
                    content: `Exam **${name}** was not found. Use \`/exams\` to check the exact name.`,
                    flags: MessageFlags.Ephemeral,
                });
            }

            await interaction.reply({
                content: `🗑️ Removed **${removed.name}** (\`${removed.date}\`) from the exam list.`,
            });
        } catch (error) {
            console.error('Error in /remove:', error);
            const message = {
                content: 'Could not remove the exam. Please try again.',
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
