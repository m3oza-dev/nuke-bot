# Discord Verification Bot

A simple, transparent verification bot. Members click a "Verify" button and
instantly receive the Member (verified) role. No external links, no data
collection, no logging of personal account details — just a clean role grant.

## 1. Create the bot application

1. Go to https://discord.com/developers/applications → **New Application**.
2. Go to **Bot** → **Add Bot**.
3. Under **Privileged Gateway Intents**, enable **Server Members Intent**.
4. Copy the bot **Token** (used as `DISCORD_TOKEN`).
5. Go to **OAuth2 → URL Generator**, check scopes `bot` and `applications.commands`,
   and under bot permissions check `Manage Roles`, `Send Messages`, `Embed Links`.
   Use the generated URL to invite the bot to your server.

## 2. Get your IDs

Enable Developer Mode in Discord (User Settings → Advanced → Developer Mode),
then right-click to copy IDs:

- **GUILD_ID** — right-click your server icon → Copy Server ID
- **VERIFIED_ROLE_ID** — Server Settings → Roles → right-click the role → Copy Role ID
- **VERIFY_CHANNEL_ID** — right-click the channel where the verify button will live → Copy Channel ID

Important: make sure the bot's role in Server Settings → Roles is positioned
**above** the verified role, or it won't be able to assign it.

## 3. Deploy on Railway

1. Create a new Railway project → **Deploy from repo** (push this folder to a
   GitHub repo first) or use **Empty Project** and upload these files.
2. In the Railway project, go to **Variables** and add:
   - `DISCORD_TOKEN`
   - `GUILD_ID`
   - `VERIFIED_ROLE_ID`
   - `VERIFY_CHANNEL_ID`
3. Railway will detect `requirements.txt` and the `Procfile` automatically and
   run `python bot.py`.
4. Deploy. Check the logs — you should see `Logged in as YourBot#1234`.

## 4. Post the verify button

In the channel you set as `VERIFY_CHANNEL_ID`, type:

```
!setup_verify
```

(You need Administrator permission to run this.) This posts an embed with a
green **Verify** button. Clicking it instantly grants the verified role —
nothing else happens, nothing is logged about the member.

## Notes

- The button uses a persistent `custom_id`, so it keeps working even if the
  bot restarts or Railway redeploys.
- If you ever want a join-log channel (just "so-and-so verified at X time",
  no personal data), that can be added as a small optional extra — just ask.
