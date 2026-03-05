import { db } from './firebase';
import {
    collection,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    getDoc,
    getDocs,
    serverTimestamp
} from 'firebase/firestore';

const COLLECTION_NAME = 'familyMembers';

export async function addMember(data) {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
        ...data,
        createdAt: serverTimestamp()
    });
    return docRef.id;
}

export async function updateMember(id, data) {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
        ...data,
        updatedAt: serverTimestamp()
    });
}

export async function deleteMember(id) {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
}

export async function getMember(id) {
    const docRef = doc(db, COLLECTION_NAME, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
}

export async function getAllMembers() {
    const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
    const members = [];
    querySnapshot.forEach((doc) => {
        members.push({ id: doc.id, ...doc.data() });
    });
    return members;
}
