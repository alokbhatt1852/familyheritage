import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Moon, Sun, LogOut, Menu, X, Bell, ChevronDown } from 'lucide-react';
import { LoadScript } from '@react-google-maps/api';
import TreeView from './components/TreeView';
import Login from './components/Login';
import { useAuth } from './context/AuthContext';
import { useGroup } from './context/GroupContext';

import Dashboard from './components/Dashboard';
import MemberProfile from './components/MemberProfile';
import AddMember from './components/AddMember';
import EditMember from './components/EditMember';
import FamilyMap from './components/FamilyMap';
import ManageFamily from './components/ManageFamily';
import { migrateSpouses } from './migrateSpouses';
import { cleanupDuplicateMyFamily } from './cleanupGroups';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const GOOGLE_MAPS_LIBRARIES = ['places'];

const Navigation = ({ darkMode, setDarkMode }) => {
    const location = useLocation();
    const { logout, currentUser } = useAuth();
    const { userRole, activeGroup, userGroups, switchGroup, pendingInvites, handleAcceptInvite, handleRejectInvite } = useGroup();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [groupsMenuOpen, setGroupsMenuOpen] = useState(false);
    const [invitesMenuOpen, setInvitesMenuOpen] = useState(false);

    // Close mobile menu on route change
    useEffect(() => {
        setMobileMenuOpen(false);
    }, [location.pathname]);

    const navItems = [
        { path: '/', label: 'Dashboard' },
        { path: '/tree', label: 'Family Tree' },
        { path: '/map', label: 'Family Map' },
    ];

    // Show Manage Family for owners and editors
    if (userRole === 'owner' || userRole === 'editor') {
        navItems.push({ path: '/manage', label: 'Manage Family' });
    }

    const isActive = (path) => location.pathname === path;

    async function handleLogout() {
        try {
            await logout();
        } catch (error) {
            console.error("Failed to log out", error);
        }
    }

    return (
        <header className="w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 transition-colors duration-300">
            <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between">
                {/* Logo & Main Nav */}
                <div className="flex items-center gap-8">
                    <Link to="/" className="flex items-center gap-2 text-navy-900 dark:text-slate-50 font-heading font-bold text-xl">
                        <img src="/assets/login-tree.png" alt="Family Heritage" className="w-7 h-7 rounded object-cover" />
                        Family Heritage
                    </Link>

                    <nav className="hidden md:flex items-center gap-6">
                        {navItems.map(item => (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={`text-sm font-medium transition-colors ${isActive(item.path) ? 'text-navy-900 dark:text-slate-50 border-b-2 border-teal-600 py-[20px]' : 'text-slate-500 dark:text-slate-400 hover:text-navy-900 dark:hover:text-slate-200 py-[20px] border-b-2 border-transparent'}`}
                            >
                                {item.label}
                            </Link>
                        ))}
                        {userGroups?.length > 1 && (
                            <div className="relative flex items-center h-full">
                                <button
                                    onClick={() => { setGroupsMenuOpen(!groupsMenuOpen); setInvitesMenuOpen(false); }}
                                    className="flex items-center gap-1 text-sm font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/20 px-3 py-1.5 rounded-lg border border-teal-100 dark:border-teal-800/30 hover:bg-teal-100 dark:hover:bg-teal-900/40 transition-colors ml-4"
                                >
                                    {activeGroup?.name || 'My Family'} <ChevronDown size={14} />
                                </button>
                                {groupsMenuOpen && (
                                    <div className="absolute top-12 left-4 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-lg shadow-teal-900/10 border border-slate-100 dark:border-slate-700 py-2 z-50">
                                        <div className="px-3 pb-2 mb-2 border-b border-slate-100 dark:border-slate-700">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Switch Family</p>
                                        </div>
                                        {userGroups.map(group => (
                                            <button
                                                key={group.id}
                                                onClick={() => {
                                                    switchGroup(group.id);
                                                    setGroupsMenuOpen(false);
                                                }}
                                                className={`w-full text-left px-4 py-2 text-sm transition-colors ${activeGroup?.id === group.id ? 'bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-400 font-semibold border-l-2 border-teal-500' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 border-l-2 border-transparent'}`}
                                            >
                                                {group.name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </nav>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-800 pl-4 ml-2">
                    {/* Invites Menu */}
                    {pendingInvites?.length > 0 && (
                        <div className="relative">
                            <button
                                onClick={() => { setInvitesMenuOpen(!invitesMenuOpen); setGroupsMenuOpen(false); }}
                                className={`relative p-2 rounded-full transition-colors ${invitesMenuOpen ? 'bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                title="Pending Invites"
                            >
                                <Bell size={18} />
                                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white dark:border-slate-900"></span>
                            </button>
                            {invitesMenuOpen && (
                                <div className="absolute top-12 right-0 w-80 bg-white dark:bg-slate-800 rounded-xl shadow-xl shadow-slate-900/10 border border-slate-100 dark:border-slate-700 p-3 z-50">
                                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-1">Pending Invites ({pendingInvites.length})</h4>
                                    <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                                        {pendingInvites.map(invite => (
                                            <div key={invite.inviteId} className="bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                                                <p className="text-sm font-bold text-navy-900 dark:text-slate-50">{invite.groupName}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 mt-1">Invited by: <span className="font-medium text-slate-700 dark:text-slate-300">{invite.invitedBy}</span></p>
                                                <div className="flex gap-2">
                                                    <button onClick={() => { handleAcceptInvite(invite.inviteId, invite.groupId); setInvitesMenuOpen(false); }} className="flex-1 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold py-2 rounded-lg transition-colors shadow-sm">Accept</button>
                                                    <button onClick={() => { handleRejectInvite(invite.inviteId, invite.groupId); if (pendingInvites.length === 1) setInvitesMenuOpen(false); }} className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold py-2 rounded-lg transition-colors">Decline</button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    <span className="text-sm text-slate-500 dark:text-slate-400 mr-2 hidden lg:inline-block">
                        {currentUser?.email}
                    </span>
                    <button
                        onClick={() => setDarkMode(!darkMode)}
                        className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
                    >
                        {darkMode ? <Sun size={18} /> : <Moon size={18} />}
                    </button>
                    <button
                        onClick={handleLogout}
                        className="p-2 text-slate-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 rounded-full transition-colors ml-1"
                        title="Log Out"
                    >
                        <LogOut size={18} />
                    </button>

                    {/* Mobile menu button */}
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="md:hidden p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors ml-1"
                    >
                        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>
            </div>

            {/* Mobile Navigation Dropdown */}
            {mobileMenuOpen && (
                <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-3 shadow-lg">
                    {navItems.map(item => (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`block py-3 text-sm font-medium transition-colors ${isActive(item.path)
                                ? 'text-teal-600 dark:text-teal-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-slate-200'
                                }`}
                        >
                            {item.label}
                        </Link>
                    ))}
                    <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="block py-2 text-xs text-slate-400 dark:text-slate-500">
                            {currentUser?.email}
                        </span>
                    </div>
                </div>
            )}
        </header>
    );
};

/**
 * Group setup screen for first-time users who don't have a family group yet.
 */
function GroupSetup({ onCreateGroup }) {
    const [groupName, setGroupName] = useState('');
    const [creating, setCreating] = useState(false);

    async function handleCreate(e) {
        e.preventDefault();
        if (!groupName.trim()) return;
        setCreating(true);
        try {
            await onCreateGroup(groupName.trim());
        } catch (err) {
            console.error('Failed to create group:', err);
        } finally {
            setCreating(false);
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center px-6">
            <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8 text-center">
                <div className="w-16 h-16 bg-gradient-to-br from-teal-500 to-navy-800 rounded-2xl flex items-center justify-center text-white mx-auto mb-6">
                    <Settings size={28} />
                </div>
                <h1 className="text-2xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-2">
                    Welcome to Family Heritage
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm mb-8">
                    Create your family group to get started. You can invite family members to collaborate later.
                </p>
                <form onSubmit={handleCreate} className="space-y-4">
                    <input
                        type="text"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        placeholder="e.g. The Bhatt Family"
                        required
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                    />
                    <button
                        type="submit"
                        disabled={creating}
                        className="w-full px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors disabled:opacity-50"
                    >
                        {creating ? 'Creating...' : 'Create Family Group'}
                    </button>
                </form>
            </div>
        </div>
    );
}

function App() {
    const [darkMode, setDarkMode] = useState(true);
    const { currentUser } = useAuth();
    const { loading: groupLoading, needsSetup, handleCreateGroup } = useGroup();

    useEffect(() => {
        if (darkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [darkMode]);

    // Expose scripts to browser console for easy access
    useEffect(() => {
        window.migrateSpouses = migrateSpouses;
        window.cleanupGroups = cleanupDuplicateMyFamily;
    }, []);

    if (!currentUser) {
        return <Login />;
    }

    // Show loading while group context initializes
    if (groupLoading) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Setting up your workspace...</p>
                </div>
            </div>
        );
    }

    // Show group setup for first-time users
    if (needsSetup) {
        return <GroupSetup onCreateGroup={handleCreateGroup} />;
    }

    return (
        <LoadScript googleMapsApiKey={GOOGLE_MAPS_API_KEY} libraries={GOOGLE_MAPS_LIBRARIES}>
            <Router>
                <div className="min-h-screen bg-slate-50 dark:bg-slate-900 font-sans text-slate-900 dark:text-slate-50 transition-colors duration-300 flex flex-col">
                    <Navigation darkMode={darkMode} setDarkMode={setDarkMode} />

                    <main className="flex-grow">
                        <Routes>
                            <Route path="/" element={<Dashboard />} />
                            <Route path="/tree" element={<TreeView />} />
                            <Route path="/map" element={<FamilyMap />} />
                            <Route path="/profile/:id" element={<MemberProfile />} />
                            <Route path="/add" element={<AddMember />} />
                            <Route path="/edit/:id" element={<EditMember />} />
                            <Route path="/manage" element={<ManageFamily />} />
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </main>
                </div>
            </Router>
        </LoadScript>
    );
}

export default App;
