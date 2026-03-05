import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getUserGroups, getPendingInvites, acceptInvite, createGroup, getGroupById, rejectInvite } from '../firestoreGroupService';
import { logActivity } from '../activityService';
import { getAllMembers, updateMember } from '../firestoreService';

const GroupContext = createContext();

let isInitializing = false;

export function useGroup() {
    return useContext(GroupContext);
}

export function GroupProvider({ children }) {
    const { currentUser } = useAuth();
    const [activeGroup, setActiveGroup] = useState(null);
    const [userGroups, setUserGroups] = useState([]);
    const [userRole, setUserRole] = useState(null);
    const [loading, setLoading] = useState(true);
    const [needsSetup, setNeedsSetup] = useState(false);
    const [pendingInvites, setPendingInvites] = useState([]);

    const initializeGroup = useCallback(async () => {
        if (!currentUser) {
            setActiveGroup(null);
            setUserGroups([]);
            setUserRole(null);
            setLoading(false);
            setNeedsSetup(false);
            return;
        }

        if (isInitializing) return;
        isInitializing = true;

        try {
            // 1. Fetch pending invites
            const invites = await getPendingInvites(currentUser.email);
            setPendingInvites(invites);

            // 2. Check if user already belongs to any groups
            let groups = await getUserGroups(currentUser.uid);

            // 3. Auto-accept first invite if they have zero groups (first-time user smooth onboarding)
            if (groups.length === 0 && invites.length > 0) {
                const invite = invites[0];
                await acceptInvite(invite.groupId, invite.inviteId, currentUser);
                await logActivity(invite.groupId, {
                    action: 'collaborator_joined',
                    targetName: currentUser.email,
                    performedBy: currentUser.email
                });
                // Refetch groups now that they joined one
                groups = await getUserGroups(currentUser.uid);
                // remove auto-accepted invite from pending list
                setPendingInvites(invites.slice(1));
            }

            if (groups.length > 0) {
                setUserGroups(groups);
                // Load last active group from storage, default to first
                const savedGroupId = localStorage.getItem(`activeGroup_${currentUser.uid}`);
                let groupToLoad = groups.find(g => g.id === savedGroupId) || groups[0];

                setActiveGroup(groupToLoad);
                setUserRole(groupToLoad.members[currentUser.uid]);
                setNeedsSetup(false);
                setLoading(false);
                return;
            }

            // 4. No groups AND no invites — check if there are orphaned members to migrate
            const allMembers = await getAllMembers();
            if (allMembers.length > 0) {
                // Auto-create group and migrate existing data
                const groupId = await createGroup('My Family', currentUser);
                // Backfill all existing members with groupId
                for (const member of allMembers) {
                    if (!member.groupId) {
                        await updateMember(member.id, { groupId });
                    }
                }
                const group = await getGroupById(groupId);
                setUserGroups([group]);
                setActiveGroup(group);
                setUserRole('owner');
                setNeedsSetup(false);
            } else {
                // Brand new user with no data — needs to create a group
                setNeedsSetup(true);
            }
        } catch (err) {
            console.error('Failed to initialize group:', err);
        } finally {
            setLoading(false);
            isInitializing = false;
        }
    }, [currentUser]);

    useEffect(() => {
        initializeGroup();
    }, [initializeGroup]);

    /**
     * Create a new group for a first-time user.
     */
    async function handleCreateGroup(name) {
        if (!currentUser) return;
        try {
            const groupId = await createGroup(name, currentUser);
            const group = await getGroupById(groupId);
            setUserGroups([group]);
            setActiveGroup(group);
            setUserRole('owner');
            setNeedsSetup(false);
        } catch (err) {
            console.error('Failed to create group:', err);
            throw err;
        }
    }

    /**
     * Refresh the active group data from Firestore.
     */
    async function refreshGroup() {
        if (!activeGroup) return;
        try {
            const group = await getGroupById(activeGroup.id);
            setActiveGroup(group);
            if (group && currentUser) {
                setUserRole(group.members[currentUser.uid]);
            }
        } catch (err) {
            console.error('Failed to refresh group:', err);
        }
    }

    /**
     * Switch the active group from the user's groups list
     */
    function switchGroup(groupId) {
        const group = userGroups.find(g => g.id === groupId);
        if (group && currentUser) {
            setActiveGroup(group);
            setUserRole(group.members[currentUser.uid]);
            localStorage.setItem(`activeGroup_${currentUser.uid}`, groupId);
        }
    }

    /**
     * Accept a pending invite manually
     */
    async function handleAcceptInvite(inviteId, groupId) {
        if (!currentUser) return;
        try {
            await acceptInvite(groupId, inviteId, currentUser);
            await logActivity(groupId, {
                action: 'collaborator_joined',
                targetName: currentUser.email,
                performedBy: currentUser.email
            });
            await initializeGroup(); // Reload invites and groups
        } catch (err) {
            console.error('Failed to accept invite:', err);
            throw err;
        }
    }

    /**
     * Reject a pending invite manually
     */
    async function handleRejectInvite(inviteId, groupId) {
        try {
            await rejectInvite(groupId, inviteId);
            setPendingInvites(prev => prev.filter(inv => inv.inviteId !== inviteId));
        } catch (err) {
            console.error('Failed to reject invite:', err);
            throw err;
        }
    }

    const value = {
        activeGroup,
        userGroups,
        userRole,
        loading,
        needsSetup,
        pendingInvites,
        handleCreateGroup,
        refreshGroup,
        switchGroup,
        handleAcceptInvite,
        handleRejectInvite
    };

    return (
        <GroupContext.Provider value={value}>
            {children}
        </GroupContext.Provider>
    );
}
