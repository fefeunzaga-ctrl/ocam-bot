require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder } = require('discord.js');
const fs = require('fs');

const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

const dataFile = './data.json';

// Tu ID de Discord (para debug o control si querés comandos especiales)
const ownerId = "1037054902557487174";

// Crear archivo si no existe
if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify({
        usuarios: {},
        clubes: {}
    }, null, 2));
}

function getData() {
    return JSON.parse(fs.readFileSync(dataFile));
}

function saveData(data) {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

// COMANDOS
const commands = [
    new SlashCommandBuilder()
        .setName('saldo')
        .setDescription('Ver saldo de tu cuenta o de un club (si sos presidente)')
        .addStringOption(option =>
            option.setName('club')
                .setDescription('Nombre del club (opcional)')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('transferir')
        .setDescription('Transferir dinero a otro jugador')
        .addStringOption(option =>
            option.setName('usuario')
                .setDescription('ID del jugador')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('monto')
                .setDescription('Monto a transferir')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('agregar')
        .setDescription('Agregar dinero a un club (solo presidente)')
        .addStringOption(option =>
            option.setName('club')
                .setDescription('Nombre del club')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('monto')
                .setDescription('Monto a agregar')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('restar')
        .setDescription('Restar dinero a un club (solo presidente)')
        .addStringOption(option =>
            option.setName('club')
                .setDescription('Nombre del club')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('monto')
                .setDescription('Monto a restar')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('listar')
        .setDescription('Ver todos los clubes y sus saldos')
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
    try {
        await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands },
        );
        console.log('Comandos registrados ✅');
    } catch (error) {
        console.error(error);
    }
})();

client.on('ready', () => {
    console.log(`Bot conectado como ${client.user.tag} ✅`);
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const data = getData();
    const userId = interaction.user.id;

    // Crear cuenta del usuario si no existe
    if (!data.usuarios[userId]) data.usuarios[userId] = 1000; // saldo inicial por ejemplo 1000

    switch (interaction.commandName) {
        case 'saldo': {
            const club = interaction.options.getString('club');
            if (club) {
                // verificar si el usuario tiene rol de presidente de ese club
                const member = await interaction.guild.members.fetch(userId);
                if (!member.roles.cache.some(r => r.name === club)) {
                    return interaction.reply(`❌ No sos presidente del club ${club}.`);
                }
                const saldoClub = data.clubes[club] || 0;
                return interaction.reply(`💰 Saldo del club ${club}: ${saldoClub} OCAM$`);
            } else {
                return interaction.reply(`💰 Tu saldo: ${data.usuarios[userId]} OCAM$`);
            }
        }

        case 'transferir': {
            const targetId = interaction.options.getString('usuario');
            const monto = interaction.options.getInteger('monto');

            if (userId === targetId) return interaction.reply("❌ No podés transferirte a vos mismo.");

            if (!data.usuarios[targetId]) data.usuarios[targetId] = 1000; // crear cuenta si no existe
            if (data.usuarios[userId] < monto) return interaction.reply("❌ Fondos insuficientes.");

            data.usuarios[userId] -= monto;
            data.usuarios[targetId] += monto;

            saveData(data);
            return interaction.reply(`🔄 Transferencia realizada: ${monto} OCAM$ a <@${targetId}>. Tu saldo: ${data.usuarios[userId]}`);
        }

        case 'agregar': {
            const club = interaction.options.getString('club');
            const monto = interaction.options.getInteger('monto');

            const member = await interaction.guild.members.fetch(userId);
            if (!member.roles.cache.some(r => r.name === club)) {
                return interaction.reply(`❌ No sos presidente del club ${club}.`);
            }

            if (!data.clubes[club]) data.clubes[club] = 0;
            data.clubes[club] += monto;
            saveData(data);

            return interaction.reply(`✅ Se agregaron ${monto} OCAM$ al club ${club}. Nuevo saldo: ${data.clubes[club]}`);
        }

        case 'restar': {
            const club = interaction.options.getString('club');
            const monto = interaction.options.getInteger('monto');

            const member = await interaction.guild.members.fetch(userId);
            if (!member.roles.cache.some(r => r.name === club)) {
                return interaction.reply(`❌ No sos presidente del club ${club}.`);
            }

            if (!data.clubes[club] || data.clubes[club] < monto) return interaction.reply("❌ Fondos insuficientes.");

            data.clubes[club] -= monto;
            saveData(data);

            return interaction.reply(`➖ Se restaron ${monto} OCAM$ al club ${club}. Nuevo saldo: ${data.clubes[club]}`);
        }

        case 'listar': {
            const clubes = Object.keys(data.clubes);
            if (clubes.length === 0) return interaction.reply('No hay clubes registrados.');
            const lista = clubes.map(c => `${c}: ${data.clubes[c]} OCAM$`).join('\n');
            return interaction.reply(`📋 Saldos de los clubes:\n${lista}`);
        }
    }
});

// Login
client.login(process.env.TOKEN);
