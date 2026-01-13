const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys')
const qrcode = require('qrcode-terminal')

async function start() {
    // Load / create auth credentials
    const { state, saveCreds } = await useMultiFileAuthState('auth')
    const sock = makeWASocket({ auth: state })

    // Save credentials on update
    sock.ev.on('creds.update', saveCreds)

    // Connection updates (QR, connect/disconnect)
    sock.ev.on('connection.update', (update) => {
        const { qr, connection } = update

        if (qr) {
            console.log("Scan this QR with WhatsApp on your phone:")
            qrcode.generate(qr, { small: true }) // scannable QR
        }

        if (connection === 'open') {
            console.log('✅ Bot is connected successfully!')
        }

        if (connection === 'close') {
            console.log('⚠️ Connection closed, restarting...')
            start()
        }
    })

    // Message listener
    sock.ev.on('messages.upsert', async m => {
        // Only handle new messages, not history
        if (m.type !== 'notify') return

        const msg = m.messages[0]

        // Ignore messages sent by the bot itself
        if (msg.key.fromMe) return

        // Extract text from normal or extended messages
        const textMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text
        if (!textMessage) return

        const text = textMessage.toLowerCase()

        // Respond to "hi" or "hello"
        if (text === "hi" || text === "hello") {
            await sock.sendMessage(msg.key.remoteJid, { text: "Hello! I am your WhatsApp bot 🤖" })
        }

        // You can add more commands here:
        // if (text === "!joke") { ... }
    })
}

// Start the bot
start()
