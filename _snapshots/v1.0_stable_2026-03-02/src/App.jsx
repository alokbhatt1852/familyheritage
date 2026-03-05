import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Moon, Sun, GitFork, LogOut } from 'lucide-react';
import { LoadScript } from '@react-google-maps/api';
import TreeView from './components/TreeView';
import Login from './components/Login';
import { useAuth } from './context/AuthContext';

import Dashboard from './components/Dashboard';
import MemberProfile from './components/MemberProfile';
import AddMember from './components/AddMember';
import EditMember from './components/EditMember';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const GOOGLE_MAPS_LIBRARIES = ['places'];

const Navigation = ({ darkMode, setDarkMode }) => {
    const location = useLocation();
    const { logout, currentUser } = useAuth();

    const navItems = [
        { path: '/', label: 'Dashboard' },
        { path: '/tree', label: 'Family Tree' },
    ];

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
                        <div className="w-6 h-6 bg-teal-600 rounded flex items-center justify-center text-white p-[2px]">
                            <GitFork size={16} className="rotate-90" />
                        </div>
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
                    </nav>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-800 pl-4 ml-2">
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
                </div>
            </div>
        </header>
    );
};

function App() {
    const [darkMode, setDarkMode] = useState(false);
    const { currentUser } = useAuth();

    useEffect(() => {
        if (darkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [darkMode]);

    if (!currentUser) {
        return <Login />;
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
                            <Route path="/profile/:id" element={<MemberProfile />} />
                            <Route path="/add" element={<AddMember />} />
                            <Route path="/edit/:id" element={<EditMember />} />
                        </Routes>
                    </main>
                </div>
            </Router>
        </LoadScript>
    );
}

export default App;

