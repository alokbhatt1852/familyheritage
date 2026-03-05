import React, { useState, useEffect } from 'react';
import { Settings, UserPlus, Shield, Crown, Eye, Edit3, Trash2, Mail, X, Users, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { inviteMember, getGroupInvites, cancelInvite, updateMemberRole, removeMember } from '../firestoreGroupService';
import { logActivity } from '../activityService';
import { getRecentActivity } from '../activityService';
import ActivityFeed from './ActivityFeed';

const ROLE_CONFIG = {
    owner: { label: 'Owner', icon: <Crown size={14} />, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/30', border: 'border-amber-200 dark:border-amber-800' },
    editor: { label: 'Editor', icon: <Edit3 size={14} />, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/30', border: 'border-blue-200 dark:border-blue-800' },
    viewer: { label: 'Viewer', icon: <Eye size={14} />, color: 'text-slate-600 dark:text-slate-400', bg: 'bg-slate-100 dark:bg-slate-700/50', border: 'border-slate-200 dark:border-slate-700' },
};

const ManageFamily = () => {
    const navigate = useNavigate();
    const { activeGroup, userRole, refreshGroup } = useGroup();
    const { currentUser } = useAuth();

    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState('editor');
    const [inviting, setInviting] = useState(false);
    const [inviteError, setInviteError] = useState('');
    const [inviteSuccess, setInviteSuccess] = useState('');
    const [pendingInvites, setPendingInvites] = useState([]);
    const [activities, setActivities] = useState([]);
    const [activitiesLoading, setActivitiesLoading] = useState(true);

    useEffect(() => {
        if (activeGroup?.id) {
            loadInvites();
            loadActivities();
        }
    }, [activeGroup?.id]);

    async function loadInvites() {
        try {
            const invites = await getGroupInvites(activeGroup.id);
            setPendingInvites(invites);
        } catch (err) {
            console.error('Failed to load invites:', err);
        }
    }

    async function loadActivities() {
        setActivitiesLoading(true);
        try {
            const data = await getRecentActivity(activeGroup.id, 30);
            setActivities(data);
        } catch (err) {
            console.error('Failed to load activities:', err);
        } finally {
            setActivitiesLoading(false);
        }
    }

    async function handleInvite(e) {
        e.preventDefault();
        if (!inviteEmail.trim()) return;
        setInviting(true);
        setInviteError('');
        setInviteSuccess('');

        try {
            await inviteMember(activeGroup.id, inviteEmail, inviteRole, currentUser.email);
            await logActivity(activeGroup.id, {
                action: 'invite_sent',
                targetName: inviteEmail.toLowerCase().trim(),
                performedBy: currentUser.email,
                details: `as ${inviteRole}`
            });
            setInviteSuccess(`Invitation sent to ${inviteEmail}!`);
            setInviteEmail('');
            await loadInvites();
            await loadActivities();
        } catch (err) {
            setInviteError(err.message || 'Failed to send invite.');
        } finally {
            setInviting(false);
        }
    }

    async function handleCancelInvite(inviteId) {
        if (!window.confirm('Cancel this invitation?')) return;
        try {
            await cancelInvite(activeGroup.id, inviteId);
            await loadInvites();
        } catch (err) {
            console.error('Failed to cancel invite:', err);
        }
    }

    async function handleChangeRole(uid, email, newRole) {
        if (!window.confirm(`Change ${email}'s role to ${newRole}?`)) return;
        try {
            await updateMemberRole(activeGroup.id, uid, newRole);
            await logActivity(activeGroup.id, {
                action: 'role_changed',
                targetName: email,
                performedBy: currentUser.email,
                details: `to ${newRole}`
            });
            await refreshGroup();
            await loadActivities();
        } catch (err) {
            console.error('Failed to change role:', err);
        }
    }

    async function handleRemoveMember(uid, email) {
        if (!window.confirm(`Remove ${email} from this group? They will lose access.`)) return;
        try {
            await removeMember(activeGroup.id, uid);
            await logActivity(activeGroup.id, {
                action: 'collaborator_removed',
                targetName: email,
                performedBy: currentUser.email
            });
            await refreshGroup();
            await loadActivities();
        } catch (err) {
            console.error('Failed to remove member:', err);
        }
    }

    if (!activeGroup) {
        return (
            <div className="min-h-[calc(100vh-64px)] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    // Build collaborators list from group members map
    const collaborators = activeGroup.members
        ? Object.entries(activeGroup.members).map(([uid, role]) => ({
            uid,
            role,
            email: activeGroup.memberEmails?.[uid] || 'Unknown',
            isCurrentUser: uid === currentUser?.uid,
            isOwner: role === 'owner'
        }))
        : [];

    const isOwner = userRole === 'owner';
    const canInvite = userRole === 'owner' || userRole === 'editor';

    return (
        <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
            <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                <div className="max-w-[900px] mx-auto px-6 py-8 animate-in fade-in duration-500">

                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                        <div>
                            <h1 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-2 tracking-tight flex items-center gap-3">
                                <Settings className="text-teal-500" size={28} />
                                Manage Family
                            </h1>
                            <p className="text-slate-500 dark:text-slate-400">Invite collaborators and manage access to your family tree.</p>
                        </div>
                        <button
                            onClick={() => navigate('/')}
                            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            Back to Dashboard
                        </button>
                    </div>

                    {/* Group Info */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-navy-800 rounded-xl flex items-center justify-center text-white font-bold text-lg">
                                {activeGroup.name?.[0] || 'F'}
                            </div>
                            <div>
                                <h2 className="text-xl font-heading font-bold text-navy-900 dark:text-slate-50">{activeGroup.name}</h2>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${ROLE_CONFIG[userRole]?.bg} ${ROLE_CONFIG[userRole]?.color} ${ROLE_CONFIG[userRole]?.border}`}>
                                        {ROLE_CONFIG[userRole]?.icon} {ROLE_CONFIG[userRole]?.label}
                                    </span>
                                    <span className="text-xs text-slate-400 dark:text-slate-500">
                                        · {collaborators.length} {collaborators.length === 1 ? 'member' : 'members'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Invite Section */}
                    {canInvite && (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                            <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-4 flex items-center gap-3">
                                <UserPlus className="text-teal-500" size={20} /> Invite Collaborator
                            </h3>
                            <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
                                <div className="flex-grow">
                                    <input
                                        type="email"
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                        placeholder="colleague@email.com"
                                        required
                                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                                    />
                                </div>
                                <select
                                    value={inviteRole}
                                    onChange={(e) => setInviteRole(e.target.value)}
                                    className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200"
                                >
                                    <option value="editor">Editor</option>
                                    <option value="viewer">Viewer</option>
                                </select>
                                <button
                                    type="submit"
                                    disabled={inviting}
                                    className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors disabled:opacity-50 whitespace-nowrap"
                                >
                                    {inviting ? 'Sending...' : 'Send Invite'}
                                </button>
                            </form>

                            {inviteError && (
                                <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-sm border border-red-200 dark:border-red-800">
                                    {inviteError}
                                </div>
                            )}
                            {inviteSuccess && (
                                <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-xl text-sm border border-green-200 dark:border-green-800">
                                    {inviteSuccess}
                                </div>
                            )}

                            <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                                The invitee needs to sign up or log in with this email to join your family tree.
                            </p>

                            {/* Pending Invites */}
                            {pendingInvites.length > 0 && (
                                <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-700">
                                    <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                                        <Mail size={14} /> Pending Invitations
                                    </h4>
                                    <div className="space-y-2">
                                        {pendingInvites.map(invite => (
                                            <div key={invite.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl">
                                                <div>
                                                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{invite.email}</p>
                                                    <p className="text-xs text-slate-400">
                                                        Invited as {invite.role} by {invite.invitedBy?.split('@')[0]}
                                                    </p>
                                                </div>
                                                {isOwner && (
                                                    <button
                                                        onClick={() => handleCancelInvite(invite.id)}
                                                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                                        title="Cancel invite"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Collaborators */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-4 flex items-center gap-3">
                            <Users className="text-teal-500" size={20} /> Collaborators
                        </h3>
                        <div className="divide-y divide-slate-100 dark:divide-slate-700">
                            {collaborators.map((collab) => {
                                const roleConfig = ROLE_CONFIG[collab.role] || ROLE_CONFIG.viewer;
                                return (
                                    <div key={collab.uid} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-600 dark:to-slate-700 flex items-center justify-center text-sm font-bold text-slate-600 dark:text-slate-300">
                                                {collab.email?.[0]?.toUpperCase() || '?'}
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-navy-900 dark:text-slate-50">
                                                    {collab.email}
                                                    {collab.isCurrentUser && (
                                                        <span className="ml-2 text-xs text-slate-400 font-normal">(You)</span>
                                                    )}
                                                </p>
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${roleConfig.bg} ${roleConfig.color}`}>
                                                    {roleConfig.icon} {roleConfig.label}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Actions (only for owners, not for self or other owners) */}
                                        {isOwner && !collab.isCurrentUser && !collab.isOwner && (
                                            <div className="flex items-center gap-2">
                                                <select
                                                    value={collab.role}
                                                    onChange={(e) => handleChangeRole(collab.uid, collab.email, e.target.value)}
                                                    className="text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-700 dark:text-slate-300"
                                                >
                                                    <option value="editor">Editor</option>
                                                    <option value="viewer">Viewer</option>
                                                </select>
                                                <button
                                                    onClick={() => handleRemoveMember(collab.uid, collab.email)}
                                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                                    title="Remove from group"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Activity Log */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-4 flex items-center gap-3">
                            <Clock className="text-teal-500" size={20} /> Activity Log
                        </h3>
                        <ActivityFeed activities={activities} loading={activitiesLoading} />
                    </div>

                    <footer className="mt-12 text-center text-sm text-slate-400 pb-8">
                        <p>&copy; 2026 Family Heritage. All Rights Reserved.</p>
                    </footer>
                </div>
            </div>
        </div>
    );
};

export default ManageFamily;
