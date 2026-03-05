import { db } from './firebase';
import {
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    limit as firestoreLimit,
    serverTimestamp
} from 'firebase/firestore';

const GROUPS_COLLECTION = 'familyGroups';
const ACTIVITY_SUBCOLLECTION = 'activityLog';

/**
 * Log an activity entry for a group.
 * @param {string} groupId
 * @param {object} entry - { action, targetName, performedBy, details? }
 *   action: 'member_added' | 'member_edited' | 'member_deleted' | 'invite_sent' | 'collaborator_joined' | 'role_changed' | 'collaborator_removed'
 */
export async function logActivity(groupId, { action, targetName, performedBy, details = '' }) {
    if (!groupId) return;

    const activityRef = collection(db, GROUPS_COLLECTION, groupId, ACTIVITY_SUBCOLLECTION);
    await addDoc(activityRef, {
        action,
        targetName,
        performedBy,
        details,
        timestamp: serverTimestamp()
    });
}

/**
 * Get recent activity entries for a group, ordered by newest first.
 * @param {string} groupId
 * @param {number} count - max entries to return (default 20)
 */
export async function getRecentActivity(groupId, count = 20) {
    if (!groupId) return [];

    const activityRef = collection(db, GROUPS_COLLECTION, groupId, ACTIVITY_SUBCOLLECTION);
    const q = query(activityRef, orderBy('timestamp', 'desc'), firestoreLimit(count));
    const snapshot = await getDocs(q);

    const entries = [];
    snapshot.forEach((docSnap) => {
        entries.push({ id: docSnap.id, ...docSnap.data() });
    });
    return entries;
}
