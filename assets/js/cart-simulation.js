// cart-simulation.js - Sistema Completo de Carrito Dinámico con Checkout
class DynamicCartSimulation {
    constructor() {
        this.cart = this.loadCart();
        this.productData = null;
        this.currency = 'COP';
        this.init();
    }
    
    async init() {
        console.log('🛒 Inicializando carrito dinámico...');
        await this.loadProductData();
        this.injectProductData();
        this.setupEventListeners();
        this.updateCartUI();
        this.createMiniCart();
        console.log('✅ Carrito listo');
    }
    
    async loadProductData() {
        try {
            const response = await fetch('data/product.json');
            this.productData = await response.json();
            this.currency = this.productData.currency || 'COP';
            console.log('✅ Datos del producto cargados:', this.productData);
        } catch(e) {
            console.error('❌ Error cargando product.json:', e);
            this.productData = {
                title: 'Producto',
                price: 0,
                description: '',
                images: [],
                variants: []
            };
        }
    }
    
    injectProductData() {
        if (!this.productData) return;
        
        // Inyectar título
        const titleSelectors = ['.product-title', '.product__title', 'h1[itemprop="name"]', 'h1'];
        for (let selector of titleSelectors) {
            const element = document.querySelector(selector);
            if (element && this.productData.title) {
                element.textContent = this.productData.title;
                break;
            }
        }
        
        // Inyectar precio
        const priceSelectors = ['.price', '.product-price', '[data-price]', '.money'];
        for (let selector of priceSelectors) {
            const element = document.querySelector(selector);
            if (element && this.productData.price) {
                element.textContent = this.formatPrice(this.productData.price);
                break;
            }
        }
        
        // Inyectar precio comparativo
        if (this.productData.compare_at_price) {
            const compareSelectors = ['.compare-price', '.was-price', '[data-compare-price]'];
            for (let selector of compareSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    element.textContent = this.formatPrice(this.productData.compare_at_price);
                    break;
                }
            }
        }
        
        // Inyectar descripción
        const descSelectors = ['.product-description', '.description', '[itemprop="description"]'];
        for (let selector of descSelectors) {
            const element = document.querySelector(selector);
            if (element && this.productData.description) {
                element.textContent = this.productData.description;
                break;
            }
        }
        
        // Inyectar SKU
        const skuSelectors = ['[data-sku]', '.sku', '.product-sku'];
        for (let selector of skuSelectors) {
            const element = document.querySelector(selector);
            if (element && this.productData.sku) {
                element.textContent = this.productData.sku;
                break;
            }
        }
        
        // Inyectar imágenes
        if (this.productData.images && this.productData.images.length > 0) {
            const imgSelectors = ['.product-image img', '.product__image img', '.product-gallery img'];
            for (let selector of imgSelectors) {
                const img = document.querySelector(selector);
                if (img) {
                    img.src = this.productData.images[0];
                    img.alt = this.productData.title;
                    break;
                }
            }
        }
        
        // Crear selector de variantes si existen
        if (this.productData.variants && this.productData.variants.length > 0) {
            this.createVariantSelector();
        }
    }
    
    createVariantSelector() {
        const form = document.querySelector('form[action*="cart"]') || 
                      document.querySelector('.product-form') ||
                      document.querySelector('form');
        
        if (!form) return;
        
        let variantSelect = form.querySelector('select[name="variant"], select[name="id"]');
        
        if (!variantSelect) {
            const variantContainer = document.createElement('div');
            variantContainer.className = 'product-variant-selector';
            variantContainer.style.cssText = 'margin: 15px 0;';
            
            variantContainer.innerHTML = `
                <label style="display: block; margin-bottom: 8px; font-weight: 600;">
                    Selecciona una opción:
                </label>
                <select name="variant" id="product-variant-select" style="
                    width: 100%;
                    padding: 12px;
                    border: 1px solid #ddd;
                    border-radius: 5px;
                    font-size: 14px;
                    background: white;
                    cursor: pointer;
                ">
                    ${this.productData.variants.map(variant => `
                        <option value="${variant.id}" data-price="${variant.price}" ${!variant.available ? 'disabled' : ''}>
                            ${variant.title} - ${this.formatPrice(variant.price)} ${!variant.available ? '(Agotado)' : ''}
                        </option>
                    `).join('')}
                </select>
            `;
            
            const addButton = form.querySelector('[name="add"], .add-to-cart, button[type="submit"]');
            if (addButton) {
                addButton.parentNode.insertBefore(variantContainer, addButton);
            } else {
                form.appendChild(variantContainer);
            }
            
            variantSelect = variantContainer.querySelector('select');
        }
        
        variantSelect.addEventListener('change', (e) => {
            const selectedOption = e.target.options[e.target.selectedIndex];
            const newPrice = selectedOption.getAttribute('data-price');
            
            if (newPrice) {
                const priceElements = document.querySelectorAll('.price, .product-price, [data-price]');
                priceElements.forEach(el => {
                    el.textContent = this.formatPrice(parseInt(newPrice));
                });
            }
        });
    }
    
    setupEventListeners() {
        document.addEventListener('click', (e) => {
            const addBtn = e.target.closest('[name="add"], .add-to-cart, [data-add-to-cart], button[type="submit"]');
            if (addBtn && this.isAddToCartButton(addBtn)) {
                e.preventDefault();
                this.addToCart(addBtn);
            }
            
            const cartBtn = e.target.closest('.cart-link, [href*="cart"], [data-cart-icon]');
            if (cartBtn && !cartBtn.closest('#mini-cart-clone')) {
                e.preventDefault();
                this.toggleMiniCart();
            }
        });
        
        document.addEventListener('change', (e) => {
            if (e.target.matches('input[name="quantity"], .quantity-input')) {
                const qty = parseInt(e.target.value);
                if (qty < 1) e.target.value = 1;
            }
        });
        
        document.addEventListener('click', (e) => {
            if (e.target.matches('.qty-btn-plus, [data-qty-plus]')) {
                const input = e.target.closest('.quantity-selector')?.querySelector('input[name="quantity"]') ||
                              document.querySelector('input[name="quantity"]');
                if (input) {
                    input.value = parseInt(input.value || 1) + 1;
                }
            }
            
            if (e.target.matches('.qty-btn-minus, [data-qty-minus]')) {
                const input = e.target.closest('.quantity-selector')?.querySelector('input[name="quantity"]') ||
                              document.querySelector('input[name="quantity"]');
                if (input && parseInt(input.value) > 1) {
                    input.value = parseInt(input.value) - 1;
                }
            }
        });
    }
    
    isAddToCartButton(button) {
        const text = button.textContent.toLowerCase();
        const keywords = ['agregar', 'añadir', 'add', 'cart', 'carrito', 'comprar', 'buy'];
        return keywords.some(keyword => text.includes(keyword));
    }
    
    addToCart(button) {
        if (!this.productData) {
            this.showNotification('❌ Error: No se pudieron cargar los datos del producto', 'error');
            return;
        }
        
        const form = button.closest('form') || document.querySelector('form[action*="cart"]');
        
        const variantSelect = form?.querySelector('select[name="variant"], select[name="id"]');
        let selectedVariant = null;
        let variantTitle = 'Default';
        let price = this.productData.price;
        let sku = this.productData.sku;
        
        if (variantSelect && this.productData.variants) {
            const variantId = parseInt(variantSelect.value);
            selectedVariant = this.productData.variants.find(v => v.id === variantId);
            
            if (selectedVariant) {
                variantTitle = selectedVariant.title;
                price = selectedVariant.price;
                sku = selectedVariant.sku || this.productData.sku;
                
                if (!selectedVariant.available) {
                    this.showNotification('❌ Esta variante no está disponible', 'error');
                    return;
                }
            }
        }
        
        const quantity = this.extractQuantity(form);
        
        const product = {
            id: Date.now(),
            productId: this.productData.id,
            title: this.productData.title,
            price: price,
            image: this.productData.images && this.productData.images.length > 0 ? this.productData.images[0] : '',
            quantity: quantity,
            variant: variantTitle,
            sku: sku,
            variantId: selectedVariant ? selectedVariant.id : null
        };
        
        const existingIndex = this.cart.items.findIndex(item => 
            item.productId === product.productId && 
            item.variantId === product.variantId
        );
        
        if (existingIndex >= 0) {
            this.cart.items[existingIndex].quantity += product.quantity;
            this.cart.item_count += product.quantity;
            this.cart.total_price += product.price * product.quantity;
        } else {
            this.cart.items.push(product);
            this.cart.item_count += product.quantity;
            this.cart.total_price += product.price * product.quantity;
        }
        
        this.saveCart();
        this.updateCartUI();
        this.showNotification(`✅ ${product.title} agregado al carrito`, 'success');
        this.showMiniCart();
        
        console.log('🛒 Carrito actualizado:', this.cart);
    }
    
    extractQuantity(form) {
        const qtyInput = form?.querySelector('input[name="quantity"]') || 
                        document.querySelector('input[name="quantity"], .quantity-input');
        return parseInt(qtyInput?.value) || 1;
    }
    
    createMiniCart() {
        if (document.getElementById('mini-cart-clone')) return;
        
        const miniCart = document.createElement('div');
        miniCart.id = 'mini-cart-clone';
        miniCart.innerHTML = `
            <div class="mini-cart-overlay"></div>
            <div class="mini-cart-panel">
                <div class="mini-cart-header">
                    <h3>🛒 Carrito de Compras</h3>
                    <button class="mini-cart-close" aria-label="Cerrar">&times;</button>
                </div>
                <div class="mini-cart-body">
                    <div class="mini-cart-items"></div>
                </div>
                <div class="mini-cart-footer">
                    <div class="mini-cart-subtotal">
                        <span>Subtotal:</span>
                        <span class="mini-cart-subtotal-price">$0</span>
                    </div>
                    <div class="mini-cart-total">
                        <span>Total:</span>
                        <span class="mini-cart-total-price">$0</span>
                    </div>
                    <button class="mini-cart-checkout">Proceder al Checkout</button>
                    <button class="mini-cart-clear">Vaciar Carrito</button>
                    <p class="mini-cart-note">* Este es un carrito simulado para demostración</p>
                </div>
            </div>
        `;
        
        document.body.appendChild(miniCart);
        
        miniCart.querySelector('.mini-cart-close').addEventListener('click', () => {
            this.hideMiniCart();
        });
        
        miniCart.querySelector('.mini-cart-overlay').addEventListener('click', () => {
            this.hideMiniCart();
        });
        
        miniCart.querySelector('.mini-cart-checkout').addEventListener('click', () => {
            this.goToCheckout();
        });
        
        miniCart.querySelector('.mini-cart-clear').addEventListener('click', () => {
            if (confirm('¿Estás seguro de vaciar el carrito?')) {
                this.clearCart();
                this.showNotification('🗑️ Carrito vaciado', 'success');
            }
        });
        
        this.addMiniCartStyles();
    }
    
    goToCheckout() {
        if (this.cart.items.length === 0) {
            this.showNotification('❌ Tu carrito está vacío', 'error');
            return;
        }
        
        // Guardar carrito antes de ir al checkout
        this.saveCart();
        
        // Redirigir a la página de checkout
        window.location.href = 'checkout.html';
    }
    
    addMiniCartStyles() {
        if (document.getElementById('mini-cart-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'mini-cart-styles';
        style.textContent = `
            #mini-cart-clone {
                position: fixed;
                top: 0;
                right: 0;
                width: 100%;
                height: 100%;
                z-index: 9999;
                pointer-events: none;
                opacity: 0;
                transition: opacity 0.3s ease;
            }
            
            #mini-cart-clone.active {
                pointer-events: all;
                opacity: 1;
            }
            
            .mini-cart-overlay {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.6);
                backdrop-filter: blur(2px);
            }
            
            .mini-cart-panel {
                position: absolute;
                top: 0;
                right: 0;
                width: 450px;
                max-width: 95%;
                height: 100%;
                background: white;
                box-shadow: -4px 0 20px rgba(0,0,0,0.2);
                display: flex;
                flex-direction: column;
                transform: translateX(100%);
                transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }
            
            #mini-cart-clone.active .mini-cart-panel {
                transform: translateX(0);
            }
            
            .mini-cart-header {
                padding: 20px 25px;
                border-bottom: 2px solid #f0f0f0;
                display: flex;
                justify-content: space-between;
                align-items: center;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
            }
            
            .mini-cart-header h3 {
                margin: 0;
                font-size: 20px;
                font-weight: 700;
            }
            
            .mini-cart-close {
                background: rgba(255,255,255,0.2);
                border: none;
                font-size: 28px;
                cursor: pointer;
                color: white;
                line-height: 1;
                padding: 5px 12px;
                border-radius: 50%;
                transition: all 0.2s;
                width: 40px;
                height: 40px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            
            .mini-cart-close:hover {
                background: rgba(255,255,255,0.3);
                transform: rotate(90deg);
            }
            
            .mini-cart-body {
                flex: 1;
                overflow-y: auto;
                padding: 20px;
                background: #fafafa;
            }
            
            .mini-cart-body::-webkit-scrollbar {
                width: 8px;
            }
            
            .mini-cart-body::-webkit-scrollbar-track {
                background: #f1f1f1;
            }
            
            .mini-cart-body::-webkit-scrollbar-thumb {
                background: #888;
                border-radius: 4px;
            }
            
            .mini-cart-item {
                display: flex;
                gap: 15px;
                margin-bottom: 15px;
                padding: 15px;
                background: white;
                border-radius: 10px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.08);
                transition: transform 0.2s;
            }
            
            .mini-cart-item:hover {
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(0,0,0,0.12);
            }
            
            .mini-cart-item-image {
                width: 90px;
                height: 90px;
                object-fit: cover;
                border-radius: 8px;
                border: 2px solid #f0f0f0;
            }
            
            .mini-cart-item-details {
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
            }
            
            .mini-cart-item-title {
                font-weight: 700;
                font-size: 15px;
                margin-bottom: 5px;
                color: #333;
                line-height: 1.3;
            }
            
            .mini-cart-item-variant {
                font-size: 13px;
                color: #666;
                margin-bottom: 5px;
                background: #f0f0f0;
                padding: 3px 8px;
                border-radius: 4px;
                display: inline-block;
                width: fit-content;
            }
            
            .mini-cart-item-sku {
                font-size: 12px;
                color: #999;
                margin-bottom: 8px;
            }
            
            .mini-cart-item-bottom {
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            
            .mini-cart-item-price {
                font-weight: 700;
                font-size: 16px;
                color: #667eea;
            }
            
            .mini-cart-item-quantity {
                font-size: 13px;
                color: #666;
                background: #f8f8f8;
                padding: 4px 10px;
                border-radius: 20px;
                font-weight: 600;
            }
            
            .mini-cart-item-actions {
                display: flex;
                gap: 8px;
                margin-top: 8px;
            }
            
            .mini-cart-item-remove {
                background: #ff4444;
                color: white;
                border: none;
                padding: 6px 12px;
                border-radius: 5px;
                font-size: 12px;
                cursor: pointer;
                transition: background 0.2s;
            }
            
            .mini-cart-item-remove:hover {
                background: #cc0000;
            }
            
            .mini-cart-footer {
                padding: 20px 25px;
                border-top: 2px solid #f0f0f0;
                background: white;
            }
            
            .mini-cart-subtotal {
                display: flex;
                justify-content: space-between;
                font-size: 15px;
                margin-bottom: 10px;
                color: #666;
            }
            
            .mini-cart-total {
                display: flex;
                justify-content: space-between;
                font-size: 22px;
                font-weight: 700;
                margin-bottom: 20px;
                padding-bottom: 15px;
                border-bottom: 2px solid #f0f0f0;
                color: #333;
            }
            
            .mini-cart-checkout {
                width: 100%;
                padding: 16px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.3s;
                margin-bottom: 10px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .mini-cart-checkout:hover {
                transform: translateY(-2px);
                box-shadow: 0 6px 20px rgba(102, 126, 234, 0.4);
            }
            
            .mini-cart-clear {
                width: 100%;
                padding: 12px;
                background: white;
                color: #666;
                border: 2px solid #ddd;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s;
                margin-bottom: 10px;
            }
            
            .mini-cart-clear:hover {
                background: #f8f8f8;
                border-color: #999;
                color: #333;
            }
            
            .mini-cart-note {
                text-align: center;
                font-size: 11px;
                color: #999;
                margin: 10px 0 0 0;
                font-style: italic;
            }
            
            .mini-cart-empty {
                text-align: center;
                padding: 60px 20px;
                color: #999;
            }
            
            .mini-cart-empty-icon {
                font-size: 64px;
                margin-bottom: 15px;
                opacity: 0.3;
            }
            
            .cart-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 16px 24px;
                border-radius: 8px;
                box-shadow: 0 6px 20px rgba(0,0,0,0.2);
                z-index: 10000;
                animation: slideInRight 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                max-width: 350px;
                font-weight: 600;
                display: flex;
                align-items: center;
                gap: 10px;
            }
            
            .cart-notification.success {
                background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
                color: white;
            }
            
            .cart-notification.warning {
                background: linear-gradient(135deg, #FF9800 0%, #f57c00 100%);
                color: white;
            }
            
            .cart-notification.error {
                background: linear-gradient(135deg, #F44336 0%, #d32f2f 100%);
                color: white;
            }
            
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
            
            @media (max-width: 768px) {
                .mini-cart-panel {
                    width: 100%;
                    max-width: 100%;
                }
            }
        `;
        
        document.head.appendChild(style);
    }
    
    updateCartUI() {
        const cartCounters = document.querySelectorAll('.cart-count, [data-cart-count], .cart-counter, .cart-item-count');
        cartCounters.forEach(counter => {
            counter.textContent = this.cart.item_count;
            counter.style.display = this.cart.item_count > 0 ? 'inline-block' : 'none';
        });
        
        const cartTotals = document.querySelectorAll('.cart-total-header, [data-cart-total]');
        cartTotals.forEach(total => {
            total.textContent = this.formatPrice(this.cart.total_price);
        });
        
        this.updateMiniCartContent();
    }
    
    updateMiniCartContent() {
        const itemsContainer = document.querySelector('.mini-cart-items');
        const subtotalPrice = document.querySelector('.mini-cart-subtotal-price');
        const totalPrice = document.querySelector('.mini-cart-total-price');
        
        if (!itemsContainer) return;
        
        if (this.cart.items.length === 0) {
            itemsContainer.innerHTML = `
                <div class="mini-cart-empty">
                    <div class="mini-cart-empty-icon">🛒</div>
                    <p style="font-size: 16px; font-weight: 600; margin-bottom: 5px;">Tu carrito está vacío</p>
                    <p style="font-size: 13px; color: #999;">Agrega productos para comenzar</p>
                </div>
            `;
            if (subtotalPrice) subtotalPrice.textContent = this.formatPrice(0);
            if (totalPrice) totalPrice.textContent = this.formatPrice(0);
            return;
        }
        
        itemsContainer.innerHTML = this.cart.items.map((item, index) => `
            <div class="mini-cart-item" data-item-index="${index}">
                ${item.image ? `<img src="${item.image}" alt="${item.title}" class="mini-cart-item-image">` : ''}
                <div class="mini-cart-item-details">
                    <div class="mini-cart-item-title">${item.title}</div>
                    ${item.variant !== 'Default' ? `<div class="mini-cart-item-variant">${item.variant}</div>` : ''}
                    ${item.sku ? `<div class="mini-cart-item-sku">SKU: ${item.sku}</div>` : ''}
                    <div class="mini-cart-item-bottom">
                        <div class="mini-cart-item-price">${this.formatPrice(item.price)}</div>
                        <div class="mini-cart-item-quantity">Cant: ${item.quantity}</div>
                    </div>
                    <div class="mini-cart-item-actions">
                        <button class="mini-cart-item-remove" data-remove-index="${index}">🗑️ Eliminar</button>
                    </div>
                </div>
            </div>
        `).join('');
        
        itemsContainer.querySelectorAll('.mini-cart-item-remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.getAttribute('data-remove-index'));
                this.removeItem(index);
            });
        });
        
        if (subtotalPrice) {
            subtotalPrice.textContent = this.formatPrice(this.cart.total_price);
        }
        
        if (totalPrice) {
            totalPrice.textContent = this.formatPrice(this.cart.total_price);
        }
    }
    
    removeItem(index) {
        if (index >= 0 && index < this.cart.items.length) {
            const item = this.cart.items[index];
            
            this.cart.item_count -= item.quantity;
            this.cart.total_price -= item.price * item.quantity;
            
            this.cart.items.splice(index, 1);
            
            this.saveCart();
            this.updateCartUI();
            this.showNotification('🗑️ Producto eliminado del carrito', 'success');
        }
    }
    
    clearCart() {
        this.cart = {
            items: [],
            item_count: 0,
            total_price: 0
        };
        this.saveCart();
        this.updateCartUI();
    }
    
    showMiniCart() {
        const miniCart = document.getElementById('mini-cart-clone');
        if (miniCart) {
            miniCart.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }
    
    hideMiniCart() {
        const miniCart = document.getElementById('mini-cart-clone');
        if (miniCart) {
            miniCart.classList.remove('active');
            document.body.style.overflow = '';
        }
    }
    
    toggleMiniCart() {
        const miniCart = document.getElementById('mini-cart-clone');
        if (miniCart && miniCart.classList.contains('active')) {
            this.hideMiniCart();
        } else {
            this.showMiniCart();
        }
    }
    
    formatPrice(price) {
        const formatted = price.toLocaleString('es-CO');
        return `$${formatted}`;
    }
    
    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `cart-notification ${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3500);
    }
    
    loadCart() {
        const saved = localStorage.getItem('shopify_cart_clone');
        return saved ? JSON.parse(saved) : {
            items: [],
            item_count: 0,
            total_price: 0
        };
    }
    
    saveCart() {
        localStorage.setItem('shopify_cart_clone', JSON.stringify(this.cart));
        
        window.dispatchEvent(new CustomEvent('cartUpdated', { 
            detail: this.cart 
        }));
    }
}

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.cartSimulation = new DynamicCartSimulation();
    });
} else {
    window.cartSimulation = new DynamicCartSimulation();
}

// Exponer funciones globales para debugging
window.getCart = () => window.cartSimulation?.cart;
window.clearCart = () => window.cartSimulation?.clearCart();