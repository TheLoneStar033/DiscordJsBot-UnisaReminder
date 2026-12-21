const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { readCheckins } = require('../utils/checkinsStore');

const MAX_LOGS_SHOWN = 10;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('streak')
        .setDescription('Show your study streak and recent study logs'),

    run: async ({ interaction }) => {
        try {
            const { streak, lastCheckinDate, logs } = readCheckins();
            const recentLogs = [...logs].slice(-MAX_LOGS_SHOWN).reverse();

            const embed = new EmbedBuilder()
                .setTitle(`🔥 Study Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`)
                .setColor(streak > 0 ? 0xdd6b20 : 0x718096)
                .addFields({
                    name: 'Last Check-in',
                    value: lastCheckinDate ? `\`${lastCheckinDate}\`` : 'Never',
                    inline: true,
                });

            if (recentLogs.length > 0) {
                const formatted = recentLogs
                    .map((entry) => `• \`${entry.date}\` — ${entry.note}`)
                    .join('\n')
                    .slice(0, 1024);

                embed.addFields({
                    name: `Recent Logs (${recentLogs.length}/${logs.length})`,
                    value: formatted,
                });
            } else {
                embed.addFields({
                    name: 'Recent Logs',
                    value: 'No study logs yet. Use **📝 Log veloce** on a reminder!',
                });
            }

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Error in /streak:', error);
            const message = {
                content: 'Could not load streak and logs right now.',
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
