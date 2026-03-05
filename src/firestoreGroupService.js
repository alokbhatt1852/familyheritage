import { db } from './firebase';
import {
    collection,
    doc,
    addDoc,
    updateDoc,
    deleteField,
    getDoc,
    getDocs,
    query,
    where,
    serverTimestamp
} from 'firebase/firestore';

const GROUPS_COLLECTION = 'familyGroups';
const INVITES_SUBCOLLECTION = 'invites';

/**
 * Create a new family group with the given user as owner.
 * Returns the new group's document ID.
 */
export async function createGroup(name, user) {
    const docRef = await addDoc(collection(db, GROUPS_COLLECTION), {
        name,
        ownerId: user.uid,
        ownerEmail: user.email,
        createdAt: serverTimestamp(),
        members: {
            [user.uid]: 'owner'
        },
        memberEmails: {
            [user.uid]: user.email
        }
    });
    return docRef.id;
}

/**
 * Get all groups that a user belongs to (by UID).
 * Queries where members.{uid} exists by checking for known role values.
 */
export async function getUserGroups(uid) {
    // Firestore doesn't support "field exists" on map keys natively,
    // so we fetch all groups and filter client-side.
    // For small-scale apps this is fine; for large scale, use a membersList array.
    const snapshot = await getDocs(collection(db, GROUPS_COLLECTION));
    const groups = [];
    snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.members && data.members[uid]) {
            groups.push({ id: docSnap.id, ...data });
        }
    });
    return groups;
}

/**
 * Get a single group by ID.
 */
export async function getGroupById(groupId) {
    const docRef = doc(db, GROUPS_COLLECTION, groupId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
}

/**
 * Invite a member by email to a group with a given role.
 */
export async function inviteMember(groupId, email, role, invitedByEmail) {
    const normalizedEmail = email.toLowerCase().trim();

    // Check if already invited
    const invitesRef = collection(db, GROUPS_COLLECTION, groupId, INVITES_SUBCOLLECTION);
    const q = query(invitesRef, where('email', '==', normalizedEmail), where('status', '==', 'pending'));
    const existing = await getDocs(q);
    if (!existing.empty) {
        throw new Error('This email has already been invited.');
    }

    // Check if already a member
    const group = await getGroupById(groupId);
    if (group && group.memberEmails) {
        const currentEmails = Object.values(group.memberEmails).map(e => e.toLowerCase());
        if (currentEmails.includes(normalizedEmail)) {
            throw new Error('This person is already a member of the group.');
        }
    }

    const docRef = await addDoc(invitesRef, {
        email: normalizedEmail,
        role,
        invitedBy: invitedByEmail,
        createdAt: serverTimestamp(),
        status: 'pending'
    });
    return docRef.id;
}

/**
 * Get pending invites for a given email across all groups.
 */
export async function getPendingInvites(email) {
    const normalizedEmail = email.toLowerCase().trim();
    const groupsSnapshot = await getDocs(collection(db, GROUPS_COLLECTION));
    const pendingInvites = [];

    for (const groupDoc of groupsSnapshot.docs) {
        const invitesRef = collection(db, GROUPS_COLLECTION, groupDoc.id, INVITES_SUBCOLLECTION);
        const q = query(invitesRef, where('email', '==', normalizedEmail), where('status', '==', 'pending'));
        const invitesSnapshot = await getDocs(q);

        invitesSnapshot.forEach((inviteDoc) => {
            pendingInvites.push({
                inviteId: inviteDoc.id,
                groupId: groupDoc.id,
                groupName: groupDoc.data().name,
                ...inviteDoc.data()
            });
        });
    }

    return pendingInvites;
}

/**
 * Accept an invite: mark it as accepted and add the user to the group's members map.
 */
export async function acceptInvite(groupId, inviteId, user) {
    // Update invite status
    const inviteRef = doc(db, GROUPS_COLLECTION, groupId, INVITES_SUBCOLLECTION, inviteId);
    await updateDoc(inviteRef, { status: 'accepted' });

    // Add user to group members
    const groupRef = doc(db, GROUPS_COLLECTION, groupId);
    const inviteSnap = await getDoc(inviteRef);
    const role = inviteSnap.exists() ? inviteSnap.data().role : 'viewer';

    await updateDoc(groupRef, {
        [`members.${user.uid}`]: role,
        [`memberEmails.${user.uid}`]: user.email
    });
}

/**
 * Update a member's role within a group.
 */
export async function updateMemberRole(groupId, uid, newRole) {
    const groupRef = doc(db, GROUPS_COLLECTION, groupId);
    await updateDoc(groupRef, {
        [`members.${uid}`]: newRole
    });
}

/**
 * Remove a member from a group.
 */
export async function removeMember(groupId, uid) {
    const groupRef = doc(db, GROUPS_COLLECTION, groupId);
    await updateDoc(groupRef, {
        [`members.${uid}`]: deleteField(),
        [`memberEmails.${uid}`]: deleteField()
    });
}

/**
 * Get pending invites for a specific group.
 */
export async function getGroupInvites(groupId) {
    const invitesRef = collection(db, GROUPS_COLLECTION, groupId, INVITES_SUBCOLLECTION);
    const q = query(invitesRef, where('status', '==', 'pending'));
    const snapshot = await getDocs(q);
    const invites = [];
    snapshot.forEach((docSnap) => {
        invites.push({ id: docSnap.id, ...docSnap.data() });
    });
    return invites;
}

/**
 * Cancel (delete) a pending invite.
 */
export async function cancelInvite(groupId, inviteId) {
    const inviteRef = doc(db, GROUPS_COLLECTION, groupId, INVITES_SUBCOLLECTION, inviteId);
    await updateDoc(inviteRef, { status: 'cancelled' });
}

/**
 * Reject an invite (called by the invited user).
 */
export async function rejectInvite(groupId, inviteId) {
    const inviteRef = doc(db, GROUPS_COLLECTION, groupId, INVITES_SUBCOLLECTION, inviteId);
    await updateDoc(inviteRef, { status: 'rejected' });
}
