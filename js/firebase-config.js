// ============================================================
// Firebase Configuration for Tenchos Kitchen
// ============================================================
// IMPORTANT: Replace the placeholder values below with your
// actual Firebase project credentials from:
// https://console.firebase.google.com → Project Settings → General → Your apps → Web app
// ============================================================

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Get a reference to the Realtime Database
const database = firebase.database();

// Reference to the 'orders' node in the database
const ordersRef = database.ref('orders');

/**
 * Push a new order to Firebase Realtime Database.
 * @param {Object} orderData - The complete order object.
 * @returns {Promise<string>} - Resolves with the Firebase-generated push key.
 */
function pushOrderToFirebase(orderData) {
  return new Promise((resolve, reject) => {
    const newOrderRef = ordersRef.push();
    newOrderRef.set(orderData)
      .then(() => {
        console.log('✅ Order pushed to Firebase:', newOrderRef.key);
        resolve(newOrderRef.key);
      })
      .catch((error) => {
        console.error('❌ Firebase push failed:', error);
        reject(error);
      });
  });
}
