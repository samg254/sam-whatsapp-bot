import { makeWASocket, useSingleFileAuthState, fetchLatestBaileysVersion, DisconnectReason } from '@whiskeysockets/baileys';

import { useSingleFileAuthState } from '@whiskeysockets/baileys/lib/Utils/auth';
import P from 'pino';
import { writeFileSync } from 'fs';

const authFile = './auth_info.json';
const { state, saveState } = useSingleFileAuthState(authFile);

let onlineStatus = true; // Track if you are online
let repliedContacts = new Set(); // Keep track of contacts we've already replied to

async function startBot() {
    const { version } = await fetchLatestBaileysVersion();
    const sock = makeWASocket({
        version,
        printQRInTerminal: true,
        auth: state,
        logger: P({ level: 'error' }) // Hide debug logs
    });

    sock.ev.on('creds.update', saveState);

    // Handle connection updates
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            if ((lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut) {
                startBot(); // reconnect automatically
            }
        }
    });

    // Track your own presence (online/offline)
    sock.ev.on('presence.update', (update) => {
        if (update.id === sock.user?.id) {
            onlineStatus = update.type === 'available';
            if (onlineStatus) {
                repliedContacts.clear(); // Reset when you come online
            }
            console.log(`Your online status: ${onlineStatus ? 'ONLINE' : 'OFFLINE'}`);
        }
    });

    // Listen for incoming messages
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return; // Ignore own messages

        const sender = msg.key.remoteJid;

        // Only send auto-reply if offline and haven't replied yet
        if (!onlineStatus && !repliedContacts.has(sender)) {
            await sock.sendMessage(sender, {
                text: "Hey there! 👋 I’m in bot mode right now. I’ll get back to you soon. How can I assist you?"
            });
            repliedContacts.add(sender); // Mark as replied
        }
    });
}

startBot();
