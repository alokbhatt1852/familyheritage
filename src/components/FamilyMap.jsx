import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleMap, Marker, InfoWindow } from '@react-google-maps/api';
import { useNavigate } from 'react-router-dom';
import { MapPin, User, ToggleLeft, ToggleRight } from 'lucide-react';
import { getAllMembers } from '../firestoreService';
import { useGroup } from '../context/GroupContext';

const GEOCODING_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

const mapContainerStyle = {
    width: '100%',
    height: 'calc(100vh - 220px)',
};

const defaultCenter = { lat: 26.8, lng: 80.9 }; // India default

const darkMapStyles = [
    { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
    { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#334155' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
    { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#64748b' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0c4a6e' }] },
    { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#38bdf8' }] },
    { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#1e3a5f' }] },
    { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#64748b' }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1a3328' }] },
    { featureType: 'landscape', elementType: 'geometry.fill', stylers: [{ color: '#1e293b' }] },
];

// In-memory geocode cache to avoid repeated API calls
const geocodeCache = {};

async function geocodeAddress(address) {
    if (!address) return null;
    if (geocodeCache[address]) return geocodeCache[address];

    try {
        const response = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GEOCODING_API_KEY}`
        );
        const data = await response.json();
        if (data.status === 'OK' && data.results.length > 0) {
            const loc = data.results[0].geometry.location;
            geocodeCache[address] = { lat: loc.lat, lng: loc.lng };
            return geocodeCache[address];
        }
    } catch (err) {
        console.error('Geocoding error for:', address, err);
    }
    return null;
}

function createMarkerIcon(gender, isDeceased) {
    if (isDeceased) {
        // Grey memorial marker
        return {
            path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z',
            fillColor: '#6b7280',
            fillOpacity: 0.85,
            strokeColor: '#374151',
            strokeWeight: 2,
            scale: 1.8,
            anchor: { x: 12, y: 22 },
        };
    }
    const color = gender === 'Male' ? '#1e40af' : gender === 'Female' ? '#ec4899' : '#14b8a6';
    const strokeColor = gender === 'Male' ? '#1e3a8a' : gender === 'Female' ? '#be185d' : '#0d9488';
    return {
        path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z',
        fillColor: color,
        fillOpacity: 1,
        strokeColor: strokeColor,
        strokeWeight: 2,
        scale: 1.8,
        anchor: { x: 12, y: 22 },
    };
}

const FamilyMap = () => {
    const navigate = useNavigate();
    const { activeGroup } = useGroup();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [geocoding, setGeocoding] = useState(false);
    const [mode, setMode] = useState('current'); // 'birthplace' or 'current'
    const [markers, setMarkers] = useState([]);
    const [selectedMember, setSelectedMember] = useState(null);
    const mapRef = useRef(null);

    const isDark = document.documentElement.classList.contains('dark');

    // Load members
    useEffect(() => {
        getAllMembers(activeGroup?.id)
            .then(setMembers)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [activeGroup?.id]);

    // Geocode and build markers whenever mode or members change
    useEffect(() => {
        if (members.length === 0) return;
        let cancelled = false;

        async function buildMarkers() {
            setGeocoding(true);
            const result = [];

            for (const member of members) {
                let location = '';
                let locationType = '';

                if (mode === 'birthplace') {
                    location = member.birthPlace || '';
                    locationType = 'Birthplace';
                } else {
                    if (member.isDeceased) {
                        location = member.restingPlace || '';
                        locationType = 'Resting Place';
                    } else {
                        location = member.currentLocation || '';
                        locationType = 'Current Location';
                    }
                }

                if (!location) continue;

                const coords = await geocodeAddress(location);
                if (cancelled) return;

                if (coords) {
                    result.push({
                        member,
                        coords,
                        location,
                        locationType,
                    });
                }
            }

            if (!cancelled) {
                setMarkers(result);
                setGeocoding(false);

                // Fit bounds to all markers
                if (result.length > 0 && mapRef.current) {
                    const bounds = new window.google.maps.LatLngBounds();
                    result.forEach(m => bounds.extend(m.coords));
                    mapRef.current.fitBounds(bounds, { padding: 80 });
                }
            }
        }

        buildMarkers();
        return () => { cancelled = true; };
    }, [members, mode]);

    const onMapLoad = useCallback((map) => {
        mapRef.current = map;
    }, []);

    const memberCount = markers.length;
    const totalMembers = members.length;

    return (
        <div className="min-h-[calc(100vh-64px)]" style={{ backgroundImage: "url('/assets/bg-pattern.png')", backgroundSize: '600px', backgroundRepeat: 'repeat' }}>
            <div className="min-h-[calc(100vh-64px)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm flex flex-col">

                {/* Header */}
                <div className="max-w-[1400px] w-full mx-auto px-6 py-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-heading font-bold text-navy-900 dark:text-slate-50 mb-1 tracking-tight">Family Map</h1>
                            <p className="text-slate-500 dark:text-slate-400 text-sm">
                                {loading ? 'Loading members...' : geocoding ? 'Locating members on map...' : `${memberCount} of ${totalMembers} members located · Click a pin to view details`}
                            </p>
                        </div>

                        {/* Toggle */}
                        <div className="flex items-center gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 shadow-sm">
                            <button
                                onClick={() => setMode('birthplace')}
                                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${mode === 'birthplace'
                                    ? 'bg-teal-600 text-white shadow-sm'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                    }`}
                            >
                                Birthplace
                            </button>
                            <button
                                onClick={() => setMode('current')}
                                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${mode === 'current'
                                    ? 'bg-teal-600 text-white shadow-sm'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                    }`}
                            >
                                Current Location
                            </button>
                        </div>
                    </div>

                    {/* Legend */}
                    <div className="flex items-center gap-6 mt-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-blue-700 inline-block"></span> Male
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-pink-500 inline-block"></span> Female
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-gray-500 inline-block border border-gray-400"></span> Deceased
                        </span>
                    </div>
                </div>

                {/* Map */}
                <div className="flex-grow relative mx-6 mb-6 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm">
                    {loading ? (
                        <div className="flex items-center justify-center h-full min-h-[500px] bg-white dark:bg-slate-800">
                            <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                    ) : (
                        <GoogleMap
                            mapContainerStyle={mapContainerStyle}
                            center={defaultCenter}
                            zoom={5}
                            onLoad={onMapLoad}
                            options={{
                                styles: isDark ? darkMapStyles : [],
                                disableDefaultUI: false,
                                zoomControl: true,
                                mapTypeControl: false,
                                streetViewControl: false,
                                fullscreenControl: true,
                            }}
                        >
                            {markers.map((m, i) => (
                                <Marker
                                    key={`${m.member.id}-${mode}-${i}`}
                                    position={m.coords}
                                    icon={createMarkerIcon(m.member.gender, m.member.isDeceased)}
                                    onClick={() => setSelectedMember(m)}
                                    title={`${m.member.firstName} ${m.member.lastName}`}
                                />
                            ))}

                            {selectedMember && (
                                <InfoWindow
                                    position={selectedMember.coords}
                                    onCloseClick={() => setSelectedMember(null)}
                                >
                                    <div style={{ minWidth: '200px', padding: '4px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                                            {selectedMember.member.imageUrl ? (
                                                <img
                                                    src={selectedMember.member.imageUrl}
                                                    alt={selectedMember.member.firstName}
                                                    style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', border: `2px solid ${selectedMember.member.isDeceased ? '#6b7280' : selectedMember.member.gender === 'Male' ? '#1e40af' : '#ec4899'}` }}
                                                />
                                            ) : (
                                                <div style={{
                                                    width: '44px', height: '44px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    backgroundColor: selectedMember.member.isDeceased ? '#e5e7eb' : selectedMember.member.gender === 'Male' ? '#dbeafe' : '#fce7f3',
                                                    color: selectedMember.member.isDeceased ? '#6b7280' : selectedMember.member.gender === 'Male' ? '#1e40af' : '#ec4899',
                                                    fontWeight: '700', fontSize: '14px',
                                                    border: `2px solid ${selectedMember.member.isDeceased ? '#6b7280' : selectedMember.member.gender === 'Male' ? '#1e40af' : '#ec4899'}`,
                                                }}>
                                                    {(selectedMember.member.firstName || '?')[0]}{(selectedMember.member.lastName || '?')[0]}
                                                </div>
                                            )}
                                            <div>
                                                <div style={{ fontWeight: '700', fontSize: '14px', color: '#0f172a' }}>
                                                    {selectedMember.member.firstName} {selectedMember.member.lastName}
                                                </div>
                                                {selectedMember.member.isDeceased && (
                                                    <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6b7280', fontWeight: '600' }}>
                                                        Deceased
                                                    </span>
                                                )}
                                                {selectedMember.member.designation && (
                                                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                                                        {selectedMember.member.designation}{selectedMember.member.organization ? `, ${selectedMember.member.organization}` : ''}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                                <circle cx="12" cy="10" r="3" />
                                            </svg>
                                            <span>
                                                <strong style={{ color: '#334155' }}>{selectedMember.locationType}:</strong>{' '}
                                                {selectedMember.location}
                                            </span>
                                        </div>

                                        <button
                                            onClick={() => navigate(`/profile/${selectedMember.member.id}`)}
                                            style={{
                                                width: '100%', padding: '6px 12px', borderRadius: '8px', border: 'none',
                                                backgroundColor: '#0d9488', color: 'white', fontSize: '12px', fontWeight: '600',
                                                cursor: 'pointer', transition: 'background-color 0.2s',
                                            }}
                                            onMouseOver={(e) => e.target.style.backgroundColor = '#0f766e'}
                                            onMouseOut={(e) => e.target.style.backgroundColor = '#0d9488'}
                                        >
                                            View Profile →
                                        </button>
                                    </div>
                                </InfoWindow>
                            )}
                        </GoogleMap>
                    )}

                    {/* Geocoding overlay */}
                    {geocoding && !loading && (
                        <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-10 rounded-2xl">
                            <div className="flex items-center gap-3 bg-white dark:bg-slate-800 px-6 py-4 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700">
                                <div className="w-5 h-5 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Locating family members...</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default FamilyMap;
