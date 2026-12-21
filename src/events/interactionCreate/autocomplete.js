module.exports = async (interaction, client, handler) => {
    if (!interaction.isAutocomplete()) {
        return;
    }

    try {
        const command = handler.commands.find(
            (cmd) => cmd.data.name === interaction.commandName
        );

        if (command && typeof command.autocomplete === 'function') {
            await command.autocomplete({ interaction, client, handler });
        }
    } catch (error) {
        console.error(`Error handling autocomplete for /${interaction.commandName}:`, error);
        await interaction.respond([]).catch(() => {});
    }
};
