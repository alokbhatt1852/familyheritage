/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                navy: {
                    DEFAULT: '#0f172a',
                    800: '#1e293b',
                    700: '#334155',
                    600: '#475569',
                    50: '#f8fafc',
                },
                teal: {
                    DEFAULT: '#14b8a6',
                    600: '#0d9488',
                    700: '#0f766e',
                    50: '#f0fdfa',
                },
                slate: {
                    50: '#f8fafc',
                    100: '#f1f5f9',
                    200: '#e2e8f0',
                    800: '#1e293b',
                    900: '#0f172a',
                }
            },
            fontFamily: {
                heading: ['"Playfair Display"', 'serif'],
                sans: ['Inter', 'sans-serif'],
            }
        },
    },
    plugins: [],
}
