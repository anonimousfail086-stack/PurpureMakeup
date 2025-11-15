// Checkout Simulation - Purpure Makeup con Integración de Telegram
class CheckoutSimulation {
    constructor() {
        this.cart = this.loadCart();
        this.productData = null;
        this.shippingCost = 8000;
        this.discountAmount = 0;
        this.discountCode = '';
        this.backendUrl = 'http://localhost:3000'; // Cambiar en producción
        this.validDiscountCodes = {
            'PURPURE10': 0.10,
            'WELCOME15': 0.15,
            'LYCHEE20': 0.20
        };

        // Configuración de Telegram Bot
        this.telegramConfig = {
            botToken: '8249587754:AAFtjQ-petHUlqJSLQ6Tn2UZX1zjQkejN5k', // Reemplazar con tu token
            chatId: '-4997858483'      // Reemplazar con tu chat ID
        };

        this.orderId = null;
        this.init();
    }

    async init() {
        console.log('🛒 Inicializando checkout...');
        await this.loadProductData();
        this.renderOrderSummary();
        this.setupEventListeners();
        this.updateTotals();
        console.log('✅ Checkout listo');
    }

    async loadProductData() {
        try {
            const response = await fetch('data/product.json');
            this.productData = await response.json();
            console.log('✅ Datos del producto cargados:', this.productData);
        } catch (e) {
            console.error('❌ Error cargando product.json:', e);
            this.productData = {
                title: 'Producto',
                price: 0,
                currency: 'COP',
                images: []
            };
        }
    }

    loadCart() {
        const saved = localStorage.getItem('shopify_cart_clone');
        if (saved) {
            return JSON.parse(saved);
        }
        return {
            items: [],
            item_count: 0,
            total_price: 0
        };
    }

    renderOrderSummary() {
        const container = document.getElementById('summary-items');

        if (!container) return;

        if (this.cart.items.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px 0; color: #999;">
                    <p style="font-size: 16px; margin-bottom: 8px;">Tu carrito está vacío</p>
                    <p style="font-size: 14px;"><a href="index.html" style="color: #E91E63;">Volver a la tienda</a></p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.cart.items.map(item => `
            <div class="summary-item">
                <div class="item-image-wrapper">
                    ${item.image ? `<img src="${item.image}" alt="${item.title}" class="item-image">` : ''}
                    <span class="item-quantity-badge">${item.quantity}</span>
                </div>
                <div class="item-details">
                    <div class="item-title">${item.title}</div>
                    ${item.variant && item.variant !== 'Default' ? `<div class="item-variant">${item.variant}</div>` : ''}
                    <div class="item-price">${this.formatPrice(item.price * item.quantity)}</div>
                </div>
            </div>
        `).join('');
    }

    setupEventListeners() {
        // Shipping method change
        const shippingInputs = document.querySelectorAll('input[name="shipping"]');
        shippingInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                this.shippingCost = parseInt(e.target.getAttribute('data-price')) || 0;
                this.updateTotals();
            });
        });

        // Discount code
        const applyDiscountBtn = document.getElementById('apply-discount');
        if (applyDiscountBtn) {
            applyDiscountBtn.addEventListener('click', () => this.applyDiscount());
        }

        const discountInput = document.getElementById('discount-input');
        if (discountInput) {
            discountInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.applyDiscount();
                }
            });
        }

        // Form submission
        const form = document.getElementById('checkout-form');
        if (form) {
            form.addEventListener('submit', (e) => this.handleSubmit(e));
        }

        // Form validation on blur
        const inputs = form.querySelectorAll('input[required], select[required]');
        inputs.forEach(input => {
            input.addEventListener('blur', () => this.validateField(input));
            input.addEventListener('input', () => {
                if (input.classList.contains('error')) {
                    this.validateField(input);
                }
            });
        });

        // Payment method change
        const paymentInputs = document.querySelectorAll('input[name="payment"]');
        paymentInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                document.querySelectorAll('.payment-option').forEach(option => {
                    option.classList.remove('active');
                });
                e.target.closest('.payment-option').classList.add('active');
            });
        });
    }

    validateField(field) {
        const value = field.value.trim();
        let isValid = true;

        if (field.hasAttribute('required') && !value) {
            isValid = false;
        }

        if (field.type === 'email' && value) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            isValid = emailRegex.test(value);
        }

        if (field.type === 'tel' && value) {
            const phoneRegex = /^[\d\s\+\-()]+$/;
            isValid = phoneRegex.test(value) && value.replace(/\D/g, '').length >= 10;
        }

        if (isValid) {
            field.classList.remove('error');
        } else {
            field.classList.add('error');
        }

        return isValid;
    }

    validateForm() {
        const form = document.getElementById('checkout-form');
        const requiredFields = form.querySelectorAll('input[required], select[required]');
        let isValid = true;

        requiredFields.forEach(field => {
            if (!this.validateField(field)) {
                isValid = false;
            }
        });

        return isValid;
    }

    applyDiscount() {
        const input = document.getElementById('discount-input');
        const code = input.value.trim().toUpperCase();

        if (!code) {
            this.showNotification('Por favor ingresa un código de descuento', 'error');
            return;
        }

        if (this.validDiscountCodes[code]) {
            this.discountCode = code;
            this.discountAmount = this.cart.total_price * this.validDiscountCodes[code];
            this.updateTotals();
            this.showNotification(`✅ Código "${code}" aplicado correctamente`, 'success');
            input.value = '';
            input.disabled = true;
            document.getElementById('apply-discount').textContent = 'Aplicado';
            document.getElementById('apply-discount').disabled = true;
        } else {
            this.showNotification('❌ Código de descuento inválido', 'error');
        }
    }

    updateTotals() {
        const subtotal = this.cart.total_price;
        const shipping = this.shippingCost;
        const discount = this.discountAmount;
        const total = subtotal + shipping - discount;

        const subtotalEl = document.getElementById('summary-subtotal');
        if (subtotalEl) {
            subtotalEl.textContent = this.formatPrice(subtotal);
        }

        const shippingEl = document.getElementById('summary-shipping');
        if (shippingEl) {
            shippingEl.textContent = shipping === 0 ? 'Gratis' : this.formatPrice(shipping);
        }

        const discountRow = document.getElementById('discount-row');
        const discountAmountEl = document.getElementById('discount-amount');
        const discountCodeEl = document.getElementById('discount-code-applied');

        if (discount > 0) {
            if (discountRow) discountRow.style.display = 'flex';
            if (discountAmountEl) discountAmountEl.textContent = `-${this.formatPrice(discount)}`;
            if (discountCodeEl) discountCodeEl.textContent = this.discountCode;
        } else {
            if (discountRow) discountRow.style.display = 'none';
        }

        const totalEl = document.getElementById('summary-total');
        if (totalEl) {
            totalEl.textContent = this.formatPrice(total);
        }

        const qrAmountEl = document.getElementById('qr-total-amount');
        if (qrAmountEl) {
            qrAmountEl.textContent = this.formatPrice(total);
        }
    }

    formatPrice(price) {
        return `$${price.toLocaleString('es-CO')}`;
    }

    async handleSubmit(e) {
        e.preventDefault();

        // Validate form
        if (!this.validateForm()) {
            this.showNotification('❌ Por favor completa todos los campos requeridos', 'error');
            const firstError = document.querySelector('.form-group input.error, .form-group select.error');
            if (firstError) {
                firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
                firstError.focus();
            }
            return;
        }

        // Check if cart is empty
        if (this.cart.items.length === 0) {
            this.showNotification('❌ Tu carrito está vacío', 'error');
            return;
        }

        // Get form data
        const formData = new FormData(e.target);
        const orderData = {
            customer: {
                email: formData.get('email'),
                firstName: formData.get('firstName'),
                lastName: formData.get('lastName'),
                phone: formData.get('phone')
            },
            shipping: {
                address: formData.get('address'),
                apartment: formData.get('apartment'),
                city: formData.get('city'),
                state: formData.get('state'),
                zipCode: formData.get('zipCode'),
                country: formData.get('country'),
                method: formData.get('shipping')
            },
            payment: {
                method: formData.get('payment')
            },
            items: this.cart.items,
            totals: {
                subtotal: this.cart.total_price,
                shipping: this.shippingCost,
                discount: this.discountAmount,
                total: this.cart.total_price + this.shippingCost - this.discountAmount
            },
            discountCode: this.discountCode,
            timestamp: new Date().toISOString()
        };

        // Generate order number
        this.orderId = this.generateOrderNumber();

        // Show loading modal
        this.showLoadingModal();

        // Send to Telegram and wait for confirmation
        try {
            await this.sendToTelegram(this.orderId, orderData);

            // Wait for Telegram response
            await this.waitForTelegramConfirmation(this.orderId);

        } catch (error) {
            console.error('Error en el proceso de checkout:', error);
            this.hideLoadingModal();
            this.showNotification('❌ Error al procesar el pedido. Por favor intenta nuevamente.', 'error');
        }
    }

    async sendToTelegram(orderNumber, orderData) {
        try {
            const response = await fetch(`${this.backendUrl}/api/send-order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    orderNumber,
                    orderData
                })
            });

            const result = await response.json();

            if (!result.success) {
                throw new Error(result.error || 'Error al enviar pedido');
            }

            console.log('✅ Pedido enviado a Telegram');
            return result;

        } catch (error) {
            console.error('❌ Error enviando a Telegram:', error);
            throw error;
        }
    }

    formatTelegramMessage(orderNumber, orderData) {
        const { customer, shipping, items, totals } = orderData;

        let itemsList = items.map(item =>
            `  • ${item.title}${item.variant !== 'Default' ? ` (${item.variant})` : ''}\n    Cantidad: ${item.quantity} | Precio: ${this.formatPrice(item.price)}`
        ).join('\n\n');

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

🚚 <b>Método de envío:</b> ${this.getShippingMethodName(shipping.method)}

🛒 <b>PRODUCTOS</b>
${itemsList}

💰 <b>RESUMEN DE PAGO</b>
Subtotal: ${this.formatPrice(totals.subtotal)}
Envío: ${totals.shipping === 0 ? 'Gratis' : this.formatPrice(totals.shipping)}
${totals.discount > 0 ? `Descuento: -${this.formatPrice(totals.discount)}\n` : ''}
<b>TOTAL: ${this.formatPrice(totals.total)}</b>

💳 <b>Método de pago:</b> ${orderData.payment.method === 'qr' ? 'QR (Nequi/Daviplata/Bancolombia)' : 'Tarjeta'}

⏰ <b>Esperando confirmación de pago...</b>
        `.trim();
    }

    getShippingMethodName(method) {
        const methods = {
            'standard': 'Envío estándar (5-7 días)',
            'express': 'Envío express (2-3 días)',
            'free': 'Envío gratis (8-12 días)'
        };
        return methods[method] || method;
    }

    async waitForTelegramConfirmation(orderNumber) {
        return new Promise((resolve, reject) => {
            // Simular polling para verificar el estado del pedido
            // En producción, esto debería ser un webhook o polling real

            const checkInterval = setInterval(async () => {
                const status = await this.checkOrderStatus(orderNumber);

                if (status === 'confirmed') {
                    clearInterval(checkInterval);
                    this.hideLoadingModal();
                    this.onPaymentConfirmed(orderNumber);
                    resolve();
                } else if (status === 'rejected') {
                    clearInterval(checkInterval);
                    this.hideLoadingModal();
                    this.onPaymentRejected();
                    reject(new Error('Pago rechazado'));
                }
            }, 2000);

            // Timeout después de 5 minutos
            setTimeout(() => {
                clearInterval(checkInterval);
                this.hideLoadingModal();
                this.showNotification('⏰ Tiempo de espera agotado. Por favor contacta con soporte.', 'warning');
                reject(new Error('Timeout'));
            }, 300000);
        });
    }

    async checkOrderStatus(orderNumber) {
        try {
            const response = await fetch(`${this.backendUrl}/api/order-status/${orderNumber}`);
            const result = await response.json();

            if (result.success) {
                return result.status;
            }

            return null;

        } catch (error) {
            console.error('❌ Error verificando estado:', error);
            return null;
        }
    }

    onPaymentConfirmed(orderNumber) {
        // Save order
        this.saveOrder(orderNumber, this.getOrderData());

        // Clear cart
        this.clearCart();

        // Show success modal
        this.showSuccessModal(orderNumber);

        console.log('✅ Pago confirmado:', orderNumber);
    }

    onPaymentRejected() {
        this.showRejectionModal();
    }

    getOrderData() {
        const form = document.getElementById('checkout-form');
        const formData = new FormData(form);

        return {
            customer: {
                email: formData.get('email'),
                firstName: formData.get('firstName'),
                lastName: formData.get('lastName'),
                phone: formData.get('phone')
            },
            shipping: {
                address: formData.get('address'),
                apartment: formData.get('apartment'),
                city: formData.get('city'),
                state: formData.get('state'),
                zipCode: formData.get('zipCode'),
                country: formData.get('country'),
                method: formData.get('shipping')
            },
            payment: {
                method: formData.get('payment')
            },
            items: this.cart.items,
            totals: {
                subtotal: this.cart.total_price,
                shipping: this.shippingCost,
                discount: this.discountAmount,
                total: this.cart.total_price + this.shippingCost - this.discountAmount
            },
            discountCode: this.discountCode,
            timestamp: new Date().toISOString()
        };
    }

    generateOrderNumber() {
        const timestamp = Date.now();
        const random = Math.floor(Math.random() * 1000);
        return `PM${timestamp}${random}`.slice(0, 16);
    }

    saveOrder(orderNumber, orderData) {
        const orders = JSON.parse(localStorage.getItem('purpure_orders') || '[]');
        orders.push({
            orderNumber,
            ...orderData
        });
        localStorage.setItem('purpure_orders', JSON.stringify(orders));
    }

    clearCart() {
        this.cart = {
            items: [],
            item_count: 0,
            total_price: 0
        };
        localStorage.setItem('shopify_cart_clone', JSON.stringify(this.cart));

        window.dispatchEvent(new CustomEvent('cartUpdated', {
            detail: this.cart
        }));
    }

    showLoadingModal() {
        const modal = document.createElement('div');
        modal.id = 'loading-modal';
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content loading-content">
                <div class="loading-spinner">
                    <svg width="80" height="80" viewBox="0 0 80 80">
                        <circle cx="40" cy="40" r="35" stroke="url(#loadingGradient)" stroke-width="6" fill="none" stroke-dasharray="164 56" stroke-linecap="round">
                            <animateTransform attributeName="transform" type="rotate" from="0 40 40" to="360 40 40" dur="1s" repeatCount="indefinite"/>
                        </circle>
                        <defs>
                            <linearGradient id="loadingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stop-color="#E91E63"/>
                                <stop offset="50%" stop-color="#9C27B0"/>
                                <stop offset="100%" stop-color="#673AB7"/>
                            </linearGradient>
                        </defs>
                    </svg>
                </div>
                <h2>Verificando tu pago...</h2>
                <p>Por favor espera mientras confirmamos tu transacción.</p>
                <p class="loading-note">Esto puede tomar unos momentos. No cierres esta ventana.</p>
                <div class="loading-steps">
                    <div class="loading-step active">
                        <span class="step-icon">✓</span>
                        <span>Pedido recibido</span>
                    </div>
                    <div class="loading-step active">
                        <span class="step-icon">⏳</span>
                        <span>Verificando pago...</span>
                    </div>
                    <div class="loading-step">
                        <span class="step-icon">⏳</span>
                        <span>Confirmando orden</span>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';
    }

    hideLoadingModal() {
        const modal = document.getElementById('loading-modal');
        if (modal) {
            modal.remove();
            document.body.style.overflow = '';
        }
    }

    showSuccessModal(orderNumber) {
        const modal = document.getElementById('success-modal');
        const orderNumberEl = document.getElementById('order-number');

        if (modal && orderNumberEl) {
            orderNumberEl.textContent = orderNumber;
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    showRejectionModal() {
        const modal = document.createElement('div');
        modal.id = 'rejection-modal';
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content rejection-content">
                <div class="rejection-icon">
                    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                        <circle cx="40" cy="40" r="38" stroke="#F44336" stroke-width="4"/>
                        <path d="M30 30L50 50M50 30L30 50" stroke="#F44336" stroke-width="4" stroke-linecap="round"/>
                    </svg>
                </div>
                <h2>Pago no confirmado</h2>
                <p>No hemos podido verificar tu pago. Por favor:</p>
                <ul class="rejection-list">
                    <li>Verifica que hayas completado la transacción en tu app bancaria</li>
                    <li>Asegúrate de haber escaneado el código QR correcto</li>
                    <li>Revisa que el monto sea el correcto</li>
                </ul>
                <p class="rejection-note">Si ya realizaste el pago, por favor contacta con nuestro soporte enviando el comprobante.</p>
                <div class="rejection-actions">
                    <button class="btn-retry" onclick="location.reload()">Intentar nuevamente</button>
                    <button class="btn-support" onclick="window.open('https://wa.me/573001234567', '_blank')">Contactar soporte</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';
    }

    showNotification(message, type = 'success') {
        const existing = document.querySelectorAll('.checkout-notification');
        existing.forEach(n => n.remove());

        const notification = document.createElement('div');
        notification.className = `checkout-notification ${type}`;
        notification.textContent = message;

        Object.assign(notification.style, {
            position: 'fixed',
            top: '24px',
            right: '24px',
            padding: '16px 24px',
            borderRadius: '12px',
            boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
            zIndex: '10000',
            fontWeight: '600',
            fontSize: '14px',
            maxWidth: '400px',
            animation: 'slideInRight 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
            background: type === 'success' ? 'linear-gradient(135deg, #4CAF50 0%, #8BC34A 100%)' :
                type === 'error' ? 'linear-gradient(135deg, #F44336 0%, #E91E63 100%)' :
                    'linear-gradient(135deg, #FF9800 0%, #FF5722 100%)',
            color: 'white'
        });

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    }
}

// Add styles for loading modal
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(120%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(120%);
            opacity: 0;
        }
    }

    .loading-content {
        text-align: center;
        padding: 40px;
    }

    .loading-spinner {
        margin: 0 auto 30px;
        width: 80px;
        height: 80px;
    }

    .loading-content h2 {
        font-size: 28px;
        margin-bottom: 12px;
        color: #333;
    }

    .loading-content p {
        color: #666;
        font-size: 16px;
        margin-bottom: 8px;
    }

    .loading-note {
        font-size: 14px !important;
        color: #999 !important;
        font-style: italic;
        margin-top: 20px !important;
    }

    .loading-steps {
        margin-top: 40px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        align-items: flex-start;
        max-width: 300px;
        margin-left: auto;
        margin-right: auto;
    }

    .loading-step {
        display: flex;
        align-items: center;
        gap: 12px;
        color: #ccc;
        font-size: 14px;
        transition: color 0.3s;
    }

    .loading-step.active {
        color: #9C27B0;
        font-weight: 600;
    }

    .step-icon {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: #f0f0f0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
    }

    .loading-step.active .step-icon {
        background: linear-gradient(135deg, #E91E63 0%, #9C27B0 100%);
        color: white;
    }

    .rejection-content {
        text-align: center;
        padding: 40px;
    }

    .rejection-icon {
        margin: 0 auto 30px;
    }

    .rejection-content h2 {
        font-size: 28px;
        margin-bottom: 16px;
        color: #F44336;
    }

    .rejection-content p {
        color: #666;
        font-size: 16px;
        margin-bottom: 20px;
    }

    .rejection-list {
        text-align: left;
        margin: 20px auto;
        max-width: 400px;
        color: #666;
        line-height: 1.8;
    }

    .rejection-list li {
        margin-bottom: 8px;
    }

    .rejection-note {
        font-size: 14px !important;
        color: #999 !important;
        font-style: italic;
        margin-top: 20px !important;
    }

    .rejection-actions {
        display: flex;
        gap: 12px;
        justify-content: center;
        margin-top: 30px;
    }

    .btn-retry, .btn-support {
        padding: 14px 28px;
        border-radius: 8px;
        font-size: 15px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.3s;
        border: none;
    }

    .btn-retry {
        background: linear-gradient(135deg, #E91E63 0%, #9C27B0 100%);
        color: white;
    }

    .btn-retry:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(233, 30, 99, 0.4);
    }

    .btn-support {
        background: white;
        color: #666;
        border: 2px solid #ddd;
    }

    .btn-support:hover {
        background: #f8f8f8;
        border-color: #999;
    }
`;
document.head.appendChild(style);

// Initialize checkout when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.checkoutSimulation = new CheckoutSimulation();
    });
} else {
    window.checkoutSimulation = new CheckoutSimulation();
}

// Expose for debugging
window.getCheckoutData = () => window.checkoutSimulation;

// Simular respuesta de Telegram (para testing)
// En producción, esto vendría de un webhook
window.simulateTelegramResponse = (orderNumber, confirmed) => {
    localStorage.setItem(`order_status_${orderNumber}`, confirmed ? 'confirmed' : 'rejected');
};