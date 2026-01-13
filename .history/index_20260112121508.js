const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys')
const qrcode = require('qrcode-terminal')

async function start() {
    // Load or create WhatsApp auth state
    const { state, saveCreds } = await useMultiFileAuthState('auth')
    const sock = makeWASocket({ auth: state })

    // Save auth credentials on update
    sock.ev.on('creds.update', saveCreds)

    // Connection updates (QR, connect/disconnect)
    sock.ev.on('connection.update', (update) => {
        const { qr, connection } = update

        if (qr) {
            console.log("\nScan this QR with WhatsApp on your phone:\n")
            qrcode.generate(qr, { small: true }) // small QR fits terminal
        }

        if (connection === 'open') {
            console.log('✅ Bot is connected successfully!')
        }

        if (connection === 'close') {
            console.log('⚠️ Connection closed, restarting...')
            start() // auto-reconnect
        }
    })

    // Listen for incoming messages
    sock.ev.on('messages.upsert', async m => {
        if (m.type !== 'notify') return // only new messages

        const msg = m.messages[0]

        // Ignore messages from the bot itself
        if (msg.key.fromMe) return

        // Extract text from normal or extended messages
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
}

// Start the bot
start()
