import React, { useRef, useState, useEffect, useCallback } from 'react';

const PlacesAutocomplete = ({ value, onChange, placeholder, className }) => {
    const inputRef = useRef(null);
    const dropdownRef = useRef(null);
    const [suggestions, setSuggestions] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const serviceRef = useRef(null);
    const sessionTokenRef = useRef(null);

    // Initialize AutocompleteService when google maps is available
    useEffect(() => {
        if (window.google && window.google.maps && window.google.maps.places) {
            serviceRef.current = new window.google.maps.places.AutocompleteService();
            sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
        }
    }, []);

    // Close dropdown on outside click
    useEffect(() => {
        function handleClickOutside(e) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target) &&
                inputRef.current && !inputRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchSuggestions = useCallback((inputValue) => {
        if (!serviceRef.current || !inputValue || inputValue.length < 2) {
            setSuggestions([]);
            setShowDropdown(false);
            return;
        }

        serviceRef.current.getPlacePredictions(
            {
                input: inputValue,
                sessionToken: sessionTokenRef.current,
                types: ['(cities)'],
            },
            (predictions, status) => {
                if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
                    setSuggestions(predictions);
                    setShowDropdown(true);
                    setActiveIndex(-1);
                } else {
                    setSuggestions([]);
                    setShowDropdown(false);
                }
            }
        );
    }, []);

    function handleInputChange(e) {
        const val = e.target.value;
        onChange(val);
        fetchSuggestions(val);
    }

    function handleSelect(prediction) {
        onChange(prediction.description);
        setSuggestions([]);
        setShowDropdown(false);
        setActiveIndex(-1);
        // Generate a new session token after selection
        if (window.google && window.google.maps && window.google.maps.places) {
            sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
        }
    }

    function handleKeyDown(e) {
        if (!showDropdown || suggestions.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1));
        } else if (e.key === 'Enter' && activeIndex >= 0) {
            e.preventDefault();
            handleSelect(suggestions[activeIndex]);
        } else if (e.key === 'Escape') {
            setShowDropdown(false);
        }
    }

    return (
        <div className="relative">
            <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                onFocus={() => { if (suggestions.length > 0) setShowDropdown(true); }}
                placeholder={placeholder}
                className={className}
                autoComplete="off"
            />

            {showDropdown && suggestions.length > 0 && (
                <div
                    ref={dropdownRef}
                    className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden max-h-60 overflow-y-auto"
                >
                    {suggestions.map((prediction, index) => (
                        <button
                            key={prediction.place_id}
                            type="button"
                            onClick={() => handleSelect(prediction)}
                            className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-start gap-3
                                ${index === activeIndex
                                    ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                                }
                                ${index < suggestions.length - 1 ? 'border-b border-slate-100 dark:border-slate-700/50' : ''}
                            `}
                        >
                            <svg className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                <circle cx="12" cy="10" r="3" />
                            </svg>
                            <div>
                                <span className="font-medium">{prediction.structured_formatting?.main_text}</span>
                                {prediction.structured_formatting?.secondary_text && (
                                    <span className="text-slate-400 dark:text-slate-500 ml-1 text-xs">
                                        {prediction.structured_formatting.secondary_text}
                                    </span>
                                )}
                            </div>
                        </button>
                    ))}
                    <div className="px-4 py-2 text-[10px] text-slate-400 dark:text-slate-500 flex items-center justify-end gap-1 bg-slate-50 dark:bg-slate-800/50">
                        <span>Powered by</span>
                        <span className="font-semibold">Google</span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlacesAutocomplete;
