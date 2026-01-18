require('dotenv').config();
const { Client, GatewayIntentBits, PermissionsBitField } = require('discord.js');
const fs = require('fs');

// ======= Client Setup =======
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

// ======= XP / Level System =======
let xpData = {};
const xpFile = './xp.json';

// Lade bestehende XP-Daten
if (fs.existsSync(xpFile)) {
    xpData = JSON.parse(fs.readFileSync(xpFile, 'utf8'));
}

// Funktion XP hinzufügen
function addXP(userId, guildId, amount = 5) {
    if (!xpData[guildId]) xpData[guildId] = {};
    if (!xpData[guildId][userId]) xpData[guildId][userId] = { xp: 0, level: 1 };

    xpData[guildId][userId].xp += amount;
    const lvl = Math.floor(0.1 * Math.sqrt(xpData[guildId][userId].xp));
    if (lvl > xpData[guildId][userId].level) {
        xpData[guildId][userId].level = lvl;
        return lvl;
    }
    return null;
}

// Speichern
function saveXP() {
    fs.writeFileSync(xpFile, JSON.stringify(xpData, null, 2));
}

// ======= Beleidigungsfilter =======
const bannedWords = [/n+.*i+.*g+.*g+.*e+.*r+/i, /shit/i, /fuck/i]; // Hier beliebig erweitern

function containsBanned(message) {
    const text = message.content.toLowerCase();
    return bannedWords.some(regex => regex.test(text));
}

// ======= Bot Events =======
client.on('ready', () => {
    console.log(`✅ Bot online als ${client.user.tag}`);
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const guildId = message.guild.id;
    const userId = message.author.id;

    // ======= Beleidigungsfilter =======
    if (containsBanned(message)) {
        await message.delete().catch(() => {});
        return message.channel.send(`${message.author}, diese Sprache ist hier nicht erlaubt.`);
    }

    // ======= XP / Level System =======
    const newLevel = addXP(userId, guildId);
    if (newLevel) {
        message.channel.send(`${message.author}, du bist jetzt Level ${newLevel}!`);
        // Rollenvergabe ab Level 1 Beispiel:
        const roleName = `Level ${newLevel}`;
        let role = message.guild.roles.cache.find(r => r.name === roleName);
        if (!role) {
            role = await message.guild.roles.create({
                name: roleName,
                permissions: []
            });
        }
        const member = await message.guild.members.fetch(userId);
        if (!member.roles.cache.has(role.id)) {
            member.roles.add(role).catch(() => {});
        }
    }
    saveXP();

    // ======= Bot-Mention Antworten =======
    if (message.mentions.has(client.user.id)) {
        const answers = [
            "🤖 Hallo! Wie kann ich helfen?",
            "Ich höre dir zu!",
            "Interessant, erzähl mir mehr.",
            "Kannst du das bitte genauer erklären?"
        ];
        const response = answers[Math.floor(Math.random() * answers.length)];
        return message.channel.send(response);
    }

    // ======= Admin-Befehle =======
    if (!message.content.startsWith('!')) return; // Admin-Befehle mit !

    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const cmd = args.shift().toLowerCase();

    if (cmd === 'löschen') {
        const amount = parseInt(args[0]) || 5;
        const messages = await message.channel.messages.fetch({ limit: amount });
        message.channel.bulkDelete(messages, true).catch(() => {});
        message.channel.send(`✅ ${amount} Nachrichten gelöscht.`).then(m => setTimeout(() => m.delete(), 5000));
    }

    if (cmd === 'rollegeben') {
        const member = message.mentions.members.first();
        const roleName = args.slice(1).join(' ');
        const role = message.guild.roles.cache.find(r => r.name === roleName);
        if (member && role) member.roles.add(role);
        message.channel.send(`✅ Rolle ${roleName} vergeben.`);
    }

    if (cmd === 'rollernehmen') {
        const member = message.mentions.members.first();
        const roleName = args.slice(1).join(' ');
        const role = message.guild.roles.cache.find(r => r.name === roleName);
        if (member && role) member.roles.remove(role);
        message.channel.send(`✅ Rolle ${roleName} entfernt.`);
    }

    if (cmd === 'hilfe') {
        message.channel.send(
            `ℹ️ Admin-Befehle:\n` +
            "`!löschen <Anzahl>` - löscht Nachrichten\n" +
            "`!rollegeben @User <Rolle>` - gibt Rolle\n" +
            "`!rollernehmen @User <Rolle>` - entfernt Rolle\n" +
            "Mit einer Bot-Erwähnung kannst du mit mir chatten."
        );
    }
});

// ======= Bot Login =======
client.login(process.env.DISCORD_TOKEN);

