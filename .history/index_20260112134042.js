import makeWASocket from '@whiskeysockets/baileys'
import { useMultiFileAuthState } from '@whiskeysockets/baileys'
import Pino from 'pino'

const startBot = async () => {
  // -------------------------
  // Minimal logger
  // -------------------------
  const logger = Pino({ level: 'error' }) // only errors from Baileys

  // -------------------------
  // Authentication state
  // -------------------------
  const { state, saveCreds } = await useMultiFileAuthState('auth_info')

  // -------------------------
  // Create WhatsApp socket
  // -------------------------
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: true, // shows QR if needed
    logger,                   // minimal logs
  })

  // Save credentials on changes
  sock.ev.on('creds.update', saveCreds)

  // -------------------------
  // Message handler
  // -------------------------
  sock.ev.on('messages.upsert', async (m) => {
    const messages = m.messages
    for (const msg of messages) {
      if (!msg.key.fromMe && msg.message) {
        const jid = msg.key.remoteJid
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text

        if (text) {
          // Reply friendly
          const replyText = `Hey! 😄 You said: "${text}"\nHy! 👋`
          await sock.sendMessage(jid, { text: replyText })
          console.log(`💬 Replied to ${jid}: "${replyText}"`)
        }
      }
    }
  })

  // -------------------------
  // Connected message
  // -------------------------
  sock.ev.on('connection.update', (update) => {
    const { connection } = update
    if (connection === 'open') console.log('✅ Bot is connected successfully!')
    if (connection === 'close') console.log('⚠️ Connection closed. Reconnecting...')
  })
}

// Start the bot
startBot().catch(err => console.error('❌ Bot failed:', err))
