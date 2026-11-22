import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.tsx',
    ],

    theme: {
        extend: {
            colors: {
                background: '#F8FAFC',
                sidebar: '#0B192C',
                primary: {
                    DEFAULT: '#04326D',
                    dark: '#0B192C',
                    light: '#0A448F',
                    soft: '#EEF4FB',
                },
                secondary: {
                    DEFAULT: '#3C5E9B',
                    container: '#DCE7F7',
                },
                tertiary: {
                    DEFAULT: '#D97706',
                    dark: '#B45309',
                    soft: '#FEF3C7',
                },
                surface: {
                    DEFAULT: '#F8FAFC',
                    dim: '#E2E8F0',
                    variant: '#EEF2F6',
                    muted: '#F1F5F9',
                },
                'on-surface': '#0F172A',
                'on-surface-variant': '#475569',
                outline: {
                    DEFAULT: '#94A3B8',
                    variant: '#CBD5E1',
                    soft: '#E2E8F0',
                },
                success: {
                    DEFAULT: '#059669',
                    soft: '#ECFDF5',
                    dark: '#065F46',
                },
                error: {
                    DEFAULT: '#DC2626',
                    soft: '#FEF2F2',
                    dark: '#991B1B',
                },
                warning: {
                    DEFAULT: '#D97706',
                    soft: '#FFFBEB',
                },
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', ...defaultTheme.fontFamily.sans],
            },
            borderRadius: {
                sm: '0.25rem',
                DEFAULT: '0.375rem',
                md: '0.375rem',
                lg: '0.5rem',
                xl: '0.625rem',
                full: '9999px',
            },
            boxShadow: {
                card: '0 1px 2px 0 rgb(15 23 42 / 0.05)',
                dropdown: '0 8px 20px -4px rgb(15 23 42 / 0.12), 0 2px 6px -2px rgb(15 23 42 / 0.06)',
                modal: '0 20px 35px -10px rgb(15 23 42 / 0.20)',
            },
        },
    },

    plugins: [forms],
};