import React, { useState, useEffect } from 'react';
import { User, MapPin, Calendar, FileText, Edit, Trash2, ArrowLeft, Briefcase, Mail } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { getMember, deleteMember, getAllMembers } from '../firestoreService';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { logActivity } from '../activityService';

const MemberProfile = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { activeGroup, userRole } = useGroup();
    const { currentUser } = useAuth();
    const [member, setMember] = useState(null);
    const [allMembers, setAllMembers] = useState([]);
    const [loading, setLoading] = useState(true);

    const canEdit = userRole === 'owner' || userRole === 'editor';

    useEffect(() => {
        async function load() {
            try {
                const [m, members] = await Promise.all([
                    getMember(id),
                    getAllMembers(activeGroup?.id)
                ]);
                setMember(m);
                setAllMembers(members);
            } catch (err) {
                console.error('Failed to load member:', err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [id]);

    async function handleDelete() {
        if (!window.confirm(`Are you sure you want to delete ${member.firstName} ${member.lastName}?`)) return;
        try {
            await deleteMember(id);
            await logActivity(activeGroup?.id, {
                action: 'member_deleted',
                targetName: `${member.firstName} ${member.lastName}`,
                performedBy: currentUser?.email || 'unknown'
            });
            navigate('/');
        } catch (err) {
            console.error('Failed to delete member:', err);
        }
    }

    function findMember(memberId) {
        return allMembers.find(m => m.id === memberId);
    }

    function getChildren() {
        return allMembers.filter(m => m.fatherId === id || m.motherId === id);
    }

    if (loading) {
        return (
            <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
                <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                    <div className="max-w-[1200px] mx-auto px-6 py-8 flex items-center justify-center min-h-[60vh]">
                        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                </div>
            </div>
        );
    }

    if (!member) {
        return (
            <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
                <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                    <div className="max-w-[1200px] mx-auto px-6 py-8 text-center">
                        <h2 className="text-2xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-4">Member Not Found</h2>
                        <button onClick={() => navigate('/')} className="text-teal-600 hover:text-teal-700 font-medium">
                            ← Back to Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const father = member.fatherId ? findMember(member.fatherId) : null;
    const mother = member.motherId ? findMember(member.motherId) : null;

    // Support both old spouseId and new spouses array
    const spousesData = (member.spouses && Array.isArray(member.spouses) && member.spouses.length > 0)
        ? member.spouses
        : (member.spouseId ? [{ id: member.spouseId, status: 'current', marriageDate: '', divorceDate: '' }] : []);

    const spouses = spousesData.map(s => {
        const sm = findMember(s.id);
        return sm ? { ...s, memberData: sm } : null;
    }).filter(Boolean);

    const children = getChildren();

    return (
        <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
            <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                <div className="max-w-[1200px] mx-auto px-6 py-8 animate-in fade-in duration-500">

                    {/* Back Button */}
                    <button onClick={() => navigate('/')} className="flex items-center gap-2 text-slate-500 hover:text-navy-900 dark:hover:text-slate-50 text-sm font-medium mb-6 transition-colors">
                        <ArrowLeft size={16} /> Back to Dashboard
                    </button>

                    <div className="flex flex-col md:flex-row gap-10">

                        {/* Left Sidebar Profile Card */}
                        <div className="w-full md:w-80 shrink-0">
                            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 flex flex-col items-center">

                                {/* Avatar */}
                                <div className="relative mb-6">
                                    <div className={`w-40 h-40 rounded-full border-4 ${member.gender === 'Male' ? 'border-navy-800' : member.gender === 'Female' ? 'border-teal-500' : 'border-slate-400'} p-1`}>
                                        {member.imageUrl ? (
                                            <img src={member.imageUrl} alt={member.firstName} className="w-full h-full object-cover rounded-full" />
                                        ) : (
                                            <div className="w-full h-full rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                                                <User size={48} className="text-slate-400" />
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <h2 className="text-xl font-bold text-navy-900 dark:text-slate-50 mb-1 tracking-tight text-center">
                                    {member.firstName} {member.lastName}
                                </h2>
                                {member.nickname && (
                                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">"{member.nickname}"</p>
                                )}
                                <p className="text-sm font-medium text-teal-600 dark:text-teal-400 mb-4">
                                    {member.gender || 'Unknown gender'}
                                </p>

                                {member.isDeceased && (
                                    <div className="w-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 py-2 rounded-lg text-xs font-bold uppercase tracking-widest text-center mb-4">
                                        Deceased
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Main Content Area */}
                        <div className="flex-grow">

                            {/* Header */}
                            <div className="mb-8">
                                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                    <div>
                                        <h1 className="text-4xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-2 tracking-tight">
                                            {member.firstName} {member.nickname ? `"${member.nickname}" ` : ''}{member.lastName}
                                        </h1>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {canEdit && (
                                            <>
                                                <button
                                                    onClick={() => navigate(`/edit/${id}`)}
                                                    className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-slate-50 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
                                                >
                                                    <Edit size={16} /> Edit
                                                </button>
                                                <button
                                                    onClick={handleDelete}
                                                    className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shadow-sm"
                                                >
                                                    <Trash2 size={16} /> Delete
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Timeline Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                                {/* Birth */}
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 flex gap-6 items-start">
                                    <div className="w-12 h-12 bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 rounded-xl flex items-center justify-center shrink-0">
                                        <Calendar size={24} />
                                    </div>
                                    <div>
                                        <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Birth</h3>
                                        <p className="text-xl font-bold text-navy-900 dark:text-slate-50 mb-1">{member.dateOfBirth || 'Unknown'}</p>
                                        {member.birthPlace && (
                                            <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                                <MapPin size={14} /> {member.birthPlace}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Death */}
                                {member.isDeceased && (
                                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 flex gap-6 items-start">
                                        <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded-xl flex items-center justify-center shrink-0">
                                            <Calendar size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Death</h3>
                                            <p className="text-xl font-bold text-navy-900 dark:text-slate-50 mb-1">{member.dateOfDeath || 'Unknown'}</p>
                                            {member.restingPlace && (
                                                <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                                    <MapPin size={14} /> {member.restingPlace}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Current Location */}
                                {!member.isDeceased && member.currentLocation && (
                                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 flex gap-6 items-start">
                                        <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl flex items-center justify-center shrink-0">
                                            <MapPin size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Current Location</h3>
                                            <p className="text-xl font-bold text-navy-900 dark:text-slate-50">{member.currentLocation}</p>
                                        </div>
                                    </div>
                                )}

                                {/* Occupation */}
                                {(member.designation || member.organization) && (
                                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 flex gap-6 items-start">
                                        <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0">
                                            <Briefcase size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Occupation</h3>
                                            {member.designation && (
                                                <p className="text-xl font-bold text-navy-900 dark:text-slate-50 mb-1">{member.designation}</p>
                                            )}
                                            {member.organization && (
                                                <p className="text-sm text-slate-500 dark:text-slate-400">{member.organization}</p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Contact Email */}
                            {member.contactEmail && (
                                <div className="grid grid-cols-1 gap-6 mb-8">
                                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 flex gap-6 items-start">
                                        <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center shrink-0">
                                            <Mail size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Contact Email</h3>
                                            <a href={`mailto:${member.contactEmail}`} className="text-lg font-bold text-teal-600 dark:text-teal-400 hover:underline">{member.contactEmail}</a>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Biography */}
                            {member.notes && (
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 mb-8">
                                    <h2 className="text-2xl font-bold text-navy-900 dark:text-slate-50 mb-4 flex items-center gap-3">
                                        <FileText className="text-teal-500" /> Notes
                                    </h2>
                                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{member.notes}</p>
                                </div>
                            )}

                            {/* Relationships */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {/* Father */}
                                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700">
                                    <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Father</h4>
                                    {father ? (
                                        <button onClick={() => navigate(`/profile/${father.id}`)} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                                            <div className="w-8 h-8 rounded-full bg-navy-800 flex items-center justify-center text-white text-xs font-bold">{father.firstName[0]}</div>
                                            <span className="font-semibold text-navy-900 dark:text-slate-200 text-sm">{father.firstName} {father.lastName}</span>
                                        </button>
                                    ) : (
                                        <p className="text-sm text-slate-400">Not specified</p>
                                    )}
                                </div>

                                {/* Mother */}
                                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700">
                                    <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Mother</h4>
                                    {mother ? (
                                        <button onClick={() => navigate(`/profile/${mother.id}`)} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                                            <div className="w-8 h-8 rounded-full bg-teal-500 flex items-center justify-center text-white text-xs font-bold">{mother.firstName[0]}</div>
                                            <span className="font-semibold text-navy-900 dark:text-slate-200 text-sm">{mother.firstName} {mother.lastName}</span>
                                        </button>
                                    ) : (
                                        <p className="text-sm text-slate-400">Not specified</p>
                                    )}
                                </div>

                                {/* Spouses */}
                                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700">
                                    <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Spouses</h4>
                                    {spouses.length > 0 ? (
                                        <div className="flex flex-col gap-3">
                                            {spouses.map((spouseEntry, idx) => {
                                                const sm = spouseEntry.memberData;
                                                const isDivorced = spouseEntry.status === 'divorced';
                                                return (
                                                    <button key={idx} onClick={() => navigate(`/profile/${sm.id}`)} className={`flex items-start gap-3 text-left transition-opacity ${isDivorced ? 'opacity-60 hover:opacity-100' : 'hover:opacity-80'}`}>
                                                        <div className={`w-8 h-8 rounded-full ${isDivorced ? 'bg-slate-400 dark:bg-slate-600' : (sm.gender === 'Male' ? 'bg-navy-800' : 'bg-teal-500')} flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5`}>{sm.firstName[0]}</div>
                                                        <div>
                                                            <span className={`font-semibold text-sm ${isDivorced ? 'text-slate-500 dark:text-slate-400' : 'text-navy-900 dark:text-slate-200'}`}>{sm.firstName} {sm.lastName}</span>
                                                            <div className="text-[10px] text-slate-400 font-medium tracking-wide mt-0.5">
                                                                {isDivorced ? 'DIVORCED' : 'CURRENT'}
                                                                {spouseEntry.marriageDate && ` • ${new Date(spouseEntry.marriageDate).getFullYear()}`}
                                                                {spouseEntry.divorceDate && ` - ${new Date(spouseEntry.divorceDate).getFullYear()}`}
                                                            </div>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-sm text-slate-400">Not specified</p>
                                    )}
                                </div>
                            </div>

                            {/* Children */}
                            {children.length > 0 && (
                                <div className="mt-6 bg-slate-50 dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700">
                                    <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Children ({children.length})</h4>
                                    <div className="flex flex-wrap gap-3">
                                        {children.map(child => (
                                            <button key={child.id} onClick={() => navigate(`/profile/${child.id}`)} className="flex items-center gap-2 bg-white dark:bg-slate-700 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 hover:border-teal-500 transition-colors">
                                                <div className={`w-6 h-6 rounded-full ${child.gender === 'Male' ? 'bg-navy-800' : child.gender === 'Female' ? 'bg-teal-500' : 'bg-slate-400'} flex items-center justify-center text-white text-[10px] font-bold`}>{child.firstName[0]}</div>
                                                <span className="text-sm font-medium text-navy-900 dark:text-slate-200">{child.firstName} {child.lastName}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MemberProfile;
