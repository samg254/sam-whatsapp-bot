const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys')

async function start() {
    const { state, saveCreds } = await useMultiFileAuthState('auth')
    const sock = makeWASocket({ auth: state })

    sock.ev.on('creds.update', saveCreds)

    // listen for QR
    sock.ev.on('connection.update', (update) => {
        const { qr, connection } = update
        if (qr) {
            console.log("Scan this QR:")
            console.log(qr)
        }
        if (connection === 'open') {
            console.log('Bot is connected successfully!')
        }
        if (connection === 'close') {
            console.log('Connection closed, restarting...')
            start()
        }
    })

    sock.ev.on('messages.upsert', async m => {
        const msg = m.messages[0]
        if (!msg.key.fromMe && msg.message?.conversation) {
            const text = msg.message.conversation.toLowerCase()
            if (text === "hi" || text === "hello") {
                await sock.sendMessage(msg.key.remoteJid, { text: "Hello! I am your WhatsApp bot 🤖" })
            }
        }
    })
}

start()
