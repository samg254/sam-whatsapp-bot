const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys')
const qrcode = require('qrcode-terminal')

async function start() {
    // Load or create auth state
    const { state, saveCreds } = await useMultiFileAuthState('auth')
    const sock = makeWASocket({ auth: state })

    // Save credentials when updated
    sock.ev.on('creds.update', saveCreds)

    // Connection updates
    sock.ev.on('connection.update', (update) => {
        const { qr, connection, lastDisconnect } = update

        if (qr) {
            console.log("\nScan this QR with WhatsApp on your phone:\n")
            qrcode.generate(qr, { small: true })
        }

        if (connection === 'open') {
            console.log('✅ Bot is connected successfully!')
        }

        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== 401
            console.log('⚠️ Connection closed, reconnecting:', shouldReconnect)
            if (shouldReconnect) start()
        }
    })

    // Listen for incoming messages
    sock.ev.on('messages.upsert', async (m) => {
        if (m.type !== 'notify') return

        const msg = m.messages[0]

        // Ignore messages from bot itself
        if (msg.key.fromMe) return

        const textMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text
        if (!textMessage) return

        const sender = msg.key.remoteJid
        const receivedText = textMessage.toLowerCase()

        // Default friendly reply
        let reply = "Hey there! 😄 I got your message."

        // Friendly responses
        if (receivedText.includes("how are you")) {
            reply = "I'm just a bot, but I'm feeling great! 😎 How about you?"
        } else if (
            receivedText.includes("hello") ||
            receivedText.includes("hi") ||
            receivedText.includes("hy") ||
            receivedText.includes("hey")
        ) {
            reply = "Hey! 👋 Nice to hear from you!"
        } else if (receivedText.includes("joke")) {
            reply = "Why did the computer go to the doctor? Because it caught a virus! 😆"
        }

        // Send reply
        await sock.sendMessage(sender, { text: reply })
    })

    // Increase sync timeout
    sock.ev.on('connection.update', (update) => {
        if (update.connection === 'connecting') {
            console.log('⏳ Waiting for initial sync, this may take a few seconds...')
        }
    })
}

// Start the bot
start()
