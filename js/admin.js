// ============================================================
// Tenchos Kitchen — Admin Dashboard Logic
// Real-time Firebase order management with Kanban board
// ============================================================

// ─────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────
const ADMIN_PASSWORD = 'tenchos@2026';  // Change this to your desired admin password
const STATUS_FLOW = ['New', 'Preparing', 'Out for Delivery', 'Delivered'];
const STATUS_COLORS = {
  'New':              { bg: 'orange', icon: 'fa-bell',        nextLabel: 'Start Preparing',  nextIcon: 'fa-fire-burner' },
  'Preparing':        { bg: 'blue',   icon: 'fa-fire-burner', nextLabel: 'Send for Delivery', nextIcon: 'fa-motorcycle' },
  'Out for Delivery': { bg: 'purple', icon: 'fa-motorcycle',  nextLabel: 'Mark Delivered',    nextIcon: 'fa-circle-check' },
  'Delivered':        { bg: 'emerald',icon: 'fa-circle-check', nextLabel: null,               nextIcon: null }
};

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────
let allOrders = {};        // Keyed by Firebase push key
let soundEnabled = true;
let isFirstLoad = true;    // Suppress chime on initial data load
let knownOrderKeys = new Set(); // Track known keys to detect truly new orders

// ─────────────────────────────────────────────
// AUDIO CHIME (generated via Web Audio API)
// ─────────────────────────────────────────────
let audioCtx = null;

function playNewOrderChime() {
  if (!soundEnabled) return;

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Play a pleasant two-tone chime
    const now = audioCtx.currentTime;

    // First note (higher pitch)
    const osc1 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);     // A5
    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc1.connect(gain1);
    gain1.connect(audioCtx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);

    // Second note (even higher, slight delay)
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1174.66, now + 0.15); // D6
    gain2.gain.setValueAtTime(0, now);
    gain2.gain.setValueAtTime(0.3, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.start(now + 0.15);
    osc2.stop(now + 0.6);

    // Third note (highest, completion tone)
    const osc3 = audioCtx.createOscillator();
    const gain3 = audioCtx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(1318.51, now + 0.3);  // E6
    gain3.gain.setValueAtTime(0, now);
    gain3.gain.setValueAtTime(0.25, now + 0.3);
    gain3.gain.exponentialRampToValueAtTime(0.01, now + 0.8);
    osc3.connect(gain3);
    gain3.connect(audioCtx.destination);
    osc3.start(now + 0.3);
    osc3.stop(now + 0.8);

  } catch (e) {
    console.warn('Audio chime failed:', e);
  }
}

// ─────────────────────────────────────────────
// LOGIN SYSTEM
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Check if already authenticated this session
  if (sessionStorage.getItem('tenchos_admin_auth') === 'true') {
    showDashboard();
  }

  // Login form handler
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const pwd = document.getElementById('adminPassword').value;

      if (pwd === ADMIN_PASSWORD) {
        sessionStorage.setItem('tenchos_admin_auth', 'true');
        showDashboard();
      } else {
        document.getElementById('loginError').classList.remove('hidden');
        document.getElementById('adminPassword').value = '';
        document.getElementById('adminPassword').focus();

        // Shake animation
        const card = loginForm.closest('.login-card');
        card.style.animation = 'none';
        card.offsetHeight; // trigger reflow
        card.style.animation = 'shake 0.4s ease';
      }
    });
  }

  // Logout handler
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      sessionStorage.removeItem('tenchos_admin_auth');
      location.reload();
    });
  }

  // Sound toggle
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      const icon = document.getElementById('soundIcon');
      if (soundEnabled) {
        icon.className = 'fas fa-volume-high';
        soundToggleBtn.classList.remove('text-red-400');
        soundToggleBtn.classList.add('text-slate-400');
      } else {
        icon.className = 'fas fa-volume-xmark';
        soundToggleBtn.classList.add('text-red-400');
        soundToggleBtn.classList.remove('text-slate-400');
      }
    });
  }

  // Add shake keyframes dynamically
  const style = document.createElement('style');
  style.textContent = `
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-8px); }
      40% { transform: translateX(8px); }
      60% { transform: translateX(-6px); }
      80% { transform: translateX(6px); }
    }
  `;
  document.head.appendChild(style);
});

function showDashboard() {
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('dashboardScreen').classList.remove('hidden');
  startFirebaseListener();
}

// ─────────────────────────────────────────────
// FIREBASE REAL-TIME LISTENER
// ─────────────────────────────────────────────
function startFirebaseListener() {
  const ordersRef = database.ref('orders');

  // Listen for value changes (real-time sync)
  ordersRef.on('value', (snapshot) => {
    const data = snapshot.val();
    const previousOrders = { ...allOrders };
    allOrders = data || {};

    // Detect genuinely new orders (status === 'New' and key not seen before)
    if (!isFirstLoad) {
      Object.keys(allOrders).forEach(key => {
        if (!knownOrderKeys.has(key) && allOrders[key].status === 'New') {
          // This is a brand new order!
          playNewOrderChime();
          console.log('🔔 New order detected:', allOrders[key].orderId);
        }
      });
    }

    // Update known keys
    knownOrderKeys = new Set(Object.keys(allOrders));

    // After first load, enable new-order detection
    if (isFirstLoad) {
      isFirstLoad = false;
    }

    renderKanbanBoard();
    updateStats();
  });
}

// ─────────────────────────────────────────────
// RENDER KANBAN BOARD
// ─────────────────────────────────────────────
function renderKanbanBoard() {
  const columns = {
    'New': document.getElementById('columnNew'),
    'Preparing': document.getElementById('columnPreparing'),
    'Out for Delivery': document.getElementById('columnDelivery'),
    'Delivered': document.getElementById('columnDelivered')
  };

  // Clear all columns
  Object.values(columns).forEach(col => {
    if (col) col.innerHTML = '';
  });

  // Sort orders by timestamp (newest first for New, oldest first for others)
  const orderEntries = Object.entries(allOrders);

  // Populate each column
  STATUS_FLOW.forEach(status => {
    const col = columns[status];
    if (!col) return;

    const statusOrders = orderEntries
      .filter(([_, order]) => order.status === status)
      .sort((a, b) => {
        // New orders: newest first. Others: oldest first (to prioritize)
        const tA = new Date(a[1].timestamp || 0).getTime();
        const tB = new Date(b[1].timestamp || 0).getTime();
        return status === 'New' ? tB - tA : tA - tB;
      });

    if (statusOrders.length === 0) {
      col.innerHTML = `
        <div class="flex flex-col items-center justify-center py-10 text-slate-600 text-center">
          <i class="fas fa-inbox text-3xl mb-2"></i>
          <p class="text-xs">No orders here</p>
        </div>
      `;
      return;
    }

    statusOrders.forEach(([firebaseKey, order]) => {
      col.innerHTML += buildOrderCard(firebaseKey, order);
    });
  });
}

function buildOrderCard(firebaseKey, order) {
  const config = STATUS_COLORS[order.status] || STATUS_COLORS['New'];
  const color = config.bg;
  const nextStatus = getNextStatus(order.status);
  const nextConfig = nextStatus ? STATUS_COLORS[order.status] : null;

  // Format time nicely
  const orderTime = order.readableTime || formatTimestamp(order.timestamp);

  // Build items list HTML
  const itemsHtml = (order.items || []).map(item =>
    `<div class="flex justify-between text-[11px] py-0.5">
      <span class="text-slate-300">
        <span class="inline-block w-2 h-2 border ${item.isVeg ? 'border-emerald-500' : 'border-red-500'} mr-1 align-middle" style="padding:1px;">
          <span class="block w-1 h-1 rounded-full ${item.isVeg ? 'bg-emerald-500' : 'bg-red-500'} mx-auto"></span>
        </span>
        ${item.name} × ${item.quantity}
      </span>
      <span class="text-slate-400">₹${item.itemTotal || item.price * item.quantity}</span>
    </div>`
  ).join('');

  // Build action button HTML
  let actionBtnHtml = '';
  if (nextConfig && nextConfig.nextLabel) {
    actionBtnHtml = `
      <button
        onclick="moveOrderToNextStatus('${firebaseKey}', '${order.status}')"
        class="w-full mt-3 py-2 rounded-lg bg-${color}-500/20 hover:bg-${color}-500/40 border border-${color}-500/30 text-${color}-400 text-xs font-bold transition-all flex items-center justify-center gap-2"
      >
        <i class="fas ${nextConfig.nextIcon}"></i>
        <span>${nextConfig.nextLabel}</span>
        <i class="fas fa-arrow-right text-[10px]"></i>
      </button>
    `;
  } else {
    actionBtnHtml = `
      <div class="w-full mt-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold text-center flex items-center justify-center gap-2">
        <i class="fas fa-circle-check"></i>
        <span>Completed</span>
      </div>
    `;
  }

    const custName = order.customer?.name || order.name || 'Customer';
    const custPhone = (order.customer?.phone || order.phone || '').replace(/\D/g, '');
    const waText = encodeURIComponent(`Hi ${custName}, regarding your Tenchos Kitchen order #${order.orderId || ''}: `);
    const waLink = custPhone ? `https://wa.me/91${custPhone}?text=${waText}` : '#';

    return `
    <div class="order-card rounded-xl p-4 animate-slide-in ${order.status === 'New' ? 'new-order-pulse' : ''}">
      <!-- Order ID & Time -->
      <div class="flex items-center justify-between mb-2.5">
        <div class="flex items-center gap-2">
          <span class="text-xs font-extrabold text-${color}-400 font-heading">${order.orderId || 'N/A'}</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-${color}-500/20 text-${color}-400 border border-${color}-500/30 font-bold uppercase">${order.paymentMethod || 'COD'}</span>
        </div>
        <div class="flex items-center gap-1">
          <span class="text-[10px] text-slate-500"><i class="far fa-clock mr-1"></i>${orderTime}</span>
          <button onclick="deleteOrder('${firebaseKey}')" class="text-slate-500 hover:text-red-400 text-xs ml-1.5" title="Delete Order">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </div>

      <!-- Customer Info -->
      <div class="space-y-1 mb-3 pb-2.5 border-b border-slate-800/80">
        <div class="flex items-center justify-between text-xs">
          <div class="flex items-center gap-2">
            <i class="fas fa-user text-slate-500 w-3.5 text-center"></i>
            <span class="text-white font-semibold">${custName}</span>
          </div>
          ${custPhone ? `
            <a href="${waLink}" target="_blank" class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1 hover:bg-emerald-500/30 transition-colors">
              <i class="fab fa-whatsapp"></i> Chat
            </a>
          ` : ''}
        </div>
        <div class="flex items-center gap-2 text-xs">
          <i class="fas fa-phone text-slate-500 w-3.5 text-center"></i>
          <a href="tel:${custPhone}" class="text-slate-300 hover:text-orange-400 transition-colors font-mono">${order.customer?.phone || order.phone || 'N/A'}</a>
        </div>
        <div class="flex items-start gap-2 text-xs">
          <i class="fas fa-location-dot text-slate-500 w-3.5 text-center mt-0.5"></i>
          <span class="text-slate-400 leading-tight">${order.customer?.address || order.address || 'N/A'}</span>
        </div>
      </div>

      <!-- Ordered Items -->
      <div class="mb-2">
        <p class="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-1">Items Ordered</p>
        ${itemsHtml}
      </div>

      <!-- Total -->
      <div class="flex justify-between items-center pt-2 border-t border-slate-800/80">
        <span class="text-[10px] text-slate-400 uppercase font-bold">Total</span>
        <span class="text-sm font-extrabold text-${color}-400 font-heading">₹${order.billing?.totalAmount || order.totals?.grandTotal || '0'}</span>
      </div>

      <!-- Action Button -->
      ${actionBtnHtml}
    </div>
  `;
}

function deleteOrder(firebaseKey) {
  if (confirm('Are you sure you want to delete this order?')) {
    database.ref('orders/' + firebaseKey).remove()
      .then(() => console.log('Order deleted:', firebaseKey))
      .catch(err => alert('Failed to delete order'));
  }
}

// ─────────────────────────────────────────────
// STATUS TRANSITIONS
// ─────────────────────────────────────────────
function getNextStatus(currentStatus) {
  const idx = STATUS_FLOW.indexOf(currentStatus);
  if (idx === -1 || idx >= STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

function moveOrderToNextStatus(firebaseKey, currentStatus) {
  const nextStatus = getNextStatus(currentStatus);
  if (!nextStatus) return;

  // Update in Firebase
  database.ref('orders/' + firebaseKey).update({
    status: nextStatus,
    [`statusUpdatedAt_${nextStatus.replace(/\s+/g, '_')}`]: new Date().toISOString()
  })
  .then(() => {
    console.log(`✅ Order ${firebaseKey} moved to "${nextStatus}"`);
  })
  .catch((error) => {
    console.error('❌ Failed to update order status:', error);
    alert('Failed to update order. Check Firebase connection.');
  });
}

// ─────────────────────────────────────────────
// UPDATE STATS
// ─────────────────────────────────────────────
function updateStats() {
  const counts = { 'New': 0, 'Preparing': 0, 'Out for Delivery': 0, 'Delivered': 0 };
  const orders = Object.values(allOrders);

  orders.forEach(order => {
    if (counts.hasOwnProperty(order.status)) {
      counts[order.status]++;
    }
  });

  // Update stat cards
  document.getElementById('statNew').textContent = counts['New'];
  document.getElementById('statPreparing').textContent = counts['Preparing'];
  document.getElementById('statDelivery').textContent = counts['Out for Delivery'];
  document.getElementById('statDelivered').textContent = counts['Delivered'];

  // Update column badges
  document.getElementById('countNew').textContent = counts['New'];
  document.getElementById('countPreparing').textContent = counts['Preparing'];
  document.getElementById('countDelivery').textContent = counts['Out for Delivery'];
  document.getElementById('countDelivered').textContent = counts['Delivered'];

  // Update total
  document.getElementById('totalOrdersCount').textContent = orders.length;

  // Update page title with new order count
  if (counts['New'] > 0) {
    document.title = `(${counts['New']} New) Admin | Tenchos Kitchen`;
  } else {
    document.title = 'Admin Dashboard | Tenchos Kitchen';
  }
}

// ─────────────────────────────────────────────
// HELPER
// ─────────────────────────────────────────────
function formatTimestamp(isoString) {
  if (!isoString) return 'N/A';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return isoString;
  }
}
