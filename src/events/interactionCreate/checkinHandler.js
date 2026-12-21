const {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    MessageFlags,
} = require('discord.js');
const { recordCheckin, addStudyLog } = require('../../utils/checkinsStore');
const { sendExamReminder } = require('../ready/examReminder');

const SNOOZE_DELAY_MS = 2 * 60 * 60 * 1000;
let snoozeTimeout = null;

async function safeEphemeralReply(interaction, content) {
    try {
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
        } else {
            await interaction.reply({ content, flags: MessageFlags.Ephemeral });
        }
    } catch (error) {
        console.error('[checkinHandler] Failed to send ephemeral reply:', error);
    }
}

module.exports = async (interaction, client) => {
    try {
        if (interaction.isButton()) {
            if (interaction.customId === 'checkin_studied') {
                const { streak } = recordCheckin();
                await safeEphemeralReply(
                    interaction,
                    `Grande! Check-in salvato. Streak attuale: ${streak} giorni 🔥`
                );
                return;
            }

            if (interaction.customId === 'checkin_snooze') {
                if (snoozeTimeout) {
                    clearTimeout(snoozeTimeout);
                }

                snoozeTimeout = setTimeout(() => {
                    snoozeTimeout = null;
                    sendExamReminder(client);
                }, SNOOZE_DELAY_MS);

                if (typeof snoozeTimeout.unref === 'function') {
                    snoozeTimeout.unref();
                }

                await safeEphemeralReply(
                    interaction,
                    '😴 Snooze attivato: ti rimando il promemoria tra 2 ore.'
                );
                return;
            }

            if (interaction.customId === 'checkin_log') {
                const modal = new ModalBuilder()
                    .setCustomId('checkin_log_modal')
                    .setTitle('Log veloce di studio');

                const noteInput = new TextInputBuilder()
                    .setCustomId('log_note')
                    .setLabel('Cosa hai studiato oggi?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true)
                    .setMaxLength(500);

                modal.addComponents(new ActionRowBuilder().addComponents(noteInput));
                await interaction.showModal(modal);
                return;
            }
        }

        if (interaction.isModalSubmit() && interaction.customId === 'checkin_log_modal') {
            const note = interaction.fields.getTextInputValue('log_note').trim();
            if (!note) {
                await safeEphemeralReply(interaction, 'Inserisci una nota valida per salvare il log.');
                return;
            }

            addStudyLog(note);
            const { streak } = recordCheckin();

            await safeEphemeralReply(
                interaction,
                `📝 Log salvato! Streak attuale: ${streak} giorni 🔥`
            );
        }
    } catch (error) {
        console.error('[checkinHandler] Error handling interaction:', error);
        await safeEphemeralReply(
            interaction,
            'Si è verificato un errore durante il salvataggio del check-in.'
        );
    }
};
