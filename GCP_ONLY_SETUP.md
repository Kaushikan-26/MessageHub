# Google Cloud Only Setup (No AWS/Azure needed)

Use **GCP for everything** - all free tier!

| Feature | GCP Service |
|---------|-------------|
| Real-time messages | Pub/Sub ✅ |
| Offline queue | Firestore ✅ |
| Notifications | Cloud Functions ✅ |

---

## 1. GCP Pub/Sub (Real-time messaging)

### Step 1: Create Free Account & Project
```powershell
# Install: https://cloud.google.com/sdk/docs/install

gcloud projects create my-chat-gcp
gcloud config set project my-chat-gcp
gcloud auth application-default login
```

### Step 2: Enable APIs
```powershell
gcloud services enable pubsub.googleapis.com
gcloud services enable firestore.googleapis.com
```

### Step 3: Create Pub/Sub Topic & Subscription
```powershell
gcloud pubsub topics create chat-messages
gcloud pubsub subscriptions create chat-messages-subscription `
  --topic=chat-messages `
  --ack-deadline=60
```

### Step 4: Create Service Account
```powershell
gcloud iam service-accounts create chat-app
gcloud projects add-iam-policy-binding my-chat-gcp `
  --member=serviceAccount:chat-app@my-chat-gcp.iam.gserviceaccount.com `
  --role=roles/pubsub.editor

gcloud projects add-iam-policy-binding my-chat-gcp `
  --member=serviceAccount:chat-app@my-chat-gcp.iam.gserviceaccount.com `
  --role=roles/datastore.user

gcloud iam service-accounts keys create gcp-key.json `
  --iam-account=chat-app@my-chat-gcp.iam.gserviceaccount.com
```

---

## 2. GCP Firestore (Offline message queue)

### Step 1: Create Firestore Database
```powershell
gcloud firestore databases create --location=us-central1
```

### Step 2: Firestore is now ready to store offline messages!

---

## 3. Update .env for GCP Only

```env
# Server
PORT=3000
SERVER_ID=gcp-server-01

# GCP Pub/Sub (Real-time sync)
GCP_PROJECT_ID=my-chat-gcp
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription

# Don't need AWS or Azure anymore!
AWS_SNS_TOPIC_ARN=
AZURE_SERVICEBUS_CONNECTION=
```

---

## 4. Update Server Code (Use Firestore for offline)

Edit `server/azure-servicebus.js` to use Firestore instead:

```javascript
import { Firestore } from "@google-cloud/firestore";

const db = new Firestore({
  projectId: process.env.GCP_PROJECT_ID
});

export async function enqueueOffline(msg){
  if(!process.env.GCP_PROJECT_ID) return;
  try{
    await db.collection('offline-messages').add({
      ...msg,
      createdAt: new Date(),
      delivered: false
    });
  }catch(e){
    console.error('Firestore queue failed:', e.message);
  }
}

export function startReceiver(onMessage){
  if(!process.env.GCP_PROJECT_ID) return;
  
  db.collection('offline-messages')
    .where('delivered', '==', false)
    .onSnapshot(async (snapshot) => {
      for(const doc of snapshot.docs){
        await onMessage(doc.data());
        await doc.ref.update({ delivered: true });
      }
    });
}
```

---

## 5. Quick Setup Commands (Copy & Paste)

Run all at once in PowerShell:

```powershell
# Step 1: Create project
gcloud projects create my-chat-gcp
gcloud config set project my-chat-gcp
gcloud auth application-default login

# Step 2: Enable APIs
gcloud services enable pubsub.googleapis.com
gcloud services enable firestore.googleapis.com

# Step 3: Create Pub/Sub
gcloud pubsub topics create chat-messages
gcloud pubsub subscriptions create chat-messages-subscription --topic=chat-messages --ack-deadline=60

# Step 4: Create Firestore
gcloud firestore databases create --location=us-central1

# Step 5: Create Service Account
gcloud iam service-accounts create chat-app
gcloud projects add-iam-policy-binding my-chat-gcp --member=serviceAccount:chat-app@my-chat-gcp.iam.gserviceaccount.com --role=roles/pubsub.editor
gcloud projects add-iam-policy-binding my-chat-gcp --member=serviceAccount:chat-app@my-chat-gcp.iam.gserviceaccount.com --role=roles/datastore.user
gcloud iam service-accounts keys create gcp-key.json --iam-account=chat-app@my-chat-gcp.iam.gserviceaccount.com

# Step 6: Set env var
$env:GOOGLE_APPLICATION_CREDENTIALS = "$(pwd)\gcp-key.json"

# Step 7: Start
npm install @google-cloud/firestore
npm start
```

---

## Cost (Monthly)

**$0 - Completely FREE**

- Pub/Sub: 10 GB/month free
- Firestore: 1 GB storage free + 50K reads/month free
- All operations well under free tier

---

## Benefits of GCP Only

✅ One provider = simpler  
✅ One authentication = easier  
✅ Firestore GUI in console = monitor offline messages  
✅ Same free tier as before  
✅ All in one place  

---

## Start Here

1. Run the commands above (create account first)
2. You'll get `gcp-key.json`
3. Update `.env` with your GCP project ID
4. Install Firestore: `npm install @google-cloud/firestore`
5. Run `npm start`

Ready? Let me know when you have the GCP account! 🚀
