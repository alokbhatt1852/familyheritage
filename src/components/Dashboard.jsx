import React, { useState, useEffect } from 'react';
import { Users, Plus, User, Trash2, Clock, Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getAllMembers, deleteMember } from '../firestoreService';
import { logActivity } from '../activityService';
import { getRecentActivity } from '../activityService';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import ActivityFeed from './ActivityFeed';

const Dashboard = () => {
    const navigate = useNavigate();
    const { activeGroup, userRole } = useGroup();
    const { currentUser } = useAuth();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activities, setActivities] = useState([]);
    const [activitiesLoading, setActivitiesLoading] = useState(true);

    useEffect(() => {
        if (activeGroup?.id) {
            loadMembers();
            loadActivities();
        }
    }, [activeGroup?.id]);

    async function loadMembers() {
        try {
            const data = await getAllMembers(activeGroup?.id);
            setMembers(data);
        } catch (err) {
            console.error('Failed to load members:', err);
        } finally {
            setLoading(false);
        }
    }

    async function loadActivities() {
        setActivitiesLoading(true);
        try {
            const data = await getRecentActivity(activeGroup?.id, 10);
            setActivities(data);
        } catch (err) {
            console.error('Failed to load activities:', err);
        } finally {
            setActivitiesLoading(false);
        }
    }

    async function handleDelete(id, name) {
        if (!window.confirm(`Are you sure you want to delete ${name}?`)) return;
        try {
            await deleteMember(id);
            await logActivity(activeGroup?.id, {
                action: 'member_deleted',
                targetName: name,
                performedBy: currentUser?.email || 'unknown'
            });
            setMembers(prev => prev.filter(m => m.id !== id));
            loadActivities();
        } catch (err) {
            console.error('Failed to delete member:', err);
        }
    }

    const maleCount = members.filter(m => m.gender === 'Male').length;
    const femaleCount = members.filter(m => m.gender === 'Female').length;
    const collaboratorCount = activeGroup?.members ? Object.keys(activeGroup.members).length : 1;

    const canEdit = userRole === 'owner' || userRole === 'editor';

    if (loading) {
        return (
            <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
                <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                    <div className="max-w-[1400px] mx-auto px-6 py-8 flex items-center justify-center min-h-[60vh]">
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                            <p className="text-slate-500 dark:text-slate-400 text-sm">Loading family data...</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
            <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                <div className="max-w-[1400px] mx-auto px-6 py-8 animate-in fade-in duration-500">
                    <header className="mb-8">
                        <h1 className="text-4xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-2">Ancestral Dashboard</h1>
                        <p className="text-slate-500 dark:text-slate-400">
                            {activeGroup?.name ? `${activeGroup.name} — Your family at a glance.` : 'Your family at a glance.'}
                        </p>
                    </header>

                    {/* Stats Row */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 bg-slate-50 dark:bg-slate-700 rounded-lg flex items-center justify-center text-navy-700 dark:text-slate-300">
                                    <Users size={20} />
                                </div>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Members</p>
                            <h3 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50">{members.length}</h3>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-400">
                                    <User size={20} />
                                </div>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Male Members</p>
                            <h3 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50">{maleCount}</h3>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 bg-teal-50 dark:bg-teal-900/30 rounded-lg flex items-center justify-center text-teal-600 dark:text-teal-400">
                                    <User size={20} />
                                </div>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Female Members</p>
                            <h3 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50">{femaleCount}</h3>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 bg-purple-50 dark:bg-purple-900/30 rounded-lg flex items-center justify-center text-purple-600 dark:text-purple-400">
                                    <Shield size={20} />
                                </div>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Collaborators</p>
                            <h3 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50">{collaboratorCount}</h3>
                        </div>
                    </div>

                    {/* Add Member Button — only for editors/owners */}
                    {canEdit && (
                        <div className="mb-6">
                            <button
                                onClick={() => navigate('/add')}
                                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors"
                            >
                                <Plus size={18} /> Add Family Member
                            </button>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Members List — spans 2 columns on large screens */}
                        <div className="lg:col-span-2">
                            {members.length === 0 ? (
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-12 text-center">
                                    <Users size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
                                    <h2 className="text-xl font-heading font-semibold text-navy-900 dark:text-slate-50 mb-2">No family members yet</h2>
                                    <p className="text-slate-500 dark:text-slate-400 mb-6">Start building your family tree by adding the first member.</p>
                                    {canEdit && (
                                        <button
                                            onClick={() => navigate('/add')}
                                            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors"
                                        >
                                            Add First Member
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                                    <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
                                        <h2 className="text-lg font-heading font-semibold text-navy-900 dark:text-slate-50">Family Members</h2>
                                    </div>
                                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                                        {members.map(member => (
                                            <div key={member.id} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                                <div
                                                    className="flex items-center gap-4 cursor-pointer flex-grow"
                                                    onClick={() => navigate(`/profile/${member.id}`)}
                                                >
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${member.gender === 'Male' ? 'bg-navy-800' : member.gender === 'Female' ? 'bg-teal-500' : 'bg-slate-400'}`}>
                                                        {(member.firstName || '?')[0]}{(member.lastName || '?')[0]}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-navy-900 dark:text-slate-50 text-sm">
                                                            {member.firstName} {member.lastName}
                                                        </p>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                                            {member.dateOfBirth || 'Unknown'}{member.isDeceased ? ` — ${member.dateOfDeath || 'Deceased'}` : ''}
                                                            {member.birthPlace ? ` · ${member.birthPlace}` : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                                {canEdit && (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleDelete(member.id, `${member.firstName} ${member.lastName}`); }}
                                                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                                        title="Delete"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Activity Feed — sidebar on large screens */}
                        <div className="lg:col-span-1">
                            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2">
                                    <Clock size={16} className="text-teal-500" />
                                    <h2 className="text-lg font-heading font-semibold text-navy-900 dark:text-slate-50">Recent Activity</h2>
                                </div>
                                <div className="p-2">
                                    <ActivityFeed activities={activities} loading={activitiesLoading} />
                                </div>
                            </div>
                        </div>
                    </div>

                    <footer className="mt-12 text-center text-sm text-slate-400 pb-8">
                        <p>&copy; 2026 Family Heritage. All Rights Reserved.</p>
                    </footer>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
