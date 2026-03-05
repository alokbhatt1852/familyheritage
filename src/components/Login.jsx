import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { login, signup } = useAuth();

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (isLogin) {
                await login(email, password);
            } else {
                await signup(email, password);
            }
        } catch (err) {
            console.error("Auth error:", err);
            const code = err.code || '';
            const friendlyMessages = {
                'auth/invalid-credential': 'Incorrect email or password. Please try again.',
                'auth/wrong-password': 'Incorrect password. Please try again.',
                'auth/user-not-found': 'No account found with this email.',
                'auth/invalid-email': 'Please enter a valid email address.',
                'auth/email-already-in-use': 'An account with this email already exists.',
                'auth/weak-password': 'Password should be at least 6 characters.',
                'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
                'auth/network-request-failed': 'Network error. Please check your connection.',
            };
            setError(friendlyMessages[code] || 'Failed to authenticate. Please try again.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex" style={{ backgroundColor: '#0a1628' }}>
            {/* Left panel — hero image */}
            <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center overflow-hidden">
                {/* Gradient overlay */}
                <div className="absolute inset-0" style={{
                    background: 'radial-gradient(ellipse at center, rgba(10,22,40,0.3) 0%, rgba(10,22,40,0.9) 100%)'
                }}></div>

                {/* Tree image */}
                <img
                    src="/assets/login-tree.png"
                    alt="Family Heritage Tree"
                    className="relative z-10 w-[80%] max-w-lg drop-shadow-2xl"
                />

                {/* Floating title over image */}
                <div className="absolute top-12 left-0 right-0 z-20 text-center">
                    <h1
                        className="text-5xl font-heading font-bold tracking-wide"
                        style={{
                            background: 'linear-gradient(135deg, #d4a853 0%, #f0d68a 40%, #c49234 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textShadow: 'none',
                            filter: 'drop-shadow(0 2px 8px rgba(212,168,83,0.3))'
                        }}
                    >
                        Family Heritage
                    </h1>
                    <p className="mt-3 text-sm tracking-widest uppercase" style={{ color: '#8899aa' }}>
                        Preserve your legacy
                    </p>
                </div>

                {/* Bottom tagline */}
                <div className="absolute bottom-24 left-0 right-0 z-20 text-center">
                    <p className="text-sm font-medium tracking-wider" style={{ color: '#c4a66a' }}>
                        Connecting generations, one story at a time
                    </p>
                </div>
            </div>

            {/* Right panel — login form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-6">
                <div className="w-full max-w-md">
                    {/* Mobile-only title */}
                    <div className="lg:hidden text-center mb-10">
                        <h1
                            className="text-4xl font-heading font-bold"
                            style={{
                                background: 'linear-gradient(135deg, #d4a853 0%, #f0d68a 40%, #c49234 100%)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent'
                            }}
                        >
                            Family Heritage
                        </h1>
                        <p className="mt-2 text-sm" style={{ color: '#8899aa' }}>
                            Preserve your legacy
                        </p>
                    </div>

                    {/* Form card */}
                    <div
                        className="rounded-2xl p-8 shadow-2xl border"
                        style={{
                            backgroundColor: 'rgba(15, 25, 45, 0.8)',
                            borderColor: 'rgba(212, 168, 83, 0.15)',
                            backdropFilter: 'blur(12px)'
                        }}
                    >
                        <div className="text-center mb-8">
                            <h2 className="text-2xl font-heading font-bold text-white mb-2">
                                {isLogin ? 'Welcome Back' : 'Create Account'}
                            </h2>
                            <p style={{ color: '#8899aa' }} className="text-sm">
                                {isLogin
                                    ? 'Sign in to explore your family tree'
                                    : 'Start discovering your legacy'}
                            </p>
                        </div>

                        {error && (
                            <div
                                className="mb-6 p-4 rounded-xl text-sm text-center border"
                                style={{
                                    backgroundColor: 'rgba(239,68,68,0.1)',
                                    borderColor: 'rgba(239,68,68,0.2)',
                                    color: '#f87171'
                                }}
                            >
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: '#a0aec0' }}>
                                    Email address
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl text-white text-sm transition-all duration-200 focus:outline-none focus:ring-2"
                                    style={{
                                        backgroundColor: 'rgba(10,22,40,0.6)',
                                        border: '1px solid rgba(212,168,83,0.15)',
                                        focusRingColor: 'rgba(212,168,83,0.3)'
                                    }}
                                    onFocus={e => {
                                        e.target.style.borderColor = 'rgba(212,168,83,0.4)';
                                        e.target.style.boxShadow = '0 0 0 3px rgba(212,168,83,0.1)';
                                    }}
                                    onBlur={e => {
                                        e.target.style.borderColor = 'rgba(212,168,83,0.15)';
                                        e.target.style.boxShadow = 'none';
                                    }}
                                    placeholder="you@family.com"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: '#a0aec0' }}>
                                    Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl text-white text-sm transition-all duration-200 focus:outline-none"
                                    style={{
                                        backgroundColor: 'rgba(10,22,40,0.6)',
                                        border: '1px solid rgba(212,168,83,0.15)'
                                    }}
                                    onFocus={e => {
                                        e.target.style.borderColor = 'rgba(212,168,83,0.4)';
                                        e.target.style.boxShadow = '0 0 0 3px rgba(212,168,83,0.1)';
                                    }}
                                    onBlur={e => {
                                        e.target.style.borderColor = 'rgba(212,168,83,0.15)';
                                        e.target.style.boxShadow = 'none';
                                    }}
                                    placeholder="••••••••"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 rounded-xl text-sm font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                                style={{
                                    background: 'linear-gradient(135deg, #c49234 0%, #d4a853 50%, #c49234 100%)',
                                    color: '#0a1628',
                                    boxShadow: '0 4px 20px rgba(212,168,83,0.3)'
                                }}
                                onMouseEnter={e => {
                                    e.target.style.boxShadow = '0 6px 30px rgba(212,168,83,0.5)';
                                    e.target.style.transform = 'translateY(-1px)';
                                }}
                                onMouseLeave={e => {
                                    e.target.style.boxShadow = '0 4px 20px rgba(212,168,83,0.3)';
                                    e.target.style.transform = 'translateY(0)';
                                }}
                            >
                                {loading ? 'Processing...' : (isLogin ? 'Sign In' : 'Create Account')}
                            </button>
                        </form>

                        <div className="mt-6 text-center">
                            <button
                                type="button"
                                onClick={() => { setIsLogin(!isLogin); setError(''); }}
                                className="text-sm font-medium transition-colors duration-200"
                                style={{ color: '#d4a853' }}
                                onMouseEnter={e => e.target.style.color = '#f0d68a'}
                                onMouseLeave={e => e.target.style.color = '#d4a853'}
                            >
                                {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
                            </button>
                        </div>
                    </div>

                    {/* Footer */}
                    <p className="mt-8 text-center text-xs" style={{ color: '#445566' }}>
                        © 2026 Family Heritage. All Rights Reserved.
                    </p>
                </div>
            </div>
        </div>
    );
}
