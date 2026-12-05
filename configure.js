// language: JavaScript, file: configure.js, runtime: Node.js 18+

const fs = require('fs');
const STORE = 'guilds.json';

function defaultConfig() {
    return {
        serverName:      'NUKED',
        channelName:     'nuked',
        channelCount:    500,
        spamMessage:     '@everyone THIS SERVER HAS BEEN NUKED',
        pingsPerChannel: 500,
        banAll:          true,
        delChannels:     true,
        delRoles:        true,
    };
}

function loadStore() {
    if (!fs.existsSync(STORE)) return {};
    try { return JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch { return {}; }
}

function getConfig(guildId) {
    return loadStore()[guildId] ?? defaultConfig();
}

function setConfig(guildId, config) {
    const store = loadStore();
    store[guildId] = config;
    fs.writeFileSync(STORE, JSON.stringify(store, null, 2));
}

function resetConfig(guildId) {
    setConfig(guildId, defaultConfig());
    return defaultConfig();
}

module.exports = { defaultConfig, getConfig, setConfig, resetConfig };
