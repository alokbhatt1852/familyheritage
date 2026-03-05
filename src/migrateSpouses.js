import { db } from './firebase';
import { collection, getDocs, doc, updateDoc, deleteField } from 'firebase/firestore';

export async function migrateSpouses() {
    console.log('Starting spouse migration...');
    try {
        const querySnapshot = await getDocs(collection(db, 'familyMembers'));

        let migratedCount = 0;

        for (const docSnap of querySnapshot.docs) {
            const data = docSnap.data();

            // Look for old string spouseId format
            if (data.spouseId && typeof data.spouseId === 'string' && data.spouseId.trim() !== '') {
                const spouses = [{
                    id: data.spouseId,
                    status: 'current',
                    marriageDate: '',
                    divorceDate: ''
                }];

                // Set the new spouses array and delete the old spouseId field
                await updateDoc(doc(db, 'familyMembers', docSnap.id), {
                    spouses: spouses,
                    spouseId: deleteField()
                });

                migratedCount++;
                console.log(`Migrated member ${docSnap.id}`);
            }
        }

        console.log(`Migration complete. Migrated ${migratedCount} members.`);
        return migratedCount;
    } catch (err) {
        console.error('Migration failed:', err);
    }
}
