require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || '*',
    credentials: true
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Telegram Bot Setup
const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: false });

// In-memory storage (en producción usar Redis o base de datos)
const orderStatus = new Map();

// ============================================
// ENDPOINTS
// ============================================

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Enviar pedido a Telegram
app.post('/api/send-order', async (req, res) => {
    try {
        const { orderNumber, orderData } = req.body;

        if (!orderNumber || !orderData) {
            return res.status(400).json({ 
                success: false, 
                error: 'Faltan datos del pedido' 
            });
        }

        // Formatear mensaje
        const message = formatTelegramMessage(orderNumber, orderData);

        // Crear botones inline
        const keyboard = {
            inline_keyboard: [
                [
                    { 
                        text: '✅ Pago Recibido', 
                        callback_data: `confirm_${orderNumber}` 
                    },
                    { 
                        text: '❌ No Recibido', 
                        callback_data: `reject_${orderNumber}` 
                    }
                ]
            ]
        };

        // Enviar mensaje a Telegram
        await bot.sendMessage(
            process.env.TELEGRAM_CHAT_ID,
            message,
            {
                parse_mode: 'HTML',
                reply_markup: keyboard
            }
        );

        // Guardar estado inicial
        orderStatus.set(orderNumber, {
            status: 'pending',
            timestamp: new Date().toISOString(),
            orderData
        });

        console.log(`✅ Pedido ${orderNumber} enviado a Telegram`);

        res.json({ 
            success: true, 
            orderNumber,
            message: 'Pedido enviado correctamente' 
        });

    } catch (error) {
        console.error('❌ Error enviando a Telegram:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Verificar estado del pedido
app.get('/api/order-status/:orderNumber', (req, res) => {
    const { orderNumber } = req.params;

    const order = orderStatus.get(orderNumber);

    if (!order) {
        return res.status(404).json({ 
            success: false, 
            error: 'Pedido no encontrado' 
        });
    }

    res.json({ 
        success: true, 
        orderNumber,
        status: order.status,
        timestamp: order.timestamp
    });
});

// Webhook para callbacks de Telegram
app.post('/webhook/telegram', async (req, res) => {
    try {
        const { callback_query } = req.body;

        if (callback_query) {
            const callbackData = callback_query.data;
            const messageId = callback_query.message.message_id;
            const chatId = callback_query.message.chat.id;

            // Extraer acción y número de orden
            const [action, orderNumber] = callbackData.split('_');

            if (orderStatus.has(orderNumber)) {
                const order = orderStatus.get(orderNumber);

                if (action === 'confirm') {
                    // Confirmar pago
                    order.status = 'confirmed';
                    order.confirmedAt = new Date().toISOString();
                    orderStatus.set(orderNumber, order);

                    // Actualizar mensaje en Telegram
                    await bot.editMessageText(
                        `${callback_query.message.text}\n\n✅ <b>PAGO CONFIRMADO</b>\nConfirmado por: ${callback_query.from.first_name}\nFecha: ${new Date().toLocaleString('es-CO')}`,
                        {
                            chat_id: chatId,
                            message_id: messageId,
                            parse_mode: 'HTML'
                        }
                    );

                    // Responder al callback
                    await bot.answerCallbackQuery(callback_query.id, {
                        text: '✅ Pago confirmado correctamente',
                        show_alert: true
                    });

                    console.log(`✅ Pedido ${orderNumber} confirmado`);

                } else if (action === 'reject') {
                    // Rechazar pago
                    order.status = 'rejected';
                    order.rejectedAt = new Date().toISOString();
                    orderStatus.set(orderNumber, order);

                    // Actualizar mensaje en Telegram
                    await bot.editMessageText(
                        `${callback_query.message.text}\n\n❌ <b>PAGO NO RECIBIDO</b>\nRechazado por: ${callback_query.from.first_name}\nFecha: ${new Date().toLocaleString('es-CO')}`,
                        {
                            chat_id: chatId,
                            message_id: messageId,
                            parse_mode: 'HTML'
                        }
                    );

                    // Responder al callback
                    await bot.answerCallbackQuery(callback_query.id, {
                        text: '❌ Pago marcado como no recibido',
                        show_alert: true
                    });

                    console.log(`❌ Pedido ${orderNumber} rechazado`);
                }
            }
        }

        res.sendStatus(200);

    } catch (error) {
        console.error('❌ Error en webhook:', error);
        res.sendStatus(500);
    }
});

// ============================================
// FUNCIONES AUXILIARES
// ============================================

function formatTelegramMessage(orderNumber, orderData) {
    const { customer, shipping, items, totals } = orderData;

    let itemsList = items.map(item => 
        `  • ${item.title}${item.variant !== 'Default' ? ` (${item.variant})` : ''}\n    Cantidad: ${item.quantity} | Precio: ${formatPrice(item.price)}`
    ).join('\n\n');

    const shippingMethods = {
        'standard': 'Envío estándar (5-7 días)',
        'express': 'Envío express (2-3 días)',
        'free': 'Envío gratis (8-12 días)'
    };

    return `
🛍️ <b>NUEVO PEDIDO - PURPURE MAKEUP</b>

📋 <b>Orden:</b> #${orderNumber}
📅 <b>Fecha:</b> ${new Date().toLocaleString('es-CO')}

👤 <b>CLIENTE</b>
Nombre: ${customer.firstName} ${customer.lastName}
Email: ${customer.email}
Teléfono: ${customer.phone}

📦 <b>DIRECCIÓN DE ENVÍO</b>
${shipping.address}${shipping.apartment ? `, ${shipping.apartment}` : ''}
${shipping.city}, ${shipping.state}
${shipping.zipCode ? `CP: ${shipping.zipCode}` : ''}
${shipping.country}

🚚 <b>Método de envío:</b> ${shippingMethods[shipping.method] || shipping.method}

🛒 <b>PRODUCTOS</b>
${itemsList}

💰 <b>RESUMEN DE PAGO</b>
Subtotal: ${formatPrice(totals.subtotal)}
Envío: ${totals.shipping === 0 ? 'Gratis' : formatPrice(totals.shipping)}
${totals.discount > 0 ? `Descuento: -${formatPrice(totals.discount)}\n` : ''}
<b>TOTAL: ${formatPrice(totals.total)}</b>

💳 <b>Método de pago:</b> ${orderData.payment.method === 'qr' ? 'QR (Nequi/Daviplata/Bancolombia)' : 'Tarjeta'}

⏰ <b>Esperando confirmación de pago...</b>
    `.trim();
}

function formatPrice(price) {
    return `$${price.toLocaleString('es-CO')}`;
}

// ============================================
// INICIAR SERVIDOR
// ============================================

app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════╗
║   🚀 Servidor iniciado correctamente      ║
║                                            ║
║   📡 Puerto: ${PORT}                         ║
║   🌐 URL: http://localhost:${PORT}          ║
║   🤖 Bot: Configurado                     ║
║                                            ║
║   Endpoints disponibles:                   ║
║   • GET  /health                          ║
║   • POST /api/send-order                  ║
║   • GET  /api/order-status/:orderNumber   ║
║   • POST /webhook/telegram                ║
╚════════════════════════════════════════════╝
    `);
});

// Manejo de errores
process.on('unhandledRejection', (error) => {
    console.error('❌ Unhandled Rejection:', error);
});

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    process.exit(1);
});