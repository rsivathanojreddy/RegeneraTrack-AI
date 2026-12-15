const admin = require('firebase-admin');

// IMPORTANT: This script requires a Firebase Admin SDK service account key.
// Generate one from the Firebase Console: Project Settings > Service Accounts > Generate New Private Key
// Save it as 'serviceAccountKey.json' in the same directory as this script.

const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const uid = process.argv[2];

if (!uid) {
  console.error("Please provide the User ID (UID) as an argument.");
  console.error("Usage: node setAdminClaim.js <UID>");
  process.exit(1);
}

async function setAdmin() {
  try {
    // 1. Set the custom claim securely via Admin SDK
    await admin.auth().setCustomUserClaims(uid, { admin: true });
    
    // 2. Update the user's Firestore profile to reflect the admin role
    const db = admin.firestore();
    await db.collection("users").doc(uid).set({
      role: "admin"
    }, { merge: true });

    console.log(`Success! Admin claim and role successfully granted to user: ${uid}`);
    console.log("The user will need to sign out and sign back in for the token to refresh.");
    process.exit(0);
  } catch (error) {
    console.error("Error setting admin claim:", error);
    process.exit(1);
  }
}

setAdmin();
