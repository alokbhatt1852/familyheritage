import React, { useState, useEffect } from 'react';
import { Camera, Calendar, MapPin, Plus, User, FileText, Briefcase, Mail } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import PlacesAutocomplete from './PlacesAutocomplete';
import ImageUpload from './ImageUpload';
import { getMember, updateMember, getAllMembers, getCurrentSpouseId } from '../firestoreService';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { logActivity } from '../activityService';

const EditMember = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const { activeGroup, userRole } = useGroup();

    // Redirect viewers — they cannot edit members
    useEffect(() => {
        if (userRole === 'viewer') {
            navigate('/');
        }
    }, [userRole, navigate]);
    const [existingMembers, setExistingMembers] = useState([]);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [originalMember, setOriginalMember] = useState(null);

    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        nickname: '',
        gender: '',
        dateOfBirth: '',
        birthPlace: '',
        isDeceased: false,
        dateOfDeath: '',
        restingPlace: '',
        currentLocation: '',
        fatherId: '',
        motherId: '',
        spouses: [],
        designation: '',
        organization: '',
        notes: '',
        imageUrl: '',
        contactEmail: ''
    });

    useEffect(() => {
        async function load() {
            try {
                const [member, members] = await Promise.all([
                    getMember(id),
                    getAllMembers(activeGroup?.id)
                ]);
                if (member) {
                    const memberData = {
                        firstName: member.firstName || '',
                        lastName: member.lastName || '',
                        nickname: member.nickname || '',
                        gender: member.gender || '',
                        dateOfBirth: member.dateOfBirth || '',
                        birthPlace: member.birthPlace || '',
                        isDeceased: member.isDeceased || false,
                        dateOfDeath: member.dateOfDeath || '',
                        restingPlace: member.restingPlace || '',
                        currentLocation: member.currentLocation || '',
                        fatherId: member.fatherId || '',
                        motherId: member.motherId || '',
                        spouses: (member.spouses && Array.isArray(member.spouses))
                            ? member.spouses
                            : (member.spouseId ? [{ id: member.spouseId, status: 'current', marriageDate: '', divorceDate: '' }] : []),
                        designation: member.designation || '',
                        organization: member.organization || '',
                        notes: member.notes || '',
                        imageUrl: member.imageUrl || '',
                        contactEmail: member.contactEmail || ''
                    };
                    setFormData(memberData);
                    setOriginalMember(memberData);
                    // exclude current member from dropdowns
                    setExistingMembers(members.filter(m => m.id !== id));
                } else {
                    setError('Member not found.');
                }
            } catch (err) {
                console.error('Failed to load member:', err);
                setError('Failed to load member data.');
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [id]);

    function handleChange(field, value) {
        setFormData(prev => ({ ...prev, [field]: value }));
    }

    async function handleSubmit() {
        if (!formData.firstName.trim() || !formData.lastName.trim()) {
            setError('First name and last name are required.');
            return;
        }
        setError('');
        setSaving(true);
        try {
            const oldSpouses = originalMember?.spouses || [];
            const newSpouses = formData.spouses;

            await updateMember(id, formData);

            // Bidirectional spouse sync — diff old vs new
            const oldIds = new Set(oldSpouses.map(s => s.id));
            const newIds = new Set(newSpouses.map(s => s.id));

            // Removed spouses — remove reciprocal entry
            for (const old of oldSpouses) {
                if (!newIds.has(old.id)) {
                    const spouse = existingMembers.find(m => m.id === old.id);
                    if (spouse) {
                        const spouseSpouses = (spouse.spouses && Array.isArray(spouse.spouses)) ? spouse.spouses : [];
                        await updateMember(old.id, { spouses: spouseSpouses.filter(s => s.id !== id) });
                    }
                }
            }

            // Added or updated spouses — upsert reciprocal entry
            for (const entry of newSpouses) {
                if (!entry.id) continue;
                const spouse = existingMembers.find(m => m.id === entry.id);
                const spouseSpouses = (spouse?.spouses && Array.isArray(spouse.spouses)) ? [...spouse.spouses] : [];
                const reciprocal = { id, status: entry.status || 'current', marriageDate: entry.marriageDate || '', divorceDate: entry.divorceDate || '' };
                const existingIdx = spouseSpouses.findIndex(s => s.id === id);
                if (existingIdx >= 0) {
                    spouseSpouses[existingIdx] = reciprocal;
                } else {
                    spouseSpouses.push(reciprocal);
                }
                await updateMember(entry.id, { spouses: spouseSpouses });
            }

            // Bidirectional parent sync: if both father and mother are set,
            // link them as spouses of each other (if not already linked)
            if (formData.fatherId && formData.motherId) {
                const father = existingMembers.find(m => m.id === formData.fatherId);
                const mother = existingMembers.find(m => m.id === formData.motherId);
                const fatherCurrentSpouse = getCurrentSpouseId(father);
                const motherCurrentSpouse = getCurrentSpouseId(mother);
                if (father && !fatherCurrentSpouse) {
                    const fatherSpouses = (father.spouses && Array.isArray(father.spouses)) ? father.spouses : [];
                    await updateMember(formData.fatherId, { spouses: [...fatherSpouses, { id: formData.motherId, status: 'current' }] });
                }
                if (mother && !motherCurrentSpouse) {
                    const motherSpouses = (mother.spouses && Array.isArray(mother.spouses)) ? mother.spouses : [];
                    await updateMember(formData.motherId, { spouses: [...motherSpouses, { id: formData.fatherId, status: 'current' }] });
                }
            }

            // Log activity
            await logActivity(activeGroup?.id, {
                action: 'member_edited',
                targetName: `${formData.firstName} ${formData.lastName}`,
                performedBy: currentUser?.email || 'unknown'
            });

            navigate(`/profile/${id}`);
        } catch (err) {
            console.error('Failed to update member:', err);
            setError('Failed to save changes. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
                <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                    <div className="max-w-[900px] mx-auto px-6 py-8 flex items-center justify-center min-h-[60vh]">
                        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                </div>
            </div>
        );
    }

    const maleMembers = existingMembers.filter(m => m.gender === 'Male');
    const femaleMembers = existingMembers.filter(m => m.gender === 'Female');

    return (
        <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
            <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
                <div className="max-w-[900px] mx-auto px-6 py-8 animate-in fade-in duration-500">

                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                        <div>
                            <h1 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-2 tracking-tight">Edit Family Member</h1>
                            <p className="text-slate-500 dark:text-slate-400">Update the details for {formData.firstName} {formData.lastName}.</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => navigate(`/profile/${id}`)}
                                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={saving}
                                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-sm border border-red-200 dark:border-red-800">
                            {error}
                        </div>
                    )}

                    {/* Photo URL */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-4 flex items-center gap-3">
                            <Camera className="text-teal-500" size={20} /> Profile Photo
                        </h3>
                        <ImageUpload
                            value={formData.imageUrl}
                            onChange={val => handleChange('imageUrl', val)}
                        />
                    </div>

                    {/* Identity & Basic Info */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-6 flex items-center gap-3">
                            <User className="text-teal-500" size={20} /> Identity & Basic Info
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">First Name *</label>
                                <input type="text" value={formData.firstName} onChange={e => handleChange('firstName', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Last Name *</label>
                                <input type="text" value={formData.lastName} onChange={e => handleChange('lastName', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Nickname / Maiden Name</label>
                                <input type="text" value={formData.nickname} onChange={e => handleChange('nickname', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Gender</label>
                                <select value={formData.gender} onChange={e => handleChange('gender', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200">
                                    <option value="">Select...</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Contact Email</label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                    <input type="email" value={formData.contactEmail} onChange={e => handleChange('contactEmail', e.target.value)} placeholder="e.g. raju@email.com"
                                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400" />
                                </div>
                                <p className="text-xs text-slate-400">Optional — for contact purposes only</p>
                            </div>
                        </div>
                    </div >

                    {/* Life Details */}
                    < div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6" >
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-6 flex items-center gap-3">
                            <Calendar className="text-teal-500" size={20} /> Life Details
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Date of Birth</label>
                                <input type="date" value={formData.dateOfBirth} onChange={e => handleChange('dateOfBirth', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Birth Place</label>
                                <PlacesAutocomplete
                                    value={formData.birthPlace}
                                    onChange={val => handleChange('birthPlace', val)}
                                    placeholder="Start typing a city..."
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-3 mb-6">
                            <button
                                type="button"
                                onClick={() => handleChange('isDeceased', !formData.isDeceased)}
                                className={`w-12 h-6 rounded-full p-1 transition-colors duration-200 ${formData.isDeceased ? 'bg-teal-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                            >
                                <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${formData.isDeceased ? 'translate-x-6' : 'translate-x-0'}`}></div>
                            </button>
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Deceased</span>
                        </div>

                        {
                            formData.isDeceased && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="flex flex-col gap-2">
                                        <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Date of Death</label>
                                        <input type="date" value={formData.dateOfDeath} onChange={e => handleChange('dateOfDeath', e.target.value)}
                                            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Resting Place</label>
                                        <PlacesAutocomplete
                                            value={formData.restingPlace}
                                            onChange={val => handleChange('restingPlace', val)}
                                            placeholder="Start typing a city..."
                                            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                                        />
                                    </div>
                                </div>
                            )
                        }

                        {
                            !formData.isDeceased && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="flex flex-col gap-2">
                                        <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Current Location</label>
                                        <PlacesAutocomplete
                                            value={formData.currentLocation}
                                            onChange={val => handleChange('currentLocation', val)}
                                            placeholder="Start typing a city..."
                                            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                                        />
                                    </div>
                                </div>
                            )
                        }
                    </div >

                    {/* Occupation */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-6 flex items-center gap-3">
                            <Briefcase className="text-teal-500" size={20} /> Occupation
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Designation</label>
                                <input type="text" value={formData.designation} onChange={e => handleChange('designation', e.target.value)} placeholder="e.g. Senior Engineer"
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400" />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Organization</label>
                                <input type="text" value={formData.organization} onChange={e => handleChange('organization', e.target.value)} placeholder="e.g. Google"
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400" />
                            </div>
                        </div>
                    </div>

                    {/* Relationships */}
                    < div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6" >
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-6 flex items-center gap-3">
                            <Plus className="text-teal-500" size={20} /> Relationships
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Father</label>
                                <select value={formData.fatherId} onChange={e => handleChange('fatherId', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200">
                                    <option value="">None / Unknown</option>
                                    {maleMembers.map(m => (
                                        <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Mother</label>
                                <select value={formData.motherId} onChange={e => handleChange('motherId', e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200">
                                    <option value="">None / Unknown</option>
                                    {femaleMembers.map(m => (
                                        <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Spouses</label>
                            {formData.spouses.map((spouse, idx) => (
                                <div key={idx} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 mb-2">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                                        <select value={spouse.id} onChange={e => {
                                            const updated = [...formData.spouses];
                                            updated[idx] = { ...updated[idx], id: e.target.value };
                                            handleChange('spouses', updated);
                                        }}
                                            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200">
                                            <option value="">Select person...</option>
                                            {existingMembers.map(m => (
                                                <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
                                            ))}
                                        </select>
                                        <select value={spouse.status} onChange={e => {
                                            const updated = [...formData.spouses];
                                            updated[idx] = { ...updated[idx], status: e.target.value };
                                            handleChange('spouses', updated);
                                        }}
                                            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200">
                                            <option value="current">Current</option>
                                            <option value="divorced">Divorced</option>
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-2">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-xs text-slate-500 dark:text-slate-400">Marriage Date</label>
                                            <input type="date" value={spouse.marriageDate || ''} onChange={e => {
                                                const updated = [...formData.spouses];
                                                updated[idx] = { ...updated[idx], marriageDate: e.target.value };
                                                handleChange('spouses', updated);
                                            }}
                                                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                                        </div>
                                        {spouse.status === 'divorced' && (
                                            <div className="flex flex-col gap-1">
                                                <label className="text-xs text-slate-500 dark:text-slate-400">Divorce Date</label>
                                                <input type="date" value={spouse.divorceDate || ''} onChange={e => {
                                                    const updated = [...formData.spouses];
                                                    updated[idx] = { ...updated[idx], divorceDate: e.target.value };
                                                    handleChange('spouses', updated);
                                                }}
                                                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200" />
                                            </div>
                                        )}
                                    </div>
                                    <button type="button" onClick={() => {
                                        const updated = formData.spouses.filter((_, i) => i !== idx);
                                        handleChange('spouses', updated);
                                    }} className="text-xs text-red-500 hover:text-red-700 font-medium">Remove</button>
                                </div>
                            ))}
                            <button type="button" onClick={() => {
                                handleChange('spouses', [...formData.spouses, { id: '', status: 'current', marriageDate: '', divorceDate: '' }]);
                            }} className="text-sm text-teal-600 hover:text-teal-700 font-semibold flex items-center gap-1">
                                <Plus size={14} /> Add Spouse
                            </button>
                        </div>
                    </div >

                    {/* Notes */}
                    < div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6" >
                        <h3 className="text-lg font-bold text-navy-900 dark:text-slate-50 mb-6 flex items-center gap-3">
                            <FileText className="text-teal-500" size={20} /> Biographical Notes
                        </h3>
                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Family Lore & Memories</label>
                            <textarea
                                rows="5"
                                value={formData.notes}
                                onChange={e => handleChange('notes', e.target.value)}
                                placeholder="Share anecdotes, professional history, or important life events..."
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 resize-y"
                            ></textarea>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditMember;
