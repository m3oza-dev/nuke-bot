// language: JavaScript, file: ui.js, runtime: Node.js 18+
// Components V2 raw JSON — transparent containers, no color, no embeds.
// Discord types: 1=ActionRow 2=Button 9=Section 10=TextDisplay 14=Separator 17=Container

const JOIN_URL = 'https://discord.gg/pcTwuY4CvY';

const C2  = 1 << 15;        // IsComponentsV2 = 32768
const EPH = 1 << 6;         // Ephemeral      = 64
const C2E = C2 | EPH;

// ── primitives ────────────────────────────────────────────────────────────────
const text    = c  => ({ type: 10, content: c });
const sep     = () => ({ type: 14, divider: true, spacing: 1 });
const footer  = () => text('-# credit: m3oza | Nuke Bot');
const btn     = (label, customId, style = 2) => ({ type: 2, style, label, custom_id: customId });
const linkBtn = (label, url) => ({ type: 2, style: 5, label, url });
const row     = (...cs) => ({ type: 1, components: cs });
const joinRow = () => row(linkBtn('Join Server', JOIN_URL));
const box     = (...cs) => ({ type: 17, components: cs });  // no accent_color = transparent

// ── generic boxes ─────────────────────────────────────────────────────────────
function msgBox(title, desc, withJoin = false) {
    const children = [text(`## ${title}\n${desc}`), sep(), footer()];
    if (withJoin) children.splice(2, 0, joinRow());
    return { flags: C2, components: [box(...children)] };
}

function msgBoxEph(title, desc) {
    return { flags: C2E, components: [box(text(`## ${title}\n${desc}`), sep(), footer())] };
}

// ── configure container ───────────────────────────────────────────────────────
function configBox(config, guildName) {
    const fields = [
        `**Server Name After Nuke:** \`${config.serverName}\``,
        `**Channel Name:** \`${config.channelName}\``,
        `**Channel Count:** \`${config.channelCount}\``,
        `**Pings Per Channel:** \`${config.pingsPerChannel}\``,
        `**Ban All Members:** ${config.banAll       ? '✅ On' : '❌ Off'}`,
        `**Delete Channels:** ${config.delChannels  ? '✅ On' : '❌ Off'}`,
        `**Delete Roles:** ${config.delRoles        ? '✅ On' : '❌ Off'}`,
        `**Spam Message:** \`${config.spamMessage.substring(0, 150)}\``,
    ].join('\n');

    return {
        flags: C2E,
        components: [box(
            text(`## Nuke Configuration\nServer: **${guildName}**`),
            sep(),
            text(fields),
            sep(),
            row(
                btn('Server Name',   'cfg_servername'),
                btn('Channel Name',  'cfg_channelname'),
                btn('Channel Count', 'cfg_channelcount'),
                btn('Pings/Channel', 'cfg_pings'),
                btn('Spam Message',  'cfg_spammessage'),
            ),
            row(
                btn('Toggle Ban',      'cfg_toggleban',   4),
                btn('Toggle Del Chan', 'cfg_togglechan',  4),
                btn('Toggle Del Role', 'cfg_toggleroles', 4),
                btn('Reset Config',    'cfg_reset',       4),
            ),
            row(linkBtn('Join Server', JOIN_URL)),
            sep(),
            footer(),
        )],
    };
}

// ── permission container — fixed (no invalid Section accessory) ───────────────
function permBox(guild) {
    const { PermissionsBitField } = require('discord.js');
    const me    = guild.members.me;
    const perms = me?.permissions ?? new PermissionsBitField(0n);
    const admin = perms.has(PermissionsBitField.Flags.Administrator);

    const checks = [
        { name: 'Administrator',     flag: PermissionsBitField.Flags.Administrator      },
        { name: 'Ban Members',       flag: PermissionsBitField.Flags.BanMembers         },
        { name: 'Kick Members',      flag: PermissionsBitField.Flags.KickMembers        },
        { name: 'Manage Channels',   flag: PermissionsBitField.Flags.ManageChannels     },
        { name: 'Manage Roles',      flag: PermissionsBitField.Flags.ManageRoles        },
        { name: 'Manage Server',     flag: PermissionsBitField.Flags.ManageGuild        },
        { name: 'Manage Messages',   flag: PermissionsBitField.Flags.ManageMessages     },
        { name: 'Mention Everyone',  flag: PermissionsBitField.Flags.MentionEveryone    },
        { name: 'Send Messages',     flag: PermissionsBitField.Flags.SendMessages       },
        { name: 'Embed Links',       flag: PermissionsBitField.Flags.EmbedLinks         },
        { name: 'Read History',      flag: PermissionsBitField.Flags.ReadMessageHistory },
        { name: 'View Channels',     flag: PermissionsBitField.Flags.ViewChannel        },
    ];

    // Two visual columns in one TextDisplay block (safe — no Section accessory bug)
    const half  = Math.ceil(checks.length / 2);
    const left  = checks.slice(0, half);
    const right = checks.slice(half);

    const colLines = left.map((c, i) => {
        const lHas  = admin || perms.has(c.flag);
        const r     = right[i];
        const rHas  = r ? (admin || perms.has(r.flag)) : null;
        const lStr  = `${lHas ? '✅' : '❌'} ${c.name}`;
        const rStr  = r ? `${rHas ? '✅' : '❌'} ${r.name}` : '';
        return `${lStr.padEnd(28)}${rStr}`;
    });

    return {
        flags: C2E,
        components: [box(
            text(`## Bot Permissions — ${guild.name}\n${admin ? '✅ Full admin — all nuke ops available' : '❌ Limited — bot uses what it has'}`),
            sep(),
            text('```\n' + colLines.join('\n') + '\n```'),
            sep(),
            row(linkBtn('Join Server', JOIN_URL)),
            sep(),
            footer(),
        )],
    };
}

// ── server info container ─────────────────────────────────────────────────────
function serverInfoBox(guild) {
    const memberCount  = guild.memberCount;
    const channelCount = guild.channels.cache.size;
    const roleCount    = guild.roles.cache.size;
    const boosts       = guild.premiumSubscriptionCount ?? 0;
    const created      = `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`;
    const slots        = Math.max(0, 500 - channelCount);

    return {
        flags: C2E,
        components: [box(
            text(`## Server Info — ${guild.name}`),
            sep(),
            text([
                `**Members:** ${memberCount}`,
                `**Channels:** ${channelCount} (${slots} slots free before 500 cap)`,
                `**Roles:** ${roleCount}`,
                `**Boosts:** ${boosts}`,
                `**Created:** ${created}`,
            ].join('\n')),
            sep(),
            row(linkBtn('Join Server', JOIN_URL)),
            sep(),
            footer(),
        )],
    };
}

// ── nuke report container ─────────────────────────────────────────────────────
function nukeReportBox(guildName, report) {
    return {
        flags: C2,
        components: [box(
            text(`## Nuke Complete — ${guildName}`),
            sep(),
            text([
                `**Members banned:** ${report.banned}`,
                `**Channels deleted:** ${report.channelsDeleted}`,
                `**Channels created:** ${report.channelsCreated}`,
                `**Messages sent:** ${report.messages}`,
            ].join('\n')),
            sep(),
            joinRow(),
            sep(),
            footer(),
        )],
    };
}

// ── help container ────────────────────────────────────────────────────────────
function helpBox() {
    return {
        flags: C2E,
        components: [box(
            text('## Nuke Bot — Commands'),
            sep(),
            text([
                '**Prefix ($)**',
                '`$nuke`  `$massban`  `$massdel`  `$delroles`',
                '`$spam`  `$cc`  `$configure`  `$permission`  `$serverinfo`  `$help`',
                '',
                '**Slash (/)**',
                '`/nuke`  `/massban`  `/massdel`  `/delroles`',
                '`/spam`  `/createchannels`  `/configure`  `/permission`  `/serverinfo`  `/help`',
                '',
                '**Notes**',
                '`/nuke` runs two-phase: destruction → create+spam.',
                'Channel creation is rate-limit-aware (2 concurrent) — no crashes.',
                'Spam fires in background while next channels are being created.',
                'Set `OWNER_ID` in `.env` to restrict nuke to bot owner only.',
                'Set `LOG_WEBHOOK` in `.env` to receive nuke reports via webhook.',
                'Set `GUILD_ID` in `.env` for instant slash command registration.',
            ].join('\n')),
            sep(),
            row(linkBtn('Join Server', JOIN_URL)),
            sep(),
            footer(),
        )],
    };
}

function banDoneBox(count) {
    return { flags: C2, components: [box(text(`## Mass Ban Done\nBanned **${count}** members.`), sep(), joinRow(), sep(), footer())] };
}

module.exports = { msgBox, msgBoxEph, configBox, permBox, serverInfoBox, nukeReportBox, helpBox, banDoneBox, C2, C2E, joinRow };
