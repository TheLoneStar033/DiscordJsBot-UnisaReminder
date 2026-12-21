require('dotenv').config();

const path = require('path');
const { Client, IntentsBitField } = require('discord.js');
const { CommandKit } = require('commandkit');

const token = process.env.TOKEN || process.env.Token;
if (!token) {
    console.error('[startup] Missing TOKEN environment variable. Check your .env file.');
    process.exit(1);
}

const client = new Client({
    intents: [IntentsBitField.Flags.Guilds],
});

new CommandKit({
    client,
    devGuildIds: process.env.GUILD_ID ? [process.env.GUILD_ID] : undefined,
    eventsPath: path.join(__dirname, 'events'),
    commandsPath: path.join(__dirname, 'commands'),
    validationsPath: path.join(__dirname, 'validations'),
    bulkRegister: true,
});

client.login(token).catch((error) => {
    console.error('[startup] Failed to log in to Discord:', error);
    process.exit(1);
});
