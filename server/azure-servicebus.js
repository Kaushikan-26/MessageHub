
import { Firestore } from "@google-cloud/firestore";

let db = null;
let firestoreReady = false;

function getFirestore(){
  if(db) return db;
  if(!process.env.GCP_PROJECT_ID) return null;
  try{
    db = new Firestore({ projectId: process.env.GCP_PROJECT_ID });
    firestoreReady = true;
    return db;
  }catch(e){
    console.warn('Firestore initialization failed:', e.message);
    return null;
  }
}

export async function enqueueOffline(msg){
  if(!firestoreReady && !process.env.GCP_PROJECT_ID) return;
  
  try{
    const firestore = getFirestore();
    if(!firestore) return;
    
    await firestore.collection('offline-messages').add({
      ...msg,
      createdAt: new Date(),
      delivered: false
    });
    console.log(`Message queued for ${msg.to}`);
  }catch(e){
    console.error('Firestore queue failed:', e.message);
  }
}

export function startReceiver(onMessage){
  if(!process.env.GCP_PROJECT_ID) return;
  
  try{
    const firestore = getFirestore();
    if(!firestore) return;
    
    firestore.collection('offline-messages')
      .where('delivered', '==', false)
      .onSnapshot(async (snapshot) => {
        for(const doc of snapshot.docs){
          try{
            await onMessage(doc.data());
            await doc.ref.update({ delivered: true });
            console.log(`Offline message delivered: ${doc.id}`);
          }catch(e){
            console.error('Error delivering offline message:', e.message);
          }
        }
      }, (error) => {
        console.warn('Firestore listener error:', error.message);
      });
  }catch(e){
    console.warn('Firestore receiver startup failed:', e.message);
  }
}
