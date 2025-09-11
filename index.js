// Import necessary classes from discord.js
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionsBitField,
    ChannelType,
} = require("discord.js");
require('dotenv').config();

// Create a new client instance
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Shared assets
const giflink = "https://cdn.discordapp.com/attachments/1414433119725027448/1415455503735328768/BCC85962-87E1-49C2-8633-D6B7756685DC.png?ex=68c34529&is=68c1f3a9&hm=d17f60038e9f030747cffd7aec5897b98981b24c322ea0d3fb56a8e50bf895e2&";

// Define the required role ID (Middleman role)
const required_role_id = '1414022264223170591';
const ticket_category_id = '1414025509880201347'; // Channel category to create tickets in

// Helper function to check permissions
const hasPermission = (member) => {
    // Check if the member has the specific role or administrator permission
    return member.roles.cache.has(required_role_id) || member.permissions.has(PermissionsBitField.Flags.Administrator);
};

// Helper function to find the ticket creator from channel topic
const getTicketCreatorId = (topic) => {
    if (!topic) return null;
    const match = topic.match(/Creator: <@!(\d+)>/);
    return match ? match[1] : null;
};

client.once("ready", () => {
    console.log(`✅ Logged in as ${client.user.tag}`);
});

client.on("messageCreate", async message => {
    if (message.author.bot) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // Command: .sendticketpanel
    if (command === "sendticketpanel") {
        // Only allow administrators or specific roles to send the ticket panel
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator) && !message.member.roles.cache.has(required_role_id)) {
            return message.reply({ content: "❌ - You do not have permission to send the ticket panel.", ephemeral: true });
        }

        const ticketPanelEmbed = new EmbedBuilder()
            .setTitle("Arctic Traders | Middleman Request")
            .setDescription(
                "> `・` Welcome to Arctic Traders server, a safe and secure middleman service, with trusted members of the Roblox community to ensure your deals are fast and safe as can be.\n\n" +
                "> `・` We offer secure transactions for your Roblox items with experienced, hand-picked middlemen all across the globe. Here, we prioritize safety and satisfaction, ensuring a worry-free experience for both buyers and sellers.\n\n" +
                "> `・` Our dedicated team holds digital goods until payment is 100% verified, releasing them promptly to guarantee a scam-free environment.\n\n" +
                "> `・` We middleman all things digital, from Roblox Limiteds to in-game items from any game with a trading feature implemented, such as Adopt Me, MM2, Da Hood, and more!"
            )
            .setColor(0x97e745)
            .setImage(giflink)
            .setThumbnail(giflink)
            .setFooter({ text: "Arctic Traders - Ticket Panel & System", iconURL: giflink });

        const ticketPanelRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("request_middleman_ticket")
                .setLabel("Request Middleman")
                .setEmoji("🎫")
                .setStyle(ButtonStyle.Secondary)
        );

        await message.channel.send({ embeds: [ticketPanelEmbed], components: [ticketPanelRow] });
        await message.delete();
    }
});

// Interaction handling for buttons
client.on('interactionCreate', async interaction => {
    if (interaction.isButton()) {
        if (interaction.customId === 'request_middleman_ticket') {
            const guild = interaction.guild;
            const member = interaction.member;

            if (!ticket_category_id || !guild.channels.cache.get(ticket_category_id)) {
                await interaction.reply({ content: "Ticket category not configured or found. Please contact an administrator.", ephemeral: true });
                return;
            }

            // Create a new ticket channel
            const ticketChannel = await guild.channels.create({
                name: `ticket-${member.user.username.toLowerCase().replace(/[^a-z0-9-]/g, '')}`, // Sanitize username
                type: ChannelType.GuildText,
                parent: ticket_category_id,
                topic: `Creator: <@!${member.id}>`, // Set topic to store creator's ID
                permissionOverwrites: [
                    {
                        id: guild.id, // @everyone role
                        deny: [PermissionsBitField.Flags.ViewChannel],
                    },
                    {
                        id: member.id, // User who created the ticket
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
                    },
                    {
                        id: required_role_id, // Middleman role
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
                    },
                ],
            });

            // Create the "Claim Ticket" button
            const claimButton = new ButtonBuilder()
                .setCustomId('claim_ticket')
                .setLabel('🙋‍♂️ Claim') // Use the emoji here
                .setStyle(ButtonStyle.Success);

            const row = new ActionRowBuilder().addComponents(claimButton);

            await ticketChannel.send({
                content: `<@${member.id}>, <@&${required_role_id}>: **Ty For Using Trade Haven MM, A Middlemen Will Be With U Soon.**`,
                embeds: [
                    new EmbedBuilder()
                        .setDescription(`Your Middleman Request Has Been Created! Please Explain Your Trade Details Here.`)
                        .setColor(0x90ee90)
                ],
                components: [row]
            });

            await interaction.reply({ content: `✅ Your Middleman Ticket Has Been Created: ${ticketChannel}`, ephemeral: true });

        } else if (interaction.customId === 'claim_ticket') {
            const member = interaction.member;
            const ticketChannel = interaction.channel;

            if (!hasPermission(member)) {
                await interaction.reply({ content: "❌ - You do not have permission to claim this ticket.", ephemeral: true });
                return;
            }

            const originalComponents = interaction.message.components;
            if (originalComponents.length > 0 && originalComponents[0].components[0].disabled) {
                await interaction.reply({ content: "❌ This ticket has already been claimed.", ephemeral: true });
                return;
            }

            await interaction.deferUpdate();

            const creatorId = getTicketCreatorId(ticketChannel.topic);

            // Create the new green embed
            const claimedEmbed = new EmbedBuilder()
                .setColor('Green')
                .setDescription(`Claimed by <@${interaction.user.id}>`);

            // Edit the original message to show the claimed embed and remove the buttons
            await interaction.message.edit({
                content: `Claimed by <@${interaction.user.id}>`,
                embeds: [claimedEmbed],
                components: []
            });

            // Lock the channel permissions
            try {
                // Deny view access for @everyone
                await ticketChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
                    ViewChannel: false,
                });

                // Now, allow view access for the Middleman role so they can still see it
                await ticketChannel.permissionOverwrites.edit(required_role_id, {
                    ViewChannel: true,
                });

                // Allow access for the ticket opener
                if (creatorId) {
                    await ticketChannel.permissionOverwrites.edit(creatorId, {
                        ViewChannel: true,
                        SendMessages: true,
                        ReadMessageHistory: true,
                    });
                }

                // Allow access for the claiming MM
                await ticketChannel.permissionOverwrites.edit(member.id, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true,
                });

                // Send a message in the channel confirming the claim and the lock
                await ticketChannel.send(`✅ Ticket claimed by <@${member.id}>. The channel is now locked to non-middleman users, but other middlemen can still view it.`);

            } catch (error) {
                console.error("Error setting permissions after claim:", error);
                await ticketChannel.send(`❌ An error occurred while trying to set channel permissions. Please check the bot's role hierarchy and permissions.`);
            }
        }
    }
});

client.login(process.env.TOKEN);
