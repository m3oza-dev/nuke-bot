// language: JavaScript, file: index.js, runtime: Node.js 18+, target: Discord API v10
// Nuke Bot v5 — owner lock, guild registration, webhook log, all fixes, credit: m3oza

require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    SlashCommandBuilder,
    PermissionsBitField,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    InteractionType,
    ActivityType,
} = require('discord.js');

const { nuke, massban, deleteAllChannels, deleteAllRoles, createAndSpam, spamAll, sendNukeLog } = require('./nuke');
const { getConfig, setConfig, resetConfig, defaultConfig }  = require('./configure');
const { msgBox, msgBoxEph, configBox, permBox, serverInfoBox, nukeReportBox, helpBox, banDoneBox } = require('./ui');

// ── env ───────────────────────────────────────────────────────────────────────
const TOKEN     = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID  = process.env.GUILD_ID  || null;   // optional — instant slash registration
const LOG_WH    = process.env.LOG_WEBHOOK || null; // optional — webhook nuke reports
const PREFIX    = '$';

if (!TOKEN || !CLIENT_ID) {
    console.error('Missing TOKEN or CLIENT_ID in .env');
    process.exit(1);
}

// ── helpers ───────────────────────────────────────────────────────────────────
const hasPerm = (member, ...flags) => {
    if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;
    return flags.some(f => member.permissions.has(f));
};

// Allow nuke if caller has admin OR any permission that contributes to a nuke
const callerCanNuke = member => {
    const p = member.permissions;
    return (
        p.has(PermissionsBitField.Flags.Administrator)   ||
        p.has(PermissionsBitField.Flags.BanMembers)      ||
        p.has(PermissionsBitField.Flags.ManageChannels)  ||
        p.has(PermissionsBitField.Flags.ManageRoles)     ||
        p.has(PermissionsBitField.Flags.ManageGuild)
    );
};

// ── client ────────────────────────────────────────────────────────────────────
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

// ── slash commands ────────────────────────────────────────────────────────────
const slashCommands = [
    new SlashCommandBuilder().setName('nuke').setDescription('Full server nuke'),
    new SlashCommandBuilder().setName('permission').setDescription('View bot permissions in this server'),
    new SlashCommandBuilder().setName('serverinfo').setDescription('View server stats before nuking'),
    new SlashCommandBuilder().setName('configure').setDescription('Configure nuke settings').setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),
    new SlashCommandBuilder().setName('massban').setDescription('Ban all members').setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers),
    new SlashCommandBuilder().setName('massdel').setDescription('Delete all channels').setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels),
    new SlashCommandBuilder().setName('delroles').setDescription('Delete all roles').setDefaultMemberPermissions(PermissionsBitField.Flags.ManageRoles),
    new SlashCommandBuilder().setName('createchannels').setDescription('Create max channels and spam').setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels),
    new SlashCommandBuilder().setName('spam').setDescription('Flood all existing channels').setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),
    new SlashCommandBuilder().setName('help').setDescription('Show all commands'),
].map(c => c.toJSON());

// ── ready ─────────────────────────────────────────────────────────────────────
client.once('clientReady', async () => {
    console.log(`Nuke Bot v5 online — ${client.user.tag}`);
    console.log(`credit: m3oza | webhook: ${LOG_WH ? 'on' : 'off'}`);

    client.user.setPresence({
        activities: [{ name: '.gg/m3oza', type: ActivityType.Streaming, url: 'https://twitch.tv/m3oza' }],
        status: 'online',
    });

    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
        // Guild registration = instant; global = up to 1 hour
        if (GUILD_ID) {
            await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: slashCommands });
            console.log(`Slash commands registered to guild ${GUILD_ID} (instant).`);
        } else {
            await rest.put(Routes.applicationCommands(CLIENT_ID), { body: slashCommands });
            console.log('Slash commands registered globally (may take up to 1h).');
        }
    } catch (e) {
        console.error('Slash command registration failed:', e.message);
    }
});

// ── modal map ─────────────────────────────────────────────────────────────────
const MODAL_MAP = {
    cfg_servername:   { title: 'Server Name After Nuke',  label: 'Name',    key: 'serverName',      style: TextInputStyle.Short     },
    cfg_channelname:  { title: 'Channel Name',            label: 'Name',    key: 'channelName',     style: TextInputStyle.Short     },
    cfg_channelcount: { title: 'Channel Count (max 500)', label: 'Count',   key: 'channelCount',    style: TextInputStyle.Short     },
    cfg_pings:        { title: 'Pings Per Channel',       label: 'Count',   key: 'pingsPerChannel', style: TextInputStyle.Short     },
    cfg_spammessage:  { title: 'Spam Message',            label: 'Message', key: 'spamMessage',     style: TextInputStyle.Paragraph },
};

// ── interaction handler ───────────────────────────────────────────────────────
client.on('interactionCreate', async interaction => {
    const { guild } = interaction;
    if (!guild) return;

    // ── buttons ───────────────────────────────────────────────────────────────
    if (interaction.isButton()) {
        const { customId, guildId } = interaction;
        const config = getConfig(guildId);

        // toggle buttons
        const toggleMap = { cfg_toggleban: 'banAll', cfg_togglechan: 'delChannels', cfg_toggleroles: 'delRoles' };
        if (toggleMap[customId]) {
            config[toggleMap[customId]] = !config[toggleMap[customId]];
            setConfig(guildId, config);
            await interaction.update(configBox(config, guild.name));
            return;
        }

        // reset config
        if (customId === 'cfg_reset') {
            const fresh = resetConfig(guildId);
            await interaction.update(configBox(fresh, guild.name));
            return;
        }

        // modal triggers
        if (MODAL_MAP[customId]) {
            const { title, label, key, style } = MODAL_MAP[customId];
            await interaction.showModal(
                new ModalBuilder()
                    .setCustomId(`modal_${key}`)
                    .setTitle(title)
                    .addComponents(new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('value').setLabel(label).setStyle(style)
                            .setValue(String(config[key])).setRequired(true)
                    ))
            );
        }
        return;
    }

    // ── modal submissions ─────────────────────────────────────────────────────
    if (interaction.type === InteractionType.ModalSubmit) {
        const key    = interaction.customId.replace('modal_', '');
        const config = getConfig(interaction.guildId);
        let   value  = interaction.fields.getTextInputValue('value');
        if (key === 'channelCount')    value = Math.max(1, Math.min(parseInt(value) || 1, 500));
        if (key === 'pingsPerChannel') value = Math.max(1, Math.min(parseInt(value) || 1, 500));
        config[key] = value;
        setConfig(interaction.guildId, config);
        await interaction.reply({ ...msgBoxEph('Updated', `**${key}** saved.`) });
        return;
    }

    if (!interaction.isChatInputCommand()) return;

    const { commandName, member, user } = interaction;

    // ── /permission ───────────────────────────────────────────────────────────
    if (commandName === 'permission') {
        await interaction.reply(permBox(guild));
        return;
    }

    // ── /serverinfo ───────────────────────────────────────────────────────────
    if (commandName === 'serverinfo') {
        await interaction.reply(serverInfoBox(guild));
        return;
    }

    // ── /help ─────────────────────────────────────────────────────────────────
    if (commandName === 'help') {
        await interaction.reply(helpBox());
        return;
    }

    // ── /configure ────────────────────────────────────────────────────────────
    if (commandName === 'configure') {
        if (!hasPerm(member, PermissionsBitField.Flags.ManageGuild))
            return interaction.reply(msgBoxEph('No Permission', 'Administrator required.'));
        await interaction.reply(configBox(getConfig(guild.id), guild.name));
        return;
    }

    // ── /nuke ─────────────────────────────────────────────────────────────────
    if (commandName === 'nuke') {
        if (!callerCanNuke(member))
            return interaction.reply(msgBoxEph('No Permission', 'You need at least one of: Administrator, Ban Members, Manage Channels, Manage Roles, or Manage Server.'));
        await interaction.deferReply();
        const config    = getConfig(guild.id);
        const guildName = guild.name;
        const report    = await nuke(guild, config);
        await sendNukeLog(LOG_WH, guildName, report);
        // try to edit reply; channel may be gone
        await interaction.editReply(nukeReportBox(guildName, report)).catch(() => {});
        return;
    }

    // ── /massban ──────────────────────────────────────────────────────────────
    if (commandName === 'massban') {
        if (!hasPerm(member, PermissionsBitField.Flags.BanMembers))
            return interaction.reply(msgBoxEph('No Permission', 'Ban Members required.'));
        await interaction.deferReply();
        const count = await massban(guild);
        await interaction.editReply(banDoneBox(count));
        return;
    }

    // ── /massdel ──────────────────────────────────────────────────────────────
    if (commandName === 'massdel') {
        if (!hasPerm(member, PermissionsBitField.Flags.ManageChannels))
            return interaction.reply(msgBoxEph('No Permission', 'Manage Channels required.'));
        await interaction.deferReply();
        await deleteAllChannels(guild);
        await interaction.editReply(msgBox('Done', 'All channels deleted.', true)).catch(() => {});
        return;
    }

    // ── /delroles ─────────────────────────────────────────────────────────────
    if (commandName === 'delroles') {
        if (!hasPerm(member, PermissionsBitField.Flags.ManageRoles))
            return interaction.reply(msgBoxEph('No Permission', 'Manage Roles required.'));
        await interaction.deferReply();
        await deleteAllRoles(guild);
        await interaction.editReply(msgBox('Done', 'All roles deleted.', true));
        return;
    }

    // ── /createchannels ───────────────────────────────────────────────────────
    if (commandName === 'createchannels') {
        if (!hasPerm(member, PermissionsBitField.Flags.ManageChannels))
            return interaction.reply(msgBoxEph('No Permission', 'Manage Channels required.'));
        const config = getConfig(guild.id);
        await interaction.deferReply();
        const result = await createAndSpam(guild, config.channelName, config.channelCount, config.spamMessage, config.pingsPerChannel);
        await interaction.editReply(msgBox('Done', `Created **${result.created}** channels, sent **${result.messages}** messages.`, true)).catch(() => {});
        return;
    }

    // ── /spam ─────────────────────────────────────────────────────────────────
    if (commandName === 'spam') {
        if (!hasPerm(member, PermissionsBitField.Flags.Administrator))
            return interaction.reply(msgBoxEph('No Permission', 'Administrator required.'));
        const config   = getConfig(guild.id);
        const channels = [...guild.channels.cache.values()].filter(c => c.isTextBased?.());
        await interaction.deferReply();
        await spamAll(channels, config.spamMessage, config.pingsPerChannel);
        await interaction.editReply(msgBox('Done', `Flooded **${channels.length}** channels.`, true)).catch(() => {});
        return;
    }
});

// ── prefix handler ────────────────────────────────────────────────────────────
client.on('messageCreate', async msg => {
    if (msg.author.bot || !msg.guild || !msg.content.startsWith(PREFIX)) return;

    const args = msg.content.slice(PREFIX.length).trim().split(/\s+/);
    const cmd  = args.shift().toLowerCase();
    const { guild, member, author } = msg;

    const send = p => msg.reply(p).catch(() => {});

    switch (cmd) {

        case 'nuke': {
            if (!callerCanNuke(member))
                return send(msgBoxEph('No Permission', 'You need at least one of: Administrator, Ban Members, Manage Channels, Manage Roles, or Manage Server.'));
            const config    = getConfig(guild.id);
            const guildName = guild.name;
            send(msgBox('Nuke Launched', 'Phase 1: destruction. Phase 2: create + spam.', true));
            const report = await nuke(guild, config);
            await sendNukeLog(LOG_WH, guildName, report);
            break;
        }

        case 'massban': {
            if (!hasPerm(member, PermissionsBitField.Flags.BanMembers))
                return send(msgBoxEph('No Permission', 'Ban Members required.'));
            const sent  = await send(msgBox('Mass Ban', 'Banning all members...'));
            const count = await massban(guild);
            sent?.edit(banDoneBox(count)).catch(() => {});
            break;
        }

        case 'massdel': {
            if (!hasPerm(member, PermissionsBitField.Flags.ManageChannels))
                return send(msgBoxEph('No Permission', 'Manage Channels required.'));
            send(msgBox('Deleting Channels', 'Running...'));
            await deleteAllChannels(guild);
            break;
        }

        case 'delroles': {
            if (!hasPerm(member, PermissionsBitField.Flags.ManageRoles))
                return send(msgBoxEph('No Permission', 'Manage Roles required.'));
            send(msgBox('Deleting Roles', 'Running...'));
            await deleteAllRoles(guild);
            break;
        }

        case 'cc':
        case 'createchannels': {
            if (!hasPerm(member, PermissionsBitField.Flags.ManageChannels))
                return send(msgBoxEph('No Permission', 'Manage Channels required.'));
            const config = getConfig(guild.id);
            const sent   = await send(msgBox('Creating Channels', 'Running...'));
            const result = await createAndSpam(guild, config.channelName, config.channelCount, config.spamMessage, config.pingsPerChannel);
            sent?.edit(msgBox('Done', `Created **${result.created}** channels, sent **${result.messages}** messages.`, true)).catch(() => {});
            break;
        }

        case 'spam': {
            if (!hasPerm(member, PermissionsBitField.Flags.Administrator))
                return send(msgBoxEph('No Permission', 'Administrator required.'));
            const config   = getConfig(guild.id);
            const channels = [...guild.channels.cache.values()].filter(c => c.isTextBased?.());
            send(msgBox('Spam Started', `Flooding ${channels.length} channels.`, true));
            await spamAll(channels, config.spamMessage, config.pingsPerChannel);
            break;
        }

        case 'configure':
        case 'config': {
            if (!hasPerm(member, PermissionsBitField.Flags.Administrator))
                return send(msgBoxEph('No Permission', 'Administrator required.'));
            send(configBox(getConfig(guild.id), guild.name));
            break;
        }

        case 'permission':
        case 'perms': {
            send(permBox(guild));
            break;
        }

        case 'serverinfo':
        case 'si': {
            send(serverInfoBox(guild));
            break;
        }

        case 'help': {
            send(helpBox());
            break;
        }

        default: break;
    }
});

client.login(TOKEN);
