// index.js
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const qrcode = require('qrcode-terminal')

// Track if you are online or typing
let onlineStatus = true
let typingStatus = false
let repliedContacts = new Set() // Keep track of who we've already replied to

async function start() {
    const { state, saveCreds } = await useMultiFileAuthState('auth')

    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
    })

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
            if (reason !== 401) {
                console.log('🔁 Reconnecting...')
                start()
            } else {
                console.log('❌ Authentication failed. Delete auth folder and scan QR again.')
            }
        }
    })

    // Track your own presence
    sock.ev.on('presence.update', (update) => {
        if (update.id === sock.user?.id) {
            onlineStatus = update.type === 'available'
            console.log(`Your online status: ${onlineStatus ? 'ONLINE' : 'OFFLINE'}`)
            if (onlineStatus) {
                repliedContacts.clear() // reset replied list when you come online
            }
        }
    })

    // Track if you are typing
    sock.ev.on('chats.update', (chatUpdate) => {
        if (chatUpdate.presences && chatUpdate.id === sock.user?.id) {
            typingStatus = chatUpdate.presences[sock.user?.id]?.lastKnownActivity === 'composing'
        }
    })

    // Listen for incoming messages
    sock.ev.on('messages.upsert', async (m) => {
        if (m.type !== 'notify') return
        const msg = m.messages[0]
        if (msg.key.fromMe) return

        const sender = msg.key.remoteJid

        // Ignore group chats
        if (sender.endsWith('@g.us')) return

        const textMessage = msg.message?.conversation || msg.message?.extendedTextMessage?.text
        if (!textMessage) return

        // Only reply if offline and not typing, and haven't replied yet
        if (!onlineStatus && !typingStatus && !repliedContacts.has(sender)) {
            const reply = "Hey there! 👋 I’m currently in bot mode. I’ll get back to you soon. How can I assist you?"
            await sock.sendMessage(sender, { text: reply })
            repliedContacts.add(sender)
            console.log(`💬 Auto-replied to ${sender}`)
        }
    })
}

// Run the bot
start()
