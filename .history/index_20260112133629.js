// index.js
import { makeWASocket, fetchLatestBaileysVersion, DisconnectReason } from '@whiskeysockets/baileys';
import { useSingleFileAuthState } from '@whiskeysockets/baileys/lib/Utils/auth';
import P from 'pino';

const authFile = './auth_info.json';
const { state, saveState } = useSingleFileAuthState(authFile);

let onlineStatus = true;           // Track if you are online
let repliedContacts = new Set();   // Keep track of contacts we've already replied to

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
                console.log('Reconnecting...');
                startBot(); // reconnect automatically
            } else {
                console.log('Logged out. Please re-authenticate.');
            }
        } else if (connection === 'open') {
            console.log('✅ Bot connected successfully!');
        }
    });

    // Track your own presence (online/offline)
    sock.ev.on('presence.update', (update) => {
        if (update.id === sock.user?.id) {
            onlineStatus = update.type === 'available';
            console.log(`Your online status: ${onlineStatus ? 'ONLINE' : 'OFFLINE'}`);
            if (onlineStatus) {
                repliedContacts.clear(); // Reset replied contacts when you go online
            }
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
            const replyText = `Hey there! 👋 I’m currently in bot mode. I’ll get back to you soon. How can I assist you?`;
            await sock.sendMessage(sender, { text: replyText });
            repliedContacts.add(sender);
            console.log(`Auto-replied to ${sender}`);
        }
    });
}

startBot();
