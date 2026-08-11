// State Management
let cart = JSON.parse(localStorage.getItem('technos_cart')) || [];
let myOrders = JSON.parse(localStorage.getItem('tenchos_my_orders')) || [];
let activeCategory = 'all';
let searchQuery = '';
let isVegOnly = false;
let currentSort = 'popular';
let activeCoupon = null;
let selectedDishId = null;

// Applied Coupons Map
const VALID_COUPONS = {
  'TECHNO10': { type: 'percent', value: 10, label: '10% OFF' },
  'WELCOME50': { type: 'flat', value: 50, label: '₹50 OFF' },
  'CLOUDFREE': { type: 'delivery', value: 0, label: 'Free Delivery' }
};

// DOM Content Loaded Initializer
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  renderCategoryPills();
  renderMenuGrid();
  updateCartBadge();
  updateMyOrdersBadge();
  setupEventListeners();
  prefillCheckoutForm();
}

// Event Listeners
function setupEventListeners() {
  // Category selection via delegation
  const categoriesContainer = document.getElementById('categoriesContainer');
  if (categoriesContainer) {
    categoriesContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.category-btn');
      if (btn) {
        activeCategory = btn.dataset.category;
        updateActiveCategoryUI();
        renderMenuGrid();
      }
    });
  }

  // Search Input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderMenuGrid();
    });
  }

  // Sort Selector
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderMenuGrid();
    });
  }

  // Veg Only Toggle
  const vegToggle = document.getElementById('vegToggle');
  if (vegToggle) {
    vegToggle.addEventListener('change', (e) => {
      isVegOnly = e.target.checked;
      renderMenuGrid();
    });
  }

  // Cart Drawer Triggers
  const openCartBtn = document.getElementById('openCartBtn');
  const mobileCartBtn = document.getElementById('mobileCartBtn');
  const closeCartBtn = document.getElementById('closeCartBtn');
  const cartOverlay = document.getElementById('cartOverlay');

  if (openCartBtn) openCartBtn.addEventListener('click', openCartDrawer);
  if (mobileCartBtn) mobileCartBtn.addEventListener('click', openCartDrawer);
  if (closeCartBtn) closeCartBtn.addEventListener('click', closeCartDrawer);
  if (cartOverlay) cartOverlay.addEventListener('click', closeCartDrawer);

  // Clear Cart
  const clearCartBtn = document.getElementById('clearCartBtn');
  if (clearCartBtn) {
    clearCartBtn.addEventListener('click', () => {
      if (cart.length === 0) return;
      if (confirm('Are you sure you want to clear your cart?')) {
        cart = [];
        saveCart();
        renderCartDrawer();
        updateCartBadge();
        renderMenuGrid();
        showToast('Cart cleared', 'info');
      }
    });
  }

  // Apply Coupon
  const applyCouponBtn = document.getElementById('applyCouponBtn');
  if (applyCouponBtn) {
    applyCouponBtn.addEventListener('click', handleApplyCoupon);
  }

  // Checkout Modal Triggers
  const proceedCheckoutBtn = document.getElementById('proceedCheckoutBtn');
  const closeCheckoutBtn = document.getElementById('closeCheckoutBtn');
  const checkoutModalOverlay = document.getElementById('checkoutModalOverlay');

  if (proceedCheckoutBtn) proceedCheckoutBtn.addEventListener('click', openCheckoutModal);
  if (closeCheckoutBtn) closeCheckoutBtn.addEventListener('click', closeCheckoutModal);
  if (checkoutModalOverlay) checkoutModalOverlay.addEventListener('click', closeCheckoutModal);

  // Checkout Form Submission
  const checkoutForm = document.getElementById('checkoutForm');
  if (checkoutForm) {
    checkoutForm.addEventListener('submit', handleCheckoutSubmit);
  }

  // WhatsApp Checkout Button
  const whatsappCheckoutBtn = document.getElementById('whatsappCheckoutBtn');
  if (whatsappCheckoutBtn) {
    whatsappCheckoutBtn.addEventListener('click', handleWhatsAppCheckout);
  }

  // My Orders Modal Triggers
  const openOrdersBtn = document.getElementById('openOrdersBtn');
  const closeOrdersBtn = document.getElementById('closeOrdersBtn');
  const myOrdersModalOverlay = document.getElementById('myOrdersModalOverlay');

  if (openOrdersBtn) openOrdersBtn.addEventListener('click', openOrdersModal);
  if (closeOrdersBtn) closeOrdersBtn.addEventListener('click', closeOrdersModal);
  if (myOrdersModalOverlay) myOrdersModalOverlay.addEventListener('click', closeOrdersModal);

  // Dish Details Modal Controls
  const closeDishModalBtn = document.getElementById('closeDishModalBtn');
  const dishModalOverlay = document.getElementById('dishModalOverlay');

  if (closeDishModalBtn) closeDishModalBtn.addEventListener('click', closeDishModal);
  if (dishModalOverlay) dishModalOverlay.addEventListener('click', closeDishModal);

  // Spice options click handler
  const spiceOptions = document.getElementById('spiceOptions');
  if (spiceOptions) {
    spiceOptions.addEventListener('click', (e) => {
      const chip = e.target.closest('.option-chip');
      if (chip) {
        spiceOptions.querySelectorAll('.option-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
      }
    });
  }

  // Close Order Confirmation Modal
  const closeSuccessModalBtn = document.getElementById('closeSuccessModalBtn');
  if (closeSuccessModalBtn) {
    closeSuccessModalBtn.addEventListener('click', closeSuccessModal);
  }
}

// Render Categories Bar
function renderCategoryPills() {
  const container = document.getElementById('categoriesContainer');
  if (!container) return;

  container.innerHTML = MENU_CATEGORIES.map(cat => {
    const isActive = cat.id === activeCategory;
    return `
      <button 
        data-category="${cat.id}"
        class="category-btn${isActive ? ' active' : ''}"
      >
        <i class="fas ${cat.icon}"></i>
        <span>${cat.name}</span>
      </button>
    `;
  }).join('');
}

function updateActiveCategoryUI() {
  const btns = document.querySelectorAll('.category-btn');
  btns.forEach(btn => {
    const catId = btn.dataset.category;
    const isActive = catId === activeCategory;
    const icon = btn.querySelector('i');
    const cat = MENU_CATEGORIES.find(c => c.id === catId);

    if (isActive) {
      btn.className = 'category-btn active';
    } else {
      btn.className = 'category-btn';
    }
    if (icon && cat) icon.className = `fas ${cat.icon}`;
  });
}

// Filter and Sort Menu Items
function getFilteredMenuItems() {
  return FOOD_ITEMS.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
    const matchesSearch = searchQuery === '' || 
      item.name.toLowerCase().includes(searchQuery) || 
      item.description.toLowerCase().includes(searchQuery);
    const matchesVeg = !isVegOnly || item.isVeg;
    return matchesCategory && matchesSearch && matchesVeg;
  }).sort((a, b) => {
    if (currentSort === 'price-low') return a.price - b.price;
    if (currentSort === 'price-high') return b.price - a.price;
    if (currentSort === 'rating') return b.rating - a.rating;
    return b.reviewsCount - a.reviewsCount; // Default: popular
  });
}

// Render Food Cards Grid
function renderMenuGrid() {
  const grid = document.getElementById('menuGrid');
  const countDisplay = document.getElementById('itemCountDisplay');
  if (!grid) return;

  const filteredItems = getFilteredMenuItems();
  if (countDisplay) {
    countDisplay.textContent = `${filteredItems.length} Item${filteredItems.length !== 1 ? 's' : ''} available`;
  }

  if (filteredItems.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i class="fas fa-search-minus"></i></div>
        <h3>No items found</h3>
        <p>We couldn't find any dish matching your filter. Try something else!</p>
        <button onclick="resetFilters()" class="reset-btn">
          <i class="fas fa-rotate-left"></i> Reset Filters
        </button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filteredItems.map(item => {
    const cartItem = cart.find(c => c.id === item.id);
    const cartQty = cartItem ? cartItem.quantity : 0;

    return `
      <div class="food-card">

        <!-- Image -->
        <div class="card-img-wrap" onclick="openDishModal('${item.id}')" style="cursor:pointer;">
          <img src="${item.image}" alt="${item.name}" loading="lazy" />

          <!-- Veg indicator -->
          <div class="veg-indicator" title="${item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}">
            <div class="veg-indicator-inner ${item.isVeg ? 'veg' : 'nonveg'}"></div>
          </div>

          <!-- Badge -->
          ${item.badge ? `<div class="item-badge">${item.badge}</div>` : ''}

          <!-- Meta chips -->
          <div class="card-meta">
            <div class="meta-chip">
              <i class="fas fa-star"></i>
              <strong>${item.rating}</strong>
              <span style="opacity:0.7;">(${item.reviewsCount})</span>
            </div>
            <div class="meta-chip">
              <i class="fas fa-clock"></i>
              ${item.prepTime}
            </div>
          </div>
        </div>

        <!-- Body -->
        <div class="card-body">
          <h3 class="card-name" onclick="openDishModal('${item.id}')" style="cursor:pointer;">${item.name}</h3>
          <p class="card-desc">${item.description}</p>

          <div class="card-footer">
            <div class="card-price"><span>₹</span>${item.price}</div>

            ${cartQty > 0 ? `
              <div class="qty-control">
                <button class="qty-btn minus" onclick="changeQuantity('${item.id}', -1)" aria-label="Decrease">
                  <i class="fas fa-minus"></i>
                </button>
                <span class="qty-num">${cartQty}</span>
                <button class="qty-btn plus" onclick="changeQuantity('${item.id}', 1)" aria-label="Increase">
                  <i class="fas fa-plus"></i>
                </button>
              </div>
            ` : `
              <button class="add-btn" onclick="addToCart('${item.id}')">
                <i class="fas fa-plus"></i> Add
              </button>
            `}
          </div>
        </div>

      </div>
    `;
  }).join('');
}

function resetFilters() {
  activeCategory = 'all';
  searchQuery = '';
  isVegOnly = false;
  currentSort = 'popular';
  
  const searchInput = document.getElementById('searchInput');
  const sortSelect = document.getElementById('sortSelect');
  const vegToggle = document.getElementById('vegToggle');

  if (searchInput) searchInput.value = '';
  if (sortSelect) sortSelect.value = 'popular';
  if (vegToggle) vegToggle.checked = false;

  updateActiveCategoryUI();
  renderMenuGrid();
}

// Cart Operations
function addToCart(itemId) {
  const foodItem = FOOD_ITEMS.find(i => i.id === itemId);
  if (!foodItem) return;

  const existingIndex = cart.findIndex(c => c.id === itemId);
  if (existingIndex > -1) {
    cart[existingIndex].quantity += 1;
  } else {
    cart.push({
      id: foodItem.id,
      name: foodItem.name,
      price: foodItem.price,
      image: foodItem.image,
      isVeg: foodItem.isVeg,
      quantity: 1
    });
  }

  saveCart();
  updateCartBadge();
  renderMenuGrid();
  renderCartDrawer();
  showToast(`Added ${foodItem.name} to cart!`, 'success');
}

function changeQuantity(itemId, delta) {
  const index = cart.findIndex(c => c.id === itemId);
  if (index === -1) return;

  cart[index].quantity += delta;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
    showToast(`Item removed from cart`, 'info');
  }

  saveCart();
  updateCartBadge();
  renderMenuGrid();
  renderCartDrawer();
}

function removeFromCart(itemId) {
  cart = cart.filter(c => c.id !== itemId);
  saveCart();
  updateCartBadge();
  renderMenuGrid();
  renderCartDrawer();
  showToast('Item removed', 'info');
}

function saveCart() {
  localStorage.setItem('technos_cart', JSON.stringify(cart));
}

// Calculate Bill Totals
function getCartTotals() {
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  let deliveryFee = subtotal > 0 ? 30 : 0; // ₹30 flat delivery charge per menu
  const taxes = Math.round(subtotal * 0.05); // 5% GST

  let discount = 0;
  if (activeCoupon) {
    const coupon = VALID_COUPONS[activeCoupon];
    if (coupon) {
      if (coupon.type === 'percent') {
        discount = Math.round((subtotal * coupon.value) / 100);
      } else if (coupon.type === 'flat') {
        discount = Math.min(subtotal, coupon.value);
      } else if (coupon.type === 'delivery') {
        deliveryFee = 0;
      }
    }
  }

  const grandTotal = Math.max(0, subtotal + deliveryFee + taxes - discount);

  return {
    subtotal,
    deliveryFee,
    taxes,
    discount,
    grandTotal,
    itemCount: cart.reduce((count, i) => count + i.quantity, 0)
  };
}

// Update Header Cart Badges
function updateCartBadge() {
  const totals = getCartTotals();
  const countBadges = document.querySelectorAll('.cart-badge-count');
  const totalBadges = document.querySelectorAll('.cart-badge-total');
  const floatingBar = document.getElementById('mobileFloatingCart');

  countBadges.forEach(badge => {
    badge.textContent = totals.itemCount;
    if (totals.itemCount > 0) {
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  });

  totalBadges.forEach(badge => {
    badge.textContent = `₹${totals.grandTotal}`;
  });

  // Mobile Bottom Floating Cart Bar
  if (floatingBar) {
    if (totals.itemCount > 0) {
      floatingBar.style.display = 'block';
      floatingBar.classList.remove('hidden-bar');
    } else {
      floatingBar.classList.add('hidden-bar');
      setTimeout(() => { if (totals.itemCount === 0) floatingBar.style.display = 'none'; }, 300);
    }
  }
}

// Drawer Open/Close
function openCartDrawer() {
  const drawer = document.getElementById('cartDrawer');
  const overlay = document.getElementById('cartOverlay');
  if (!drawer || !overlay) return;

  renderCartDrawer();
  drawer.classList.remove('translate-x-full');
  drawer.classList.add('translate-x-0');
  overlay.classList.remove('hidden', 'opacity-0');
  overlay.classList.add('opacity-100');
  document.body.style.overflow = 'hidden';
}

function closeCartDrawer() {
  const drawer = document.getElementById('cartDrawer');
  const overlay = document.getElementById('cartOverlay');
  if (!drawer || !overlay) return;

  drawer.classList.add('translate-x-full');
  drawer.classList.remove('translate-x-0');
  overlay.classList.remove('opacity-100');
  overlay.classList.add('opacity-0');

  setTimeout(() => {
    overlay.classList.add('hidden');
    document.body.style.overflow = '';
  }, 300);
}

// Render Slide-Out Cart Drawer
function renderCartDrawer() {
  const cartItemsContainer = document.getElementById('cartItemsContainer');
  const cartBillDetails = document.getElementById('cartBillDetails');
  const cartEmptyState = document.getElementById('cartEmptyState');
  const proceedCheckoutBtn = document.getElementById('proceedCheckoutBtn');

  if (!cartItemsContainer) return;

  const totals = getCartTotals();

  if (cart.length === 0) {
    if (cartEmptyState) cartEmptyState.classList.remove('hidden');
    if (cartItemsContainer) cartItemsContainer.classList.add('hidden');
    if (cartBillDetails) cartBillDetails.style.display = 'none';
    if (proceedCheckoutBtn) proceedCheckoutBtn.disabled = true;
    return;
  }

  if (cartEmptyState) cartEmptyState.classList.add('hidden');
  if (cartItemsContainer) cartItemsContainer.classList.remove('hidden');
  if (cartBillDetails) cartBillDetails.style.display = 'flex';
  if (proceedCheckoutBtn) proceedCheckoutBtn.disabled = false;

  // Render items
  cartItemsContainer.innerHTML = cart.map(item => `
    <div class="cart-item-row">
      <img src="${item.image}" alt="${item.name}" class="cart-item-img" />
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">₹${item.price} × ${item.quantity} = ₹${item.price * item.quantity}</div>
      </div>
      <div class="cart-item-controls">
        <button class="cart-qty-btn minus" onclick="changeQuantity('${item.id}', -1)">
          <i class="fas fa-minus"></i>
        </button>
        <span class="cart-qty-num">${item.quantity}</span>
        <button class="cart-qty-btn plus" onclick="changeQuantity('${item.id}', 1)">
          <i class="fas fa-plus"></i>
        </button>
        <button class="remove-btn" onclick="removeFromCart('${item.id}')" title="Remove">
          <i class="fas fa-trash-alt"></i>
        </button>
      </div>
    </div>
  `).join('');

  // Update Bill Summary inside Cart Drawer
  document.getElementById('drawerSubtotal').textContent = `₹${totals.subtotal}`;
  document.getElementById('drawerTaxes').textContent = `₹${totals.taxes}`;
  
  const deliveryDisplay = document.getElementById('drawerDelivery');
  if (totals.deliveryFee === 0) {
    deliveryDisplay.innerHTML = `<span class="text-emerald-400 font-bold">FREE</span>`;
  } else {
    deliveryDisplay.textContent = `₹${totals.deliveryFee}`;
  }

  const discountRow = document.getElementById('drawerDiscountRow');
  if (totals.discount > 0) {
    discountRow.classList.remove('hidden');
    document.getElementById('drawerDiscount').textContent = `-₹${totals.discount}`;
  } else {
    discountRow.classList.add('hidden');
  }

  document.getElementById('drawerGrandTotal').textContent = `₹${totals.grandTotal}`;
}

// Coupon Handling
function handleApplyCoupon() {
  const couponInput = document.getElementById('couponInput');
  const code = couponInput ? couponInput.value.trim().toUpperCase() : '';

  if (!code) {
    showToast('Please enter a coupon code', 'warning');
    return;
  }

  if (VALID_COUPONS[code]) {
    activeCoupon = code;
    renderCartDrawer();
    updateCartBadge();
    showToast(`Coupon '${code}' applied successfully!`, 'success');
  } else {
    showToast('Invalid coupon code. Try TECHNO10 or WELCOME50', 'error');
  }
}

// Prefill Checkout Form
function prefillCheckoutForm() {
  const nameInput = document.getElementById('checkoutName');
  const phoneInput = document.getElementById('checkoutPhone');
  const addressInput = document.getElementById('checkoutAddress');
  const paymentCodRadio = document.getElementById('paymentCod');

  if (nameInput) nameInput.value = DEFAULT_CHECKOUT_DATA.name;
  if (phoneInput) phoneInput.value = DEFAULT_CHECKOUT_DATA.phone;
  if (addressInput) addressInput.value = DEFAULT_CHECKOUT_DATA.address;
  if (paymentCodRadio) paymentCodRadio.checked = true;
}

// Checkout Modal Open/Close
function openCheckoutModal() {
  if (cart.length === 0) {
    showToast('Your cart is empty!', 'warning');
    return;
  }

  closeCartDrawer();

  const modal = document.getElementById('checkoutModal');
  const overlay = document.getElementById('checkoutModalOverlay');
  if (!modal || !overlay) return;

  // Render Checkout Items Summary
  const totals = getCartTotals();
  const checkoutSummaryItems = document.getElementById('checkoutSummaryItems');
  if (checkoutSummaryItems) {
    checkoutSummaryItems.innerHTML = cart.map(item => `
      <div class="summary-item-row">
        <span style="color:var(--text-mid);">${item.name} <strong style="color:var(--orange);">× ${item.quantity}</strong></span>
        <span style="font-weight:600;">₹${item.price * item.quantity}</span>
      </div>
    `).join('');
  }

  document.getElementById('checkoutGrandTotalDisplay').textContent = `₹${totals.grandTotal}`;

  modal.classList.remove('hidden');
  overlay.classList.remove('hidden');
}

function closeCheckoutModal() {
  const modal = document.getElementById('checkoutModal');
  const overlay = document.getElementById('checkoutModalOverlay');
  if (!modal || !overlay) return;

  setTimeout(() => {
    modal.classList.add('hidden');
    overlay.classList.add('hidden');
  }, 200);
}

// Checkout Form Submission — Pushes order to Firebase Realtime Database
function handleCheckoutSubmit(e) {
  e.preventDefault();

  const name = document.getElementById('checkoutName').value.trim();
  const phone = document.getElementById('checkoutPhone').value.trim();
  const address = document.getElementById('checkoutAddress').value.trim();
  const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked')?.value || 'cod';

  if (!name || !phone || !address) {
    showToast('Please fill out all delivery fields', 'warning');
    return;
  }

  // Disable submit button to prevent double-clicks
  const submitBtn = document.querySelector('#checkoutForm button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Placing Order...';
  }

  const totals = getCartTotals();
  const orderId = 'TK-' + Math.floor(100000 + Math.random() * 900000);
  const now = new Date();

  // Build the order object for Firebase
  const orderData = {
    orderId: orderId,
    customer: {
      name: name,
      phone: phone,
      address: address
    },
    items: cart.map(item => ({
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      isVeg: item.isVeg,
      itemTotal: item.price * item.quantity
    })),
    billing: {
      subtotal: totals.subtotal,
      deliveryCharge: totals.deliveryFee,
      taxes: totals.taxes,
      discount: totals.discount,
      totalAmount: totals.grandTotal
    },
    paymentMethod: paymentMethod.toUpperCase(),
    status: 'New',
    timestamp: now.toISOString(),
    readableTime: now.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      hour12: true
    })
  };

  // Push to Firebase Realtime Database
  pushOrderToFirebase(orderData)
    .then((firebaseKey) => {
      console.log('Order saved with Firebase key:', firebaseKey);

      // Build local order details for success modal display
      const orderDetails = {
        orderId,
        name,
        phone,
        address,
        paymentMethod: paymentMethod.toUpperCase(),
        items: [...cart],
        totals,
        timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      // Clear Cart
      cart = [];
      activeCoupon = null;
      saveCart();
      updateCartBadge();
      renderMenuGrid();

      closeCheckoutModal();
      openSuccessModal(orderDetails);
    })
    .catch((error) => {
      console.error('Firebase order push failed:', error);
      showToast('Order saved locally! (Firebase sync pending)', 'warning');

      // Fallback: still process the order locally even if Firebase fails
      const orderDetails = {
        orderId,
        name,
        phone,
        address,
        paymentMethod: paymentMethod.toUpperCase(),
        items: [...cart],
        totals,
        timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      cart = [];
      activeCoupon = null;
      saveCart();
      updateCartBadge();
      renderMenuGrid();

      closeCheckoutModal();
      openSuccessModal(orderDetails);
    })
    .finally(() => {
      // Re-enable submit button
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Confirm & Place Order (COD)';
      }
    });
}

// Order Confirmation Modal
function openSuccessModal(orderDetails) {
  const modal = document.getElementById('successModal');
  if (!modal) return;

  document.getElementById('successOrderId').textContent = `#${orderDetails.orderId}`;
  document.getElementById('successCustomerName').textContent = orderDetails.name;
  document.getElementById('successCustomerPhone').textContent = orderDetails.phone;
  document.getElementById('successCustomerAddress').textContent = orderDetails.address;
  document.getElementById('successPaymentMethod').textContent = orderDetails.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : orderDetails.paymentMethod;
  document.getElementById('successTotalAmount').textContent = `₹${orderDetails.totals.grandTotal}`;

  modal.classList.remove('hidden');
  showToast('🎉 Order placed successfully!', 'success');
}

// Save order to LocalStorage history
function saveOrderToHistory(orderData) {
  myOrders.unshift(orderData);
  if (myOrders.length > 20) myOrders = myOrders.slice(0, 20); // Keep last 20 orders
  localStorage.setItem('tenchos_my_orders', JSON.stringify(myOrders));
  updateMyOrdersBadge();
}

function updateMyOrdersBadge() {
  const badge = document.getElementById('ordersBadgeCount');
  if (!badge) return;
  if (myOrders.length > 0) {
    badge.textContent = myOrders.length;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

// My Orders Modal Open/Close
function openOrdersModal() {
  renderMyOrders();
  const modal = document.getElementById('myOrdersModal');
  const overlay = document.getElementById('myOrdersModalOverlay');
  if (modal && overlay) {
    modal.classList.remove('hidden');
    overlay.classList.remove('hidden');
  }
}

function closeOrdersModal() {
  const modal = document.getElementById('myOrdersModal');
  const overlay = document.getElementById('myOrdersModalOverlay');
  if (modal && overlay) {
    modal.classList.add('hidden');
    overlay.classList.add('hidden');
  }
}

function renderMyOrders() {
  const list = document.getElementById('myOrdersList');
  if (!list) return;

  if (myOrders.length === 0) {
    list.innerHTML = `
      <div style="text-align:center;padding:30px 10px;color:var(--text-light);">
        <i class="fas fa-receipt" style="font-size:32px;margin-bottom:10px;opacity:0.5;"></i>
        <p style="font-size:14px;">No past orders found.</p>
        <p style="font-size:12px;">Place an order from our delicious menu!</p>
      </div>
    `;
    return;
  }

  list.innerHTML = myOrders.map(order => {
    const statusClass = (order.status || 'new').toLowerCase().replace(/\s+/g, '');
    const itemsText = (order.items || []).map(i => `${i.name} × ${i.quantity}`).join(', ');

    return `
      <div class="my-order-card">
        <div class="my-order-header">
          <span class="my-order-id">#${order.orderId}</span>
          <span class="my-order-status ${statusClass}">${order.status || 'New'}</span>
        </div>
        <div class="my-order-items">
          <div><strong>Items:</strong> ${itemsText}</div>
          <div style="font-size:11px;color:var(--text-light);"><i class="far fa-clock"></i> ${order.readableTime || order.timestamp || ''}</div>
        </div>
        <div class="my-order-footer">
          <span>Total: ₹${order.billing?.totalAmount || order.totals?.grandTotal || order.total || 0}</span>
          <span style="font-size:11px;color:var(--text-light);font-weight:normal;">${order.paymentMethod || 'COD'}</span>
        </div>
      </div>
    `;
  }).join('');
}

// WhatsApp Direct Checkout Handler
function handleWhatsAppCheckout(e) {
  if (e) e.preventDefault();

  const name = document.getElementById('checkoutName').value.trim();
  const phone = document.getElementById('checkoutPhone').value.trim();
  const address = document.getElementById('checkoutAddress').value.trim();

  if (!name || !phone || !address) {
    showToast('Please fill out your delivery details', 'warning');
    return;
  }

  const totals = getCartTotals();
  const orderId = 'TK-' + Math.floor(100000 + Math.random() * 900000);
  const now = new Date();

  // Format WhatsApp message
  let waText = `*New Order - Tenchos Kitchen*\n`;
  waText += `*Order ID:* #${orderId}\n`;
  waText += `*Customer:* ${name}\n`;
  waText += `*Phone:* ${phone}\n`;
  waText += `*Address:* ${address}\n\n`;
  waText += `*Items Ordered:*\n`;

  cart.forEach(item => {
    waText += `• ${item.name} x ${item.quantity} - ₹${item.price * item.quantity}\n`;
  });

  waText += `\n*Item Subtotal:* ₹${totals.subtotal}\n`;
  waText += `*Delivery Fee:* ₹${totals.deliveryFee}\n`;
  if (totals.discount > 0) waText += `*Discount:* -₹${totals.discount}\n`;
  waText += `*Grand Total:* ₹${totals.grandTotal} (COD)\n\n`;
  waText += `Please confirm my order!`;

  // Build local order object
  const orderData = {
    orderId,
    customer: { name, phone, address },
    name, phone, address,
    items: [...cart],
    billing: { subtotal: totals.subtotal, deliveryCharge: totals.deliveryFee, totalAmount: totals.grandTotal },
    paymentMethod: 'WHATSAPP COD',
    status: 'New',
    timestamp: now.toISOString(),
    readableTime: now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', hour12: true })
  };

  // Push to Firebase (non-blocking)
  if (typeof pushOrderToFirebase === 'function') {
    pushOrderToFirebase(orderData).catch(err => console.warn('Firebase sync failed:', err));
  }

  // Save to history & clear cart
  saveOrderToHistory(orderData);
  cart = [];
  activeCoupon = null;
  saveCart();
  updateCartBadge();
  renderMenuGrid();
  closeCheckoutModal();

  // Open WhatsApp Web/App
  const waUrl = `https://wa.me/917566593793?text=${encodeURIComponent(waText)}`;
  window.open(waUrl, '_blank');
  showToast('Opening WhatsApp with your order!', 'success');
}

// Dish Details Modal
function openDishModal(itemId) {
  const item = FOOD_ITEMS.find(i => i.id === itemId);
  if (!item) return;

  selectedDishId = itemId;
  document.getElementById('dishModalTitle').textContent = item.name;
  document.getElementById('dishModalImg').src = item.image;
  document.getElementById('dishModalCategory').textContent = `${item.isVeg ? '🥬 Veg' : '🍗 Non-Veg'} · ${item.prepTime}`;
  document.getElementById('dishModalPrice').textContent = `₹${item.price}`;
  document.getElementById('dishModalDesc').textContent = item.description;

  const addBtn = document.getElementById('dishModalAddBtn');
  if (addBtn) {
    addBtn.onclick = () => {
      const activeSpice = document.querySelector('#spiceOptions .option-chip.active')?.dataset.spice || 'Normal';
      addToCart(itemId);
      if (activeSpice !== 'Normal') {
        showToast(`Added ${item.name} (${activeSpice})`, 'success');
      }
      closeDishModal();
    };
  }

  const modal = document.getElementById('dishDetailsModal');
  const overlay = document.getElementById('dishModalOverlay');
  if (modal && overlay) {
    modal.classList.remove('hidden');
    overlay.classList.remove('hidden');
  }
}

function closeDishModal() {
  const modal = document.getElementById('dishDetailsModal');
  const overlay = document.getElementById('dishModalOverlay');
  if (modal && overlay) {
    modal.classList.add('hidden');
    overlay.classList.add('hidden');
  }
}

// Also hook saveOrderToHistory inside handleCheckoutSubmit
const originalHandleCheckoutSubmit = handleCheckoutSubmit;
handleCheckoutSubmit = function(e) {
  const name = document.getElementById('checkoutName').value.trim();
  const phone = document.getElementById('checkoutPhone').value.trim();
  const address = document.getElementById('checkoutAddress').value.trim();
  if (name && phone && address) {
    const totals = getCartTotals();
    const orderId = 'TK-' + Math.floor(100000 + Math.random() * 900000);
    const now = new Date();
    saveOrderToHistory({
      orderId,
      customer: { name, phone, address },
      name, phone, address,
      items: [...cart],
      billing: { totalAmount: totals.grandTotal },
      paymentMethod: 'COD',
      status: 'New',
      timestamp: now.toISOString(),
      readableTime: now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', hour12: true })
    });
  }
  return originalHandleCheckoutSubmit(e);
};
