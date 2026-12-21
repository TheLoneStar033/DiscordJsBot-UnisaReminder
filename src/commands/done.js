const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { readExams, markExamCompleted } = require('../utils/examsStore');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('done')
        .setDescription('Mark an exam as completed')
        .addStringOption((option) =>
            option
                .setName('name')
                .setDescription('Name of the exam to mark as completed')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    autocomplete: async ({ interaction }) => {
        try {
            const focusedValue = interaction.options.getFocused().toLowerCase();
            const incomplete = readExams().filter((exam) => !exam.completed);

            const choices = incomplete
                .filter((exam) => exam.name.toLowerCase().includes(focusedValue))
                .slice(0, 25)
                .map((exam) => ({
                    name: `${exam.name} (${exam.date})`.slice(0, 100),
                    value: exam.name.slice(0, 100),
                }));

            await interaction.respond(choices);
        } catch (error) {
            console.error('Error in /done autocomplete:', error);
            await interaction.respond([]).catch(() => {});
        }
    },

    run: async ({ interaction }) => {
        try {
            const name = interaction.options.getString('name', true).trim();
            const exams = readExams();
            const existing = exams.find((e) => e.name.toLowerCase() === name.toLowerCase());

            if (!existing) {
                return await interaction.reply({
                    content: `Exam **${name}** was not found. Use \`/exams\` to check the exact name.`,
                    flags: MessageFlags.Ephemeral,
                });
            }

            if (existing.completed) {
                return await interaction.reply({
                    content: `✅ **${existing.name}** is already marked as completed.`,
                    flags: MessageFlags.Ephemeral,
                });
            }

            const updated = markExamCompleted(existing.name);
            await interaction.reply({
                content: `✅ Marked **${updated.name}** (\`${updated.date}\`) as completed!`,
            });
        } catch (error) {
            console.error('Error in /done:', error);
            const message = {
                content: 'Could not mark the exam as completed. Please try again.',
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
