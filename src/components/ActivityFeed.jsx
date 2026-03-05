import React from 'react';
import { UserPlus, UserMinus, Edit, Clock, Users, Mail, Shield } from 'lucide-react';

/**
 * Formats a Firestore timestamp to a relative time string.
 */
function timeAgo(timestamp) {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
}

/**
 * Maps action types to icons and readable labels.
 */
function getActionMeta(action) {
    switch (action) {
        case 'member_added':
            return { icon: <UserPlus size={16} />, label: 'added', color: 'text-green-500 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-900/30' };
        case 'member_edited':
            return { icon: <Edit size={16} />, label: 'edited', color: 'text-blue-500 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/30' };
        case 'member_deleted':
            return { icon: <UserMinus size={16} />, label: 'deleted', color: 'text-red-500 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/30' };
        case 'invite_sent':
            return { icon: <Mail size={16} />, label: 'invited', color: 'text-amber-500 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/30' };
        case 'collaborator_joined':
            return { icon: <Users size={16} />, label: 'joined', color: 'text-teal-500 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-900/30' };
        case 'role_changed':
            return { icon: <Shield size={16} />, label: 'role changed for', color: 'text-purple-500 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-900/30' };
        case 'collaborator_removed':
            return { icon: <UserMinus size={16} />, label: 'removed', color: 'text-red-500 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/30' };
        default:
            return { icon: <Clock size={16} />, label: action, color: 'text-slate-500', bg: 'bg-slate-50 dark:bg-slate-800' };
    }
}

const ActivityFeed = ({ activities = [], loading = false }) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (activities.length === 0) {
        return (
            <div className="text-center py-8">
                <Clock size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-sm text-slate-500 dark:text-slate-400">No activity yet</p>
            </div>
        );
    }

    return (
        <div className="space-y-1">
            {activities.map((entry) => {
                const meta = getActionMeta(entry.action);
                const performer = entry.performedBy?.split('@')[0] || 'Someone';

                return (
                    <div
                        key={entry.id}
                        className="flex items-start gap-3 px-4 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                    >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${meta.bg} ${meta.color}`}>
                            {meta.icon}
                        </div>
                        <div className="flex-grow min-w-0">
                            <p className="text-sm text-slate-700 dark:text-slate-300">
                                <span className="font-semibold text-navy-900 dark:text-slate-50">{performer}</span>
                                {' '}{meta.label}{' '}
                                <span className="font-semibold text-navy-900 dark:text-slate-50">{entry.targetName}</span>
                                {entry.details && (
                                    <span className="text-slate-400 dark:text-slate-500"> — {entry.details}</span>
                                )}
                            </p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                                {timeAgo(entry.timestamp)}
                            </p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default ActivityFeed;
