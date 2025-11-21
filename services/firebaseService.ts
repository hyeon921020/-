
import { initializeApp, getApps, getApp, deleteApp, FirebaseApp } from 'firebase/app';
import { getFirestore, collection, onSnapshot, setDoc, doc, Firestore, query, orderBy } from 'firebase/firestore';
import { FirebaseConfig, OrderRequest } from '../types';

let app: FirebaseApp | undefined;
let db: Firestore | undefined;

export const initializeFirebase = async (config: FirebaseConfig): Promise<{ success: boolean; error?: string }> => {
  try {
    // If an app is already initialized, delete it to allow re-configuration
    if (getApps().length > 0) {
      try {
        const currentApp = getApp();
        await deleteApp(currentApp);
      } catch (e) {
        console.warn("Error deleting existing app during re-init:", e);
        // Continue anyway, sometimes deleteApp fails if already processing
      }
    }
    
    app = initializeApp(config);
    db = getFirestore(app);
    return { success: true };
  } catch (error: any) {
    console.error("Firebase Initialization Error:", error);
    return { success: false, error: error.message || "알 수 없는 오류가 발생했습니다." };
  }
};

export const subscribeToRequests = (callback: (requests: OrderRequest[]) => void) => {
  if (!db) return () => {};

  const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'));
  
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as OrderRequest[];
    callback(requests);
  }, (error) => {
    console.error("Firestore Subscription Error:", error);
  });

  return unsubscribe;
};

export const saveRequestToCloud = async (request: OrderRequest) => {
  if (!db) return;
  try {
    await setDoc(doc(db, 'requests', request.id), request);
  } catch (error) {
    console.error("Error saving request:", error);
    throw error;
  }
};

export const updateRequestStatusInCloud = async (id: string, request: Partial<OrderRequest>) => {
  if (!db) return;
  try {
    // In Firestore, setDoc with merge: true acts like update
    await setDoc(doc(db, 'requests', id), request, { merge: true });
  } catch (error) {
    console.error("Error updating request:", error);
    throw error;
  }
};

export const bulkUploadToCloud = async (requests: OrderRequest[]) => {
  if (!db) return;
  const batchPromises = requests.map(req => 
    setDoc(doc(db, 'requests', req.id), req)
  );
  await Promise.all(batchPromises);
};
