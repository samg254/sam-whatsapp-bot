import { makeWASocket, useSingleFileAuthState, fetchLatestBaileysVersion, DisconnectReason } from '@whiskeysockets/baileys';
import P from 'pino';
import { writeFileSync } from 'fs';

const authFile = './auth_info.json';
const { state, saveState } = useSingleFileAuthState(authFile);

let onlineStatus = true; // Track if you are online

async function startBot() {
    const { version } = await fetchLatestBaileysVersion();
    const sock = makeWASocket({
        version,
        printQRInTerminal: true,
        auth: state,
        logger: P({ level: 'error' }) // Hide debug logs
    });

    sock.ev.on('creds.update', saveState);

    // Track connection updates
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            if ((lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut) {
                startBot();
            }
        }
    });

    // Track your own presence (online/offline)
    sock.ev.on('presence.update', (update) => {
        if (update.id === sock.user?.id) {
            onlineStatus = update.type === 'available';
            console.log(`Your online status: ${onlineStatus ? 'ONLINE' : 'OFFLINE'}`);
        }
    });

    // Listen for messages
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return; // ignore own messages

        const sender = msg.key.remoteJid;

        // Only send auto-reply if you are offline
        if (!onlineStatus) {
            await sock.sendMessage(sender, {
                text: "Hi! I’m in bot mode right now. I’ll get back to you later. How can I assist you?"
            });
        }
    });
}

startBot();
