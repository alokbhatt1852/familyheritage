import { db } from './firebase';
import {
    collection,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    getDoc,
    getDocs,
    query,
    where,
    serverTimestamp
} from 'firebase/firestore';

const COLLECTION_NAME = 'familyMembers';

/**
 * Gets the current spouse ID from a member's spouses array.
 * Also supports legacy spouseId field for backward compatibility.
 */
export function getCurrentSpouseId(member) {
    if (!member) return '';
    // New format: spouses array
    if (member.spouses && Array.isArray(member.spouses)) {
        const current = member.spouses.find(s => s.status === 'current');
        return current?.id || '';
    }
    // Legacy format: single spouseId
    return member.spouseId || '';
}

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

/**
 * Deletes a member and cleans up all bidirectional references:
 * - Removes this member from all spouses' spouses[] arrays
 * - Clears fatherId/motherId on any children that reference this member
 */
export async function deleteMember(id) {
    // Fetch all members to find references
    const allMembers = await getAllMembers();
    const member = allMembers.find(m => m.id === id);

    if (member) {
        // Clean up spouse references (new spouses array format)
        if (member.spouses && Array.isArray(member.spouses)) {
            for (const spouseEntry of member.spouses) {
                const spouse = allMembers.find(m => m.id === spouseEntry.id);
                if (spouse && spouse.spouses && Array.isArray(spouse.spouses)) {
                    const updatedSpouses = spouse.spouses.filter(s => s.id !== id);
                    await updateDoc(doc(db, COLLECTION_NAME, spouseEntry.id), { spouses: updatedSpouses });
                }
            }
        }
        // Legacy: clean up old spouseId field
        else if (member.spouseId) {
            const spouse = allMembers.find(m => m.id === member.spouseId);
            if (spouse && spouse.spouseId === id) {
                await updateDoc(doc(db, COLLECTION_NAME, member.spouseId), { spouseId: '' });
            }
        }

        // Clear children's parent references
        const children = allMembers.filter(m => m.fatherId === id || m.motherId === id);
        for (const child of children) {
            const updates = {};
            if (child.fatherId === id) updates.fatherId = '';
            if (child.motherId === id) updates.motherId = '';
            await updateDoc(doc(db, COLLECTION_NAME, child.id), updates);
        }
    }

    // Delete the member document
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

/**
 * Get all family members, optionally scoped to a group.
 * @param {string} [groupId] - If provided, only returns members with this groupId.
 */
export async function getAllMembers(groupId) {
    let queryRef;
    if (groupId) {
        queryRef = query(collection(db, COLLECTION_NAME), where('groupId', '==', groupId));
    } else {
        queryRef = collection(db, COLLECTION_NAME);
    }
    const querySnapshot = await getDocs(queryRef);
    const members = [];
    querySnapshot.forEach((d) => {
        members.push({ id: d.id, ...d.data() });
    });
    return members;
}
