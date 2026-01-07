
import { PubSub } from "@google-cloud/pubsub";

let pubsub = null;

function ensurePubSub(){
  if(!process.env.GCP_PROJECT_ID || !process.env.GCP_TOPIC) return null;
  if(!pubsub) {
    try{
      pubsub = new PubSub({ projectId: process.env.GCP_PROJECT_ID });
    }catch(e){
      return null;
    }
  }
  return pubsub;
}

export async function publishRealtime(msg){
  const pub = ensurePubSub();
  if(!pub) return;
  try{
    await pub.topic(process.env.GCP_TOPIC)
      .publishMessage({ data: Buffer.from(JSON.stringify(msg)) });
  }catch(e){
    console.error('GCP publish failed:', e.message);
  }
}
