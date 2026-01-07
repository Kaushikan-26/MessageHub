# Cloud Setup Guide

## Option 1: GCP Pub/Sub (Easiest - Free tier available)

### Step 1: Create GCP Project
```bash
gcloud projects create my-chat-app
gcloud config set project my-chat-app
```

### Step 2: Enable Pub/Sub API
```bash
gcloud services enable pubsub.googleapis.com
```

### Step 3: Create Topic & Subscription
```bash
gcloud pubsub topics create chat-messages
gcloud pubsub subscriptions create chat-messages-subscription --topic=chat-messages
```

### Step 4: Create Service Account
```bash
gcloud iam service-accounts create chat-app
gcloud projects add-iam-policy-binding my-chat-app \
  --member=serviceAccount:chat-app@my-chat-app.iam.gserviceaccount.com \
  --role=roles/pubsub.editor

gcloud iam service-accounts keys create key.json \
  --iam-account=chat-app@my-chat-app.iam.gserviceaccount.com
```

### Step 5: Update .env
```env
GCP_PROJECT_ID=my-chat-app
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription
```

### Step 6: Set Auth
```bash
$env:GOOGLE_APPLICATION_CREDENTIALS = "$(pwd)\key.json"
npm start
```

---

## Option 2: AWS SNS (For notifications)

### Step 1: Create SNS Topic
- Go to https://console.aws.amazon.com/sns
- Click "Create topic"
- Name: `chat-notifications`
- Note the ARN

### Step 2: Create IAM User
- Go to IAM console
- Create user with SNS permissions
- Save Access Key ID and Secret

### Step 3: Update .env
```env
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
```

### Step 4: Restart
```bash
npm start
```

---

## Option 3: Azure Service Bus (For offline queueing)

### Step 1: Create Namespace
- Go to https://portal.azure.com
- Create "Service Bus" resource
- Name: `my-chat-namespace`

### Step 2: Create Queue
- In namespace, create queue: `offline-messages`

### Step 3: Get Connection String
- Access Policies → RootManageSharedAccessKey → Copy connection string

### Step 4: Update .env
```env
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://my-chat-namespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=xxxxx
AZURE_QUEUE=offline-messages
```

### Step 5: Restart
```bash
npm start
```

---

## Verify It Works

### Test GCP
```bash
gcloud pubsub topics publish chat-messages \
  --message='{"from":"test","to":"alice","text":"Hello"}'
```

### Test AWS SNS
- Create HTTPS subscription pointing to `https://your-domain/sns`
- Publish from AWS Console

### Test Azure
- Send offline message in UI
- Check queue in Azure Portal

---

## Current Status
Your `.env` has placeholder values. Cloud services will **gracefully skip** if not configured. Local messaging works 100%!
