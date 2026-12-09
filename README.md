# My Christmas Tree — Telegram Mini App

A starter Telegram Mini App where each Telegram user has a personal tree, friends can add decorations, and visitors can leave wishes.

## Included
- Personal tree links (`/?tree=TELEGRAM_USER_ID`)
- 8 decoration types
- Decoration placement by tapping the tree
- Signed Telegram `initData` validation on the server
- Wishes with optional anonymous sender
- SQLite persistence

## Run locally
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`.
3. Add the bot token from BotFather to `BOT_TOKEN`.
4. Run `npm install`.
5. Run `npm start`.
6. Open `http://localhost:3000` to check the server health endpoint; the Mini App itself must be opened inside Telegram with valid Telegram init data.

## Connect Telegram
1. In Telegram, open **@BotFather** and create a bot with `/newbot`.
2. Keep the bot token private. Never send it in a public chat or commit it to Git.
3. Deploy this project to a host that provides a public HTTPS URL.
4. Set `BOT_TOKEN` and `PUBLIC_URL` in the hosting environment.
5. In BotFather, use `/setmenubutton` (or the Mini App settings available for your bot) and set the button URL to your deployed HTTPS URL.
6. Open the bot and launch the Mini App from its menu button.

The bot token alone does not publish the app: a public HTTPS deployment is also required. Do not share the token with anyone.

## Notes before public launch
- This is a starter implementation, not a fully moderated public service.
- Add rate limiting, abuse reporting, backups, and a privacy notice before inviting large groups.
- Signed-in visitors can add decorations to the tree opened from its personal link. Add rate limiting and an owner-controlled guest-edit switch before a large public launch.
- The tree is identified internally by Telegram user ID; it is not displayed in the page UI.


## Bot commands
- `/start` — greeting and an inline button to open the Mini App.
- `/help` — short help message and Mini App button.

When `BOT_TOKEN` and `PUBLIC_URL` are set, the server starts Telegram long polling and configures the bot's chat menu button automatically. Use only one running server instance for polling.

## Deploy checklist
1. Create the bot in @BotFather and copy its token into the hosting provider's secret/environment settings as `BOT_TOKEN`.
2. Deploy this folder as a Node.js app. The start command is `npm start`.
3. Set `PUBLIC_URL` to the exact public HTTPS address of the deployed app, with no trailing slash required.
4. Set `PORT` only if your host requires it; most hosts provide this automatically.
5. Restart/redeploy. Send `/start` to your bot and tap **Archamni ochish**.
6. In BotFather, configure the Mini App / menu button URL if you want a polished bot profile entry too.

Never paste your bot token into this chat or commit `.env` to a public repository. If a token has been exposed, revoke it through BotFather and generate a new one.
