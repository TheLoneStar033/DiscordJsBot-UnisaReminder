# UNISA Exam Countdown Bot

Minimal personal Discord bot built with **Node.js**, **Discord.js v14**, **CommandKit**, and **`node-cron`** to track and count down university exams from mobile via slash commands. Data is stored locally in `esami.json` (no database required).

## Slash Commands

| Command | Options | Description |
| :--- | :--- | :--- |
| `/exams` | — | Lists all incomplete exams with days remaining (plus completed exams in a separate section). |
| `/today` | — | Shows the nearest upcoming exam, countdown, and notes. |
| `/add` | `name`, `date` (`YYYY-MM-DD`), `note` (optional) | Adds a new exam or updates an existing one with the same name. |
| `/done` | `name` (autocomplete) | Marks an exam as completed. |
| `/remove` | `name` (autocomplete) | Deletes an exam from `esami.json`. |

## Automatic Reminders

When `REMINDER_CHANNEL_ID` is set, the bot posts a countdown message every day at **10:00** and **17:00** (`Europe/Rome` timezone, cron `0 10,17 * * *`) listing only incomplete upcoming exams. Exams happening today (`🚨`) or in fewer than 7 days (`⚠️`) are highlighted.

If `REMINDER_CHANNEL_ID` is not set or there are no upcoming incomplete exams, the bot logs a warning and keeps running.

## Setup & Running Locally

1. Install dependencies (Node.js 18+ recommended):
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your values:
   ```env
   TOKEN=your_discord_bot_token
   CLIENT_ID=your_discord_client_id
   GUILD_ID=your_discord_server_id
   REMINDER_CHANNEL_ID=your_reminder_channel_id
   ```

3. Start the bot:
   ```bash
   npm start
   ```

## Deploying on a Node.js Host

Upload the project (without `node_modules`), set the same environment variables (`TOKEN`, `CLIENT_ID`, optional `GUILD_ID`, `REMINDER_CHANNEL_ID`) in the host panel, and use `npm start` (`node src/index.js`) as the start command. Ensure the host has persistent disk storage if you want changes to `esami.json` to survive restarts.

> Note: Global slash commands can take a few minutes to appear on Discord mobile after first launch.
