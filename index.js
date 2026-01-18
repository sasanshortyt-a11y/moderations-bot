require("dotenv").config();
const { Client, GatewayIntentBits, PermissionsBitField } = require("discord.js");
const fs = require("fs");
const path = require("path");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildMessageReactions,
  ],
});

// -----------------------
// XP / Level System
// -----------------------
const xpFile = path.join(__dirname, "xp.json");
let xpData = {};

// Lade XP-Daten
if (fs.existsSync(xpFile)) {
  xpData = JSON.parse(fs.readFileSync(xpFile));
}

// Speichern-Funktion
function saveXP() {
  fs.writeFileSync(xpFile, JSON.stringify(xpData, null, 2));
}

// Berechnung Level (einfach: Level = Math.floor(XP / 100))
function getLevel(xp) {
  return Math.floor(xp / 100);
}

// -----------------------
// Bot online
// -----------------------
client.on("ready", () => {
  console.log(`✅ Bot ist online als ${client.user.tag}`);
});

// -----------------------
// Beleidigungsfilter
// -----------------------
function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1+/g, "$1");
}

const badWords = [
  "fuck","shit","bitch","asshole","idiot","stupid",
  "nigger","arsch","scheisse","hurensohn","dumm"
];

// -----------------------
// Chat-Kontext
// -----------------------
const conversationHistory = new Map();

// -----------------------
// Nachrichten-Event
// -----------------------
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  // Reagiere nur auf Nachrichten mit "!"
  if (!message.content.startsWith("!")) return;
  const content = message.content.slice(1).trim();
  const lc = content.toLowerCase();

  // -----------------------
  // Beleidigungen löschen
  // -----------------------
  const clean = normalize(content);
  for (const word of badWords) {
    if (clean.includes(word)) {
      await message.delete().catch(() => {});
      await message.channel.send(`${message.author}, solche Nachrichten sind verboten.`);
      return;
    }
  }

  // -----------------------
  // Admin-Befehle
  // -----------------------
  const args = content.split(" ");
  const cmd = args.shift().toLowerCase();
  const isAdmin = message.member.permissions.has(PermissionsBitField.Flags.Administrator);

  if (isAdmin) {

    // Kick
    if (cmd === "kick") {
      const user = message.mentions.members.first();
      if (!user) return message.reply("❌ User erwähnen!");
      await user.kick();
      message.channel.send(`👢 ${user.user.tag} wurde gekickt.`);
      return;
    }

    // Ban
    if (cmd === "ban") {
      const user = message.mentions.members.first();
      if (!user) return message.reply("❌ User erwähnen!");
      await user.ban();
      message.channel.send(`🔨 ${user.user.tag} wurde gebannt.`);
      return;
    }

    // Clear
    if (cmd === "clear") {
      const amount = parseInt(args[0]);
      if (!amount || amount > 100) return message.reply("Gib eine Zahl zwischen 1-100 an.");
      await message.channel.bulkDelete(amount);
      message.channel.send(`🧹 ${amount} Nachrichten gelöscht.`)
        .then(m => setTimeout(() => m.delete(), 3000));
      return;
    }

    // Rolle erstellen
    if (cmd === "createrole") {
      const name = args.join(" ");
      if (!name) return message.reply("❌ Rollennamen angeben!");
      await message.guild.roles.create({ name });
      message.channel.send(`✅ Rolle **${name}** erstellt.`);
      return;
    }

    // Rolle löschen
    if (cmd === "deleterole") {
      const name = args.join(" ");
      const role = message.guild.roles.cache.find(r => r.name === name);
      if (!role) return message.reply("❌ Rolle nicht gefunden!");
      await role.delete();
      message.channel.send(`✅ Rolle **${name}** gelöscht.`);
      return;
    }

    // Rolle geben
    if (cmd === "giverole") {
      const user = message.mentions.members.first();
      const roleName = args.slice(1).join(" ");
      if (!user || !roleName) return message.reply("❌ Benutze: !giverole @User Rollename");
      const role = message.guild.roles.cache.find(r => r.name === roleName);
      if (!role) return message.reply("❌ Rolle nicht gefunden!");
      await user.roles.add(role);
      message.channel.send(`✅ Rolle **${roleName}** wurde ${user.user.tag} gegeben.`);
      return;
    }

    // Rolle entfernen
    if (cmd === "takerole") {
      const user = message.mentions.members.first();
      const roleName = args.slice(1).join(" ");
      if (!user || !roleName) return message.reply("❌ Benutze: !takerole @User Rollename");
      const role = message.guild.roles.cache.find(r => r.name === roleName);
      if (!role) return message.reply("❌ Rolle nicht gefunden!");
      await user.roles.remove(role);
      message.channel.send(`✅ Rolle **${roleName}** wurde von ${user.user.tag} entfernt.`);
      return;
    }

    // Emoji erstellen
    if (cmd === "emoji") {
      const [name, url] = args;
      if (!name || !url) return message.reply("Benutze: !emoji Name URL");
      await message.guild.emojis.create({ name, attachment: url });
      message.channel.send(`😄 Emoji **${name}** erstellt.`);
      return;
    }

    // Sticker erstellen
    if (cmd === "sticker") {
      const [name, url] = args;
      if (!name || !url) return message.reply("Benutze: !sticker Name URL");
      await message.guild.stickers.create({ name, file: url, description: "Sticker erstellt von Bot" });
      message.channel.send(`✅ Sticker **${name}** erstellt.`);
      return;
    }

    // Nachricht pinnen
    if (cmd === "pin" && message.reference) {
      const msg = await message.channel.messages.fetch(message.reference.messageId);
      await msg.pin();
      message.channel.send("📌 Nachricht gepinnt.");
      return;
    }

    // Reaction hinzufügen
    if (cmd === "react" && message.reference) {
      const emoji = args[0];
      if (!emoji) return message.reply("❌ Emoji angeben!");
      const msg = await message.channel.messages.fetch(message.reference.messageId);
      await msg.react(emoji);
      message.channel.send("✅ Reaktion hinzugefügt.");
      return;
    }

    // -----------------------
    // XP Befehle (Admin)
    // -----------------------
    if (cmd === "addxp") {
      const user = message.mentions.members.first();
      const amount = parseInt(args[1]);
      if (!user || !amount) return message.reply("❌ Benutze: !addxp @User <Zahl>");
      if (!xpData[user.id]) xpData[user.id] = 0;
      xpData[user.id] += amount;
      saveXP();
      message.channel.send(`✅ ${amount} XP an ${user.user.tag} vergeben. Level: ${getLevel(xpData[user.id])}`);
      return;
    }

    if (cmd === "removexp") {
      const user = message.mentions.members.first();
      const amount = parseInt(args[1]);
      if (!user || !amount) return message.reply("❌ Benutze: !removexp @User <Zahl>");
      if (!xpData[user.id]) xpData[user.id] = 0;
      xpData[user.id] -= amount;
      if (xpData[user.id] < 0) xpData[user.id] = 0;
      saveXP();
      message.channel.send(`✅ ${amount} XP von ${user.user.tag} entfernt. Level: ${getLevel(xpData[user.id])}`);
      return;
    }

    if (cmd === "level") {
      const user = message.mentions.members.first() || message.member;
      const xp = xpData[user.id] || 0;
      const lvl = getLevel(xp);
      message.channel.send(`📊 ${user.user.tag} - Level: ${lvl} (XP: ${xp})`);
      return;
    }
  }

  // -----------------------
  // Chat-Kontext
  // -----------------------
  if (!conversationHistory.has(message.channel.id)) {
    conversationHistory.set(message.channel.id, []);
  }
  const history = conversationHistory.get(message.channel.id);
  history.push({ user: message.author.username, text: content });
  if (history.length > 10) history.shift();

  // -----------------------
  // Antworten auf Nachrichten
  // -----------------------
  let reply = null;

  if (/hallo|hi|hey/.test(content.toLowerCase())) reply = "👋 Hallo! Schön, dass du da bist!";
  else if (/wie gehts|wie geht es dir/.test(content.toLowerCase())) reply = "😄 Mir geht es gut, danke! Und dir?";
  else if (/danke|thx/.test(content.toLowerCase())) reply = "😊 Gern geschehen!";
  else if (/guten morgen/.test(content.toLowerCase())) reply = "☀️ Guten Morgen! Ich wünsche dir einen tollen Tag!";
  else if (/gute nacht/.test(content.toLowerCase())) reply = "🌙 Gute Nacht! Schlaf gut!";
  else if (/hilfe/.test(content.toLowerCase())) reply = `
ℹ️ **Liste aller !-Befehle**

**Chat / Kommunikation**
!hallo bot – Der Bot grüßt dich
!wie gehts – Der Bot antwortet
!guten morgen – Grüße
!gute nacht – Grüße
!danke – Dankesantwort
!hilfe – Zeigt diese Liste

**Moderation (Admin nur)**
!kick @User – Kickt User
!ban @User – Bannt User
!clear <Zahl> – Löscht Nachrichten

**Rollen & Rechte (Admin nur)**
!createrole <Name> – Erstellt Rolle
!deleterole <Name> – Löscht Rolle
!giverole @User <Rolle> – Gibt Rolle
!takerole @User <Rolle> – Entfernt Rolle

**Emojis & Sticker (Admin nur)**
!emoji <Name> <URL> – Erstellt Emoji
!sticker <Name> <URL> – Erstellt Sticker

**Nachrichtenaktionen (Admin nur)**
!pin – Pinn Nachricht
!react <Emoji> – Reaktion hinzufügen

**XP / Level (Admin nur)**
!addxp @User <Zahl> – Vergibt XP
!removexp @User <Zahl> – Entfernt XP
!level @User – Zeigt Level & XP
`;

  else reply = "🤖 Ich habe deine Nachricht erhalten! Schreib weiter, ich höre zu.";

  if (reply) message.channel.send(reply);
});

// -----------------------
// Bot Login
// -----------------------
client.login(process.env.DISCORD_TOKEN);



