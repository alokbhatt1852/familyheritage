import { db, auth } from './firebase';
import { collection, getDocs, doc, deleteDoc } from 'firebase/firestore';

export async function cleanupDuplicateMyFamily() {
    const currentUser = auth.currentUser;
    if (!currentUser) {
        console.error("No user logged in.");
        return;
    }

    const uid = currentUser.uid;
    console.log('Scanning for duplicate groups for user:', uid);

    try {
        const snapshot = await getDocs(collection(db, 'familyGroups'));
        const myGroups = [];
        snapshot.forEach(docSnap => {
            const data = docSnap.data();
            if (data.members && data.members[uid] && data.name === 'My Family') {
                myGroups.push({ id: docSnap.id, ...data });
            }
        });

        if (myGroups.length <= 1) {
            console.log("No duplicate 'My Family' groups found. Everything is clean!");
            return;
        }

        console.log(`Found ${myGroups.length} 'My Family' groups. Figuring out which one to keep...`);

        // Check which group actually has the family members assigned to it
        const membersSnap = await getDocs(collection(db, 'familyMembers'));
        const groupMemberCounts = {};
        myGroups.forEach(g => { groupMemberCounts[g.id] = 0; });

        membersSnap.forEach(mSnap => {
            const m = mSnap.data();
            if (m.groupId && groupMemberCounts[m.groupId] !== undefined) {
                groupMemberCounts[m.groupId]++;
            }
        });

        console.log("Member counts per group:", groupMemberCounts);

        // Sort groups: keep the one with the most members first. If equal, keep the oldest one.
        myGroups.sort((a, b) => {
            const countDiff = groupMemberCounts[b.id] - groupMemberCounts[a.id];
            if (countDiff !== 0) return countDiff;
            const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return timeA - timeB;
        });

        const groupToKeep = myGroups[0];
        console.log("✅ Keeping the primary group:", groupToKeep.id, `(${groupMemberCounts[groupToKeep.id]} members)`);

        const groupsToDelete = myGroups.slice(1);

        for (const g of groupsToDelete) {
            console.log(`🗑️ Deleting duplicate empty group: ${g.id}`);
            await deleteDoc(doc(db, 'familyGroups', g.id));
        }

        console.log("Cleanup complete! Please refresh the page.");
        return true;
    } catch (err) {
        console.error('Cleanup failed:', err);
    }
}
