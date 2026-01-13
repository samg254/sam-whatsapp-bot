const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const qrcode = require('qrcode-terminal')

async function start() {
    // Load auth state
    const { state, saveCreds } = await useMultiFileAuthState('auth')

    // Create WhatsApp socket with clean logging
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false, // we handle QR separately
        logger: { level: 'warn' } // only warnings/errors
    })

    // Save creds when updated
    sock.ev.on('creds.update', saveCreds)

    // Connection updates
    sock.ev.on('connection.update', (update) => {
        const { qr, connection, lastDisconnect } = update

        if (qr) {
            console.log("\n📌 Scan this QR with WhatsApp on your phone:\n")
            qrcode.generate(qr, { small: true })
        }

        if (connection === 'open') {
            console.log('✅ Bot is connected successfully!')
        }

        if (connection === 'close') {
            const reason = lastDisconnect?.error?.output?.statusCode
            console.log(`⚠️ Connection closed, reason: ${reason}`)

            // Reconnect automatically unless auth failed
            if (reason !== 401) {
                console.log('🔁 Reconnecting...')
                start()
            } else {
                console.log('❌ Authentication failed. Delete auth folder and scan QR again.')
            }
        }
    })

    // Listen for incoming messages
    sock.ev.on('messages.upsert', async (m) => {
        if (m.type !== 'notify') return
        const msg = m.messages[0]
        if (msg.key.fromMe) return

        const sender = msg.key.remoteJid
        const textMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text
        if (!textMessage) return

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

        await sock.sendMessage(sender, { text: reply })
        console.log(`💬 Replied to ${sender}: "${reply}"`) // clean log
    })
}

// Start the bot
start()
