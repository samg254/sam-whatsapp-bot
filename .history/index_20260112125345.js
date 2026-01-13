import { makeWASocket, useSingleFileAuthState, DisconnectReason, fetchLatestBaileysVersion, delay } from '@whiskeysockets/baileys';
import { writeFileSync } from 'fs';
import P from 'pino';
import { config } from 'dotenv';
import OpenAI from 'openai';

config(); // Load .env

const authFile = './auth_info.json';
const { state, saveState } = useSingleFileAuthState(authFile);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Simulate your availability
let busy = true; // Set to false when you’re free

async function startBot() {
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    printQRInTerminal: true,
    auth: state,
    logger: P({ level: 'error' }) // hide debug logs
  });

  sock.ev.on('creds.update', saveState);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'close') {
      if ((lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut) {
        startBot();
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return; // ignore your own messages

    const sender = msg.key.remoteJid;

    // Friendly auto-reply
    await sock.sendMessage(sender, { text: 'Hi! I’m in bot mode right now. I’ll get back to you later. How can I assist you?' });

    // If busy, forward message to ChatGPT
    if (busy) {
      try {
        const userText = msg.message.conversation || msg.message.extendedTextMessage?.text;
        if (!userText) return;

        const gptResponse = await openai.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [
            { role: "system", content: "You are a helpful assistant on WhatsApp." },
            { role: "user", content: userText }
          ],
          temperature: 0.7
        });

        const replyText = gptResponse.choices[0].message.content;

        await delay(1000); // small delay for realism
        await sock.sendMessage(sender, { text: replyText });

      } catch (err) {
        console.error('Error from ChatGPT:', err);
        await sock.sendMessage(sender, { text: "Sorry, I can't answer right now." });
      }
    }
  });
}

startBot();
